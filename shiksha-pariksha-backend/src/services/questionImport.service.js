const db = require('../config/db');
const { parseExcelBuffer } = require('./excelParser.service');
const { validateExamMetadata, validateQuestionRows } = require('./validation.service');
const ExamRepository = require('../repositories/exam.repository');
const QuestionRepository = require('../repositories/question.repository');

const DUPLICATE_POLICIES = ['reject_duplicates', 'skip_existing', 'replace_exam'];

/**
 * Groups valid rows by exam paper (Exam + Year + Shift)
 */
function groupByExam(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.exam_key)) {
      groups.set(row.exam_key, {
        key: row.exam_key,
        exam_name: row.exam_name,
        year: row.year,
        shift: row.shift,
        label: row.exam_label,
        rows: [],
      });
    }
    groups.get(row.exam_key).rows.push(row);
  }
  return [...groups.values()];
}

/**
 * Looks up an existing exam paper (without creating it)
 */
async function findExamId(runner, { exam_name, year, shift }) {
  const res = await runner.query(
    `SELECT id FROM exams
      WHERE LOWER(name) = LOWER($1)
        AND year IS NOT DISTINCT FROM $2::int
        AND LOWER(COALESCE(shift, '')) = LOWER(COALESCE($3::text, ''))
      LIMIT 1`,
    [exam_name, year || null, shift || null]
  );
  return res.rowCount > 0 ? res.rows[0].id : null;
}

/**
 * Returns a Set of "subject#question_number" keys already stored for an exam
 */
async function existingQuestionKeys(runner, examId) {
  const res = await runner.query(
    `SELECT q.question_number, s.name AS subject_name
       FROM questions q
       JOIN subjects s ON q.subject_id = s.id
      WHERE q.exam_id = $1`,
    [examId]
  );
  return new Set(res.rows.map((r) => `${r.subject_name.toLowerCase()}#${r.question_number}`));
}

const rowKey = (row) => `${row.subject.toLowerCase()}#${row.question_no}`;

/** Adds the Excel column letter / header name to each issue */
function locateIssues(issues, columns) {
  return issues.map(({ fields = [], ...issue }) => {
    const found = fields.map((f) => columns[f]).filter(Boolean);
    return {
      ...issue,
      column: found.map((c) => c.letter).join(', '),
      header: found.length ? found.map((c) => c.header).join(' / ') : 'Column not in file',
    };
  });
}

/**
 * Single source of truth for both "Validate" and "Import":
 * parses the file, validates rows, compares with the question bank and
 * decides what happens to every row, and why.
 */
async function analyze(runner, fileBuffer, fileName, options) {
  const mode = options.mode === 'partial' ? 'partial' : 'strict';
  const policy = DUPLICATE_POLICIES.includes(options.duplicate_policy)
    ? options.duplicate_policy
    : 'reject_duplicates';

  const parsed = await parseExcelBuffer(fileBuffer, fileName);
  const meta = validateExamMetadata(parsed.metadata, options);
  const validation = validateQuestionRows(parsed.rows, meta.metadata);
  const groups = groupByExam(validation.validRows);

  // Only rows that need attention are listed; clean rows are just counted
  const reportRows = new Map();
  const addRow = (info, status, issues) => {
    reportRows.set(info.excelRow, {
      excelRow: info.excelRow,
      question_no: info.question_no,
      subject: info.subject,
      paper: info.paper,
      status,
      issues,
    });
  };

  const papers = new Map();
  const paperFor = (key, label) => {
    if (!papers.has(key)) {
      papers.set(key, { key, label, total: 0, ready: 0, errors: 0, existing: 0, replaces: 0, imported: 0 });
    }
    return papers.get(key);
  };

  validation.invalidRows.forEach((r) => {
    addRow(r, 'error', locateIssues(r.issues, parsed.columns));
    const p = paperFor(r.exam_key, r.paper || '(exam name missing)');
    p.total++;
    p.errors++;
  });

  const blockers = [];

  // Compare with what is already in the question bank
  for (const group of groups) {
    const p = paperFor(group.key, group.label);
    p.label = group.label;
    p.total += group.rows.length;
    group.skip = new Set(); // excel rows that will not be inserted

    const examId = await findExamId(runner, group);
    if (!examId) {
      p.ready = group.rows.length;
      continue;
    }

    if (policy === 'replace_exam') {
      const old = await runner.query('SELECT COUNT(*)::int AS n FROM questions WHERE exam_id = $1', [examId]);
      p.replaces = old.rows[0].n;
      p.ready = group.rows.length;

      // Replacing would silently remove questions from tests and student results
      const used = await runner.query(
        `SELECT DISTINCT pt.title
           FROM practice_tests pt
           JOIN test_questions tq ON tq.test_id = pt.id
           JOIN questions q       ON q.id = tq.question_id
          WHERE q.exam_id = $1`,
        [examId]
      );
      if (used.rowCount) {
        blockers.push({
          code: 'paper_in_tests',
          message: `"${group.label}" cannot be replaced because it is used in practice test(s): ${used.rows.map((t) => `"${t.title}"`).join(', ')}.`,
          fix: 'Delete those tests first, or choose "Skip existing questions".',
        });
      }
      continue;
    }

    const existing = await existingQuestionKeys(runner, examId);
    const skipping = policy === 'skip_existing';
    for (const row of group.rows) {
      if (!existing.has(rowKey(row))) {
        p.ready++;
        continue;
      }
      p.existing++;
      group.skip.add(row.excelRow);
      addRow(
        { ...row, paper: group.label },
        skipping ? 'skipped' : 'duplicate',
        locateIssues([{
          severity: skipping ? 'skipped' : 'error',
          code: 'exists_in_bank',
          fields: ['question_no'],
          value: String(row.question_no),
          message: `Question ${row.question_no} of "${row.subject}" is already in the question bank for this paper.`,
          fix: skipping
            ? 'No action needed. To update it, use "Replace paper\'s questions".'
            : 'Choose "Skip existing questions" or "Replace paper\'s questions".',
        }], parsed.columns)
      );
    }
  }

  // Warnings (the row is still imported)
  validation.warnings.forEach((w) => {
    const issues = locateIssues(w.issues, parsed.columns);
    const current = reportRows.get(w.excelRow);
    if (current) current.issues.push(...issues);
    else addRow(w, 'warning', issues);
  });

  const rows = [...reportRows.values()].sort((a, b) => a.excelRow - b.excelRow);
  const count = (status) => rows.filter((r) => r.status === status).length;
  const errorRows = count('error');
  const duplicateRows = count('duplicate');
  const skippedRows = count('skipped');
  const paperList = [...papers.values()];
  const willImport = paperList.reduce((sum, p) => sum + p.ready, 0);

  meta.errors.forEach((message) => blockers.push({
    code: 'metadata_conflict',
    message,
    fix: 'Clear the default field in the settings, or correct the Upload_Metadata sheet.',
  }));
  if (mode === 'strict' && errorRows > 0) {
    blockers.push({
      code: 'strict_errors',
      message: `${errorRows} row(s) have errors, and Strict mode imports nothing when any row is wrong.`,
      fix: 'Fix those rows in Excel, or set "If some rows have errors" to "Partial".',
    });
  }
  if (mode === 'strict' && parsed.overflow.count > 0) {
    blockers.push({
      code: 'too_many_rows',
      message: `Only ${parsed.maxRows} rows can be read at once. ${parsed.overflow.count} row(s) from Excel row ${parsed.overflow.firstRow} onwards would be left out.`,
      fix: 'Split the file into smaller files.',
    });
  }
  if (duplicateRows > 0) {
    blockers.push({
      code: 'duplicates_in_bank',
      message: `${duplicateRows} question(s) are already in the question bank.`,
      fix: 'Set "If questions are already in bank" to "Skip existing questions" or "Replace paper\'s questions".',
    });
  }
  if (parsed.rows.length === 0) {
    blockers.push({ code: 'empty_file', message: 'No question rows were found below the header row.', fix: 'Add questions to the sheet.' });
  } else if (willImport === 0 && duplicateRows === 0) {
    blockers.push({
      code: 'nothing_to_import',
      message: skippedRows > 0 && errorRows === 0
        ? 'Every question in this file is already in the question bank, so there is nothing new to import.'
        : 'No row is ready to import.',
      fix: 'Check the row list below.',
    });
  }

  const report = {
    sheetName: parsed.sheetName,
    fileName,
    mode,
    duplicatePolicy: policy,
    summary: {
      totalRows: parsed.rows.length + parsed.overflow.count,
      willImport,
      imported: 0,
      errorRows,
      duplicateRows,
      skippedRows,
      warningRows: validation.warningCount,
      unreadRows: parsed.overflow.count,
      firstUnreadRow: parsed.overflow.firstRow,
      replacedQuestions: paperList.reduce((sum, p) => sum + p.replaces, 0),
    },
    canImport: blockers.length === 0,
    blockers,
    papers: paperList,
    columns: Object.values(parsed.columns),
    ignoredColumns: parsed.ignoredColumns,
    rows,
  };

  return { validation, groups, defaults: meta.metadata, report };
}

/** Error carrying the full report, so the admin sees why nothing was imported */
function rejection(report, message) {
  const err = new Error(message);
  err.statusCode = 422;
  err.report = report;
  return err;
}

class QuestionImportService {
  /**
   * Dry-run: reports exactly what an import with these settings would do
   */
  static async validateUpload(fileBuffer, fileName, options = {}) {
    const { report, validation } = await analyze(db, fileBuffer, fileName, options);
    return { ...report, preview: validation.validRows.slice(0, 5) };
  }

  /**
   * Executes atomic database import of validated question rows.
   * Rows are grouped by exam paper (Exam + Year + Shift); each group goes to its own exam record.
   */
  static async importQuestions(fileBuffer, fileName, options = {}) {
    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      const { groups, defaults, report } = await analyze(client, fileBuffer, fileName, options);
      const replacing = report.duplicatePolicy === 'replace_exam';

      if (replacing && !options.confirm_replace) {
        report.canImport = false;
        report.blockers.push({
          code: 'replace_unconfirmed',
          message: 'Replacing existing questions needs your confirmation.',
          fix: 'Tick the confirmation box and import again.',
        });
      }

      if (!report.canImport) {
        throw rejection(report, 'Nothing was imported. See the reasons below.');
      }

      const toImport = groups.filter((g) => g.rows.length > g.skip.size);

      for (const group of toImport) {
        const { exam } = await ExamRepository.findOrCreateExam(client, {
          name: group.exam_name,
          year: group.year,
          shift: group.shift,
          language: defaults.language,
          source_file: fileName,
        });
        group.exam = exam;
      }

      // Import job tracker (linked to the exam when the file has a single paper)
      const importJob = await ExamRepository.createImportJob(client, {
        exam_id: toImport.length === 1 ? toImport[0].exam.id : null,
        file_name: fileName,
        total_rows: report.summary.totalRows,
      });

      // Cache subjects to avoid redundant DB roundtrips
      const subjectCache = new Map();
      const getSubjectId = async (subjName) => {
        const key = subjName.toLowerCase().trim();
        if (subjectCache.has(key)) return subjectCache.get(key);
        const subj = await ExamRepository.findOrCreateSubject(client, subjName);
        subjectCache.set(key, subj.id);
        return subj.id;
      };

      let importedCount = 0;

      for (const group of toImport) {
        if (replacing) {
          await QuestionRepository.deleteExamQuestions(client, group.exam.id);
        }
        const paper = report.papers.find((p) => p.key === group.key);

        for (const row of group.rows) {
          if (group.skip.has(row.excelRow)) continue;
          try {
            const question = await QuestionRepository.insertQuestion(client, {
              exam_id: group.exam.id,
              subject_id: await getSubjectId(row.subject),
              question_number: row.question_no,
              question_text_en: row.question_en,
              question_text_hi: row.question_hi,
              remarks: row.remarks,
              topic: row.topic,
              explanation_en: row.explanation_en,
              explanation_hi: row.explanation_hi,
            });
            await QuestionRepository.insertQuestionOptions(client, question.id, row.options);
          } catch (dbErr) {
            console.error(`[IMPORT] Excel row ${row.excelRow} failed:`, dbErr.message);
            report.canImport = false;
            report.blockers.push({
              code: 'database_error',
              message: `Excel row ${row.excelRow} (Q${row.question_no}, ${row.subject}) could not be saved: ${dbErr.message}`,
              fix: 'Correct this row and import again.',
            });
            report.papers.forEach((p) => { p.imported = 0; });
            throw rejection(report, `Nothing was imported. Excel row ${row.excelRow} could not be saved.`);
          }
          paper.imported++;
          importedCount++;
        }
      }

      const { summary } = report;
      summary.imported = importedCount;
      const notImported = summary.errorRows + summary.skippedRows + summary.unreadRows;
      const status = notImported > 0 ? 'completed_with_errors' : 'completed';

      await ExamRepository.updateImportJob(client, importJob.id, {
        status,
        imported_rows: importedCount,
        failed_rows: notImported,
        error_details: {
          exams: report.papers.filter((p) => p.imported > 0).map((p) => ({ label: p.label, imported: p.imported })),
          report,
        },
      });

      await client.query('COMMIT');

      return { ...report, importJobId: importJob.id, status };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = QuestionImportService;

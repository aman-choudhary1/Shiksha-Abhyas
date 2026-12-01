/**
 * Adds topics and explanations to questions that are already in the bank:
 * download them as Excel, fill the columns, upload the same file.
 * Only those three fields are ever changed.
 */
const ExcelJS = require('exceljs');
const db = require('../config/db');

const COLUMNS = [
  { header: 'Question ID', key: 'id', width: 12 },
  { header: 'Exam', key: 'exam', width: 12 },
  { header: 'Year', key: 'year', width: 8 },
  { header: 'Shift / Session', key: 'shift', width: 22 },
  { header: 'Subject', key: 'subject', width: 28 },
  { header: 'Question No.', key: 'question_no', width: 12 },
  { header: 'Question (English)', key: 'question_en', width: 50 },
  { header: 'Question (Hindi)', key: 'question_hi', width: 50 },
  { header: 'Correct Answer', key: 'answer', width: 40 },
  { header: 'Topic', key: 'topic', width: 28, editable: true },
  { header: 'Explanation (English)', key: 'explanation_en', width: 50, editable: true },
  { header: 'Explanation (Hindi)', key: 'explanation_hi', width: 50, editable: true },
];

const EDITABLE = COLUMNS.filter((c) => c.editable);
const TOPIC_MAX = 150;
const REPORT_LIMIT = 200;

function fail(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function cellText(cell) {
  const v = cell?.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text || '').join('').trim();
    if (v.result !== undefined) return String(v.result ?? '').trim();
    if (v.text !== undefined) return cellText({ value: v.text });
    return '';
  }
  return String(v).trim();
}

const same = (a, b) => String(a ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
  === String(b ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

async function getSummary() {
  const res = await db.query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE topic IS NOT NULL)::int AS with_topic,
            COUNT(*) FILTER (WHERE explanation_en IS NOT NULL OR explanation_hi IS NOT NULL)::int AS with_explanation
       FROM questions`
  );
  const subjects = await db.query(
    `SELECT s.id::int AS id, s.name, COUNT(q.id)::int AS total,
            COUNT(q.topic)::int AS with_topic
       FROM subjects s JOIN questions q ON q.subject_id = s.id
      GROUP BY s.id, s.name ORDER BY s.name`
  );
  return { ...res.rows[0], subjects: subjects.rows };
}

async function buildWorkbook({ subjectId } = {}) {
  const params = [];
  let where = '';
  if (subjectId) { params.push(subjectId); where = 'WHERE q.subject_id = $1'; }

  const res = await db.query(
    `SELECT q.id, e.name AS exam, e.year, e.shift, s.name AS subject, q.question_number AS question_no,
            q.question_text_en AS question_en, q.question_text_hi AS question_hi,
            q.topic, q.explanation_en, q.explanation_hi,
            (SELECT o.option_key || '. ' || COALESCE(o.option_text_en, o.option_text_hi)
               FROM question_options o WHERE o.question_id = q.id AND o.is_correct LIMIT 1) AS answer
       FROM questions q
       JOIN exams e    ON e.id = q.exam_id
       JOIN subjects s ON s.id = q.subject_id
       ${where}
      ORDER BY s.name, e.year, e.name, e.shift, q.question_number`,
    params
  );

  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet('Questions', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  ws.columns = COLUMNS.map(({ header, key, width }) => ({ header, key, width }));

  res.rows.forEach((r) => {
    const row = ws.addRow({ ...r, id: Number(r.id) });
    row.alignment = { vertical: 'top', wrapText: true };
  });

  const head = ws.getRow(1);
  head.height = 28;
  head.alignment = { vertical: 'middle', wrapText: true };
  COLUMNS.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.editable ? 'FF0F766E' : 'FF475569' } };
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };

  const help = workbook.addWorksheet('Start_Here');
  help.columns = [{ header: 'How to use this file', key: 't', width: 100 }];
  help.getRow(1).font = { bold: true };
  [
    'Fill only the green columns: Topic, Explanation (English), Explanation (Hindi).',
    'Do not change the Question ID column. Other columns are for reference and are never written back.',
    'Empty cells are ignored, so you can fill the file in parts and upload it many times.',
    'Use the same spelling for the same topic, otherwise it appears as two topics.',
    'Upload the file in Admin > Question Bank > Topics & explanations.',
  ].forEach((t) => help.addRow({ t }));

  return workbook;
}

async function applyWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw fail('The file could not be read. Upload an .xlsx file.');
  }
  const ws = workbook.getWorksheet('Questions') || workbook.worksheets[0];
  if (!ws) throw fail('The file has no worksheet.');

  const columns = {};
  ws.getRow(1).eachCell((cell, n) => {
    const found = COLUMNS.find((c) => same(c.header, cellText(cell)));
    if (found && !columns[found.key]) columns[found.key] = n;
  });
  if (!columns.id) throw fail('Column "Question ID" is missing. Start from the downloaded file.');
  if (!EDITABLE.some((c) => columns[c.key])) {
    throw fail('Add at least one of these columns: Topic, Explanation (English), Explanation (Hindi).');
  }

  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const get = (key) => (columns[key] ? cellText(row.getCell(columns[key])) : '');
    const values = Object.fromEntries(EDITABLE.map((c) => [c.key, get(c.key)]));
    if (!Object.values(values).some(Boolean)) return;
    rows.push({ excelRow: n, id: Number(get('id')), subject: get('subject'), questionNo: get('question_no'), values });
  });

  const report = { filled: rows.length, updated: 0, unchanged: 0, skipped: 0, problems: [] };
  const skip = (row, reason) => {
    report.skipped += 1;
    if (report.problems.length < REPORT_LIMIT) report.problems.push({ excelRow: row.excelRow, reason });
  };

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const ids = rows.map((r) => r.id).filter((id) => Number.isSafeInteger(id) && id > 0);
    const found = await client.query(
      `SELECT q.id, q.question_number, s.name AS subject, q.topic, q.explanation_en, q.explanation_hi
         FROM questions q JOIN subjects s ON s.id = q.subject_id
        WHERE q.id = ANY($1::bigint[])`,
      [ids]
    );
    const byId = new Map(found.rows.map((q) => [Number(q.id), q]));
    const seen = new Set();

    for (const row of rows) {
      const q = byId.get(row.id);
      if (!q) { skip(row, 'Question ID not found in the question bank'); continue; }
      if (seen.has(row.id)) { skip(row, 'The same Question ID appears earlier in the file'); continue; }
      seen.add(row.id);
      // Protects against a file made from a different database
      if ((row.subject && !same(row.subject, q.subject)) || (row.questionNo && Number(row.questionNo) !== q.question_number)) {
        skip(row, 'Subject or Question No. does not match this Question ID');
        continue;
      }
      if (row.values.topic.length > TOPIC_MAX) { skip(row, `Topic is longer than ${TOPIC_MAX} characters`); continue; }

      const next = Object.fromEntries(EDITABLE.map((c) => [c.key, row.values[c.key] || q[c.key]]));
      if (EDITABLE.every((c) => (next[c.key] ?? null) === (q[c.key] ?? null))) { report.unchanged += 1; continue; }

      await client.query(
        `UPDATE questions SET topic = $2, explanation_en = $3, explanation_hi = $4, updated_at = NOW() WHERE id = $1`,
        [row.id, next.topic, next.explanation_en, next.explanation_hi]
      );
      report.updated += 1;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return report;
}

module.exports = { getSummary, buildWorkbook, applyWorkbook };

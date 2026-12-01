/**
 * Validation service for Question Bank Excel Uploads
 */

/**
 * Normalizes question text for duplicate comparison
 */
function normalizeText(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/gi, '') // preserve alphanumeric and Hindi Devanagari
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates metadata harmony between form inputs and workbook sheet
 */
function validateExamMetadata(sheetMeta = {}, formMeta = {}) {
  const errors = [];
  const merged = { ...sheetMeta };

  if (formMeta.exam_name) {
    if (sheetMeta.exam_name && sheetMeta.exam_name.toLowerCase() !== formMeta.exam_name.toLowerCase()) {
      errors.push(`Conflicting exam name: Form provided "${formMeta.exam_name}" but Excel sheet contains "${sheetMeta.exam_name}".`);
    } else {
      merged.exam_name = formMeta.exam_name;
    }
  }

  if (formMeta.year) {
    const formYear = parseInt(formMeta.year, 10);
    if (sheetMeta.year && parseInt(sheetMeta.year, 10) !== formYear) {
      errors.push(`Conflicting exam year: Form provided ${formYear} but Excel sheet contains ${sheetMeta.year}.`);
    } else {
      merged.year = formYear;
    }
  }

  if (formMeta.language) {
    merged.language = formMeta.language;
  }

  if (formMeta.shift) {
    merged.shift = formMeta.shift;
  }

  // Exam name is checked per row (Exam column, falling back to these defaults).

  return {
    isValid: errors.length === 0,
    errors,
    metadata: merged,
  };
}

/**
 * Validates individual question rows according to requirements
 */
/**
 * Key identifying one exam paper: name + year + shift (case-insensitive)
 */
function examKey(examName, year, shift) {
  return `${(examName || '').trim().toLowerCase()}|${year || ''}|${(shift || '').trim().toLowerCase()}`;
}

function examLabel(examName, year, shift) {
  return [examName, year, shift].filter(Boolean).join(' · ');
}

/**
 * Language papers are written only in that language, so a missing translation is expected.
 * Returns which "translation missing" warnings apply to a subject.
 */
function expectedTranslations(subject) {
  const name = (subject || '').toLowerCase();
  if (/urdu|bengali|marathi|punjabi|gujarati|odia|tamil|telugu|kannada|malayalam|chh?att?isgarhi|उर्दू|छत्तीसगढ़ी/.test(name)) {
    return { hindi: false, english: false };
  }
  if (/\benglish\b|अंग्रेज/.test(name)) return { hindi: false, english: true };
  if (/\bhindi\b|sanskrit|हिन्दी|हिंदी|संस्कृत/.test(name)) return { hindi: true, english: false };
  return { hindi: true, english: true };
}

function validateQuestionRows(rows, defaults = {}) {
  const validRows = [];
  const invalidRows = [];
  const warnings = [];

  // Duplicate detection within the uploaded file (scoped per exam paper + subject).
  // Values are the first Excel row where the number / text appeared.
  const seenQNum = new Map();
  const seenText = new Map();

  rows.forEach((row) => {
    const issues = [];
    const excelRow = row.excelRowNumber;
    const error = (code, fields, value, message, fix) =>
      issues.push({ severity: 'error', code, fields, value: value || '', message, fix });
    const warn = (code, fields, message, fix) =>
      issues.push({ severity: 'warning', code, fields, value: '', message, fix });

    // Rule 1: question_no must be a positive whole number
    const qNumRaw = String(row.question_no || '').trim();
    const qNum = /^\d+(\.0+)?$/.test(qNumRaw) ? parseInt(qNumRaw, 10) : NaN;
    const qNumOk = qNum > 0 && qNum <= 2147483647;
    if (!qNumRaw) {
      error('qno_missing', ['question_no'], '', 'Question No. is empty.', 'Enter a number such as 1, 2, 3.');
    } else if (!qNumOk) {
      error('qno_invalid', ['question_no'], qNumRaw, 'Question No. is not a positive whole number.', 'Use only digits, e.g. 12 (not "Q12" or "12a").');
    }

    // Rule 2: subject must be present
    const subject = (row.subject || '').trim();
    if (!subject) {
      error('subject_missing', ['subject'], '', 'Subject is empty.', 'Enter the subject name.');
    } else if (subject.length > 150) {
      error('subject_long', ['subject'], subject, 'Subject is longer than 150 characters.', 'Shorten the subject name.');
    }

    // Rule 2b: exam / year / shift — row value first, then upload-form / metadata defaults
    const examName = (row.exam || '').trim() || (defaults.exam_name || '').trim();
    const yearRaw = String(row.year || '').trim() || String(defaults.year || '').trim();
    const shift = (row.shift || '').trim() || (defaults.shift || '').trim();
    const remarks = (row.remarks || '').trim();
    let year = null;

    if (!examName) {
      error('exam_missing', ['exam'], '', 'Exam name is empty.', 'Fill the Exam column, or enter a Default Exam in the settings.');
    } else if (examName.length > 200) {
      error('exam_long', ['exam'], examName, 'Exam name is longer than 200 characters.', 'Shorten the exam name.');
    }
    if (shift.length > 150) {
      error('shift_long', ['shift'], shift, 'Shift / Session is longer than 150 characters.', 'Shorten the value.');
    }
    if (yearRaw) {
      year = parseInt(yearRaw, 10);
      if (isNaN(year) || year < 1900 || year > 2100 || String(year) !== yearRaw.replace(/\.0+$/, '')) {
        error('year_invalid', ['year'], yearRaw, 'Year is not valid.', 'Use a 4-digit year like 2023.');
        year = null;
      }
    }
    const eKey = examKey(examName, year, shift);
    const scopeKey = `${eKey}#${subject.toLowerCase()}`;

    // Rule 3: question text in at least one language
    const qEn = (row.question_en || '').trim();
    const qHi = (row.question_hi || '').trim();
    if (!qEn && !qHi) {
      error('question_missing', ['question_en', 'question_hi'], '', 'Question text is empty in both English and Hindi.', 'Fill at least one language.');
    }

    // Rule 4: all 4 options in at least one language
    ['a', 'b', 'c', 'd'].forEach((k) => {
      const text = (row[`option_${k}_en`] || '').trim() || (row[`option_${k}_hi`] || '').trim();
      if (!text) {
        const K = k.toUpperCase();
        error(`option_${k}_missing`, [`option_${k}_en`, `option_${k}_hi`], '', `Option ${K} is empty in both English and Hindi.`, `Fill Option ${K}.`);
      }
    });

    // Rule 5: correct_answer must be A, B, C, or D
    const ans = (row.correct_answer || '').trim().toUpperCase();
    if (!ans) {
      error('answer_missing', ['correct_answer'], '', 'Correct Answer is empty.', 'Enter A, B, C or D.');
    } else if (!['A', 'B', 'C', 'D'].includes(ans)) {
      error('answer_invalid', ['correct_answer'], row.correct_answer, 'Correct Answer must be a single letter.', 'Enter only A, B, C or D.');
    }

    // Rule 6: duplicates within the file
    if (subject && qNumOk) {
      const numKey = `${scopeKey}#${qNum}`;
      if (seenQNum.has(numKey)) {
        error('dup_qno', ['question_no'], String(qNum),
          `Same Question No. as Excel row ${seenQNum.get(numKey)} (same paper and subject).`,
          'Give each question a unique number, or delete the repeated row.');
      } else {
        seenQNum.set(numKey, excelRow);
      }

      const text = normalizeText(qEn) || normalizeText(qHi);
      if (text) {
        const textKey = `${scopeKey}#${text}`;
        if (seenText.has(textKey)) {
          error('dup_text', ['question_en', 'question_hi'], qEn || qHi,
            `Same question text as Excel row ${seenText.get(textKey)}.`,
            'Remove the repeated question, or change its wording.');
        } else {
          seenText.set(textKey, excelRow);
        }
      }
    }

    // Language completeness warnings (non-fatal), not for single-language subjects
    const expected = expectedTranslations(subject);
    if (qEn && !qHi && expected.hindi) {
      warn('hindi_missing', ['question_hi'], 'Hindi question is missing (English only).', 'Optional: add the Hindi text.');
    } else if (qHi && !qEn && expected.english) {
      warn('english_missing', ['question_en'], 'English question is missing (Hindi only).', 'Optional: add the English text.');
    }

    const rowErrors = issues.filter((i) => i.severity === 'error');
    const info = {
      excelRow,
      question_no: qNumOk ? qNum : qNumRaw,
      subject,
      paper: examLabel(examName, year, shift),
      exam_key: eKey,
    };

    const rowWarnings = issues.filter((i) => i.severity === 'warning');
    if (rowWarnings.length > 0) {
      warnings.push({ ...info, issues: rowWarnings });
    }

    if (rowErrors.length > 0) {
      invalidRows.push({ ...info, issues: rowErrors });
    } else {
      validRows.push({
        excelRow,
        excelRowNumber: excelRow,
        question_no: qNum,
        subject,
        exam_name: examName,
        year,
        shift: shift || null,
        exam_key: eKey,
        exam_label: examLabel(examName, year, shift),
        remarks: remarks || null,
        topic: (row.topic || '').trim().slice(0, 150) || null,
        explanation_en: (row.explanation_en || '').trim() || null,
        explanation_hi: (row.explanation_hi || '').trim() || null,
        question_en: qEn || null,
        question_hi: qHi || null,
        correct_answer: ans,
        options: [
          {
            key: 'A',
            text_en: (row.option_a_en || '').trim() || null,
            text_hi: (row.option_a_hi || '').trim() || null,
            is_correct: ans === 'A',
          },
          {
            key: 'B',
            text_en: (row.option_b_en || '').trim() || null,
            text_hi: (row.option_b_hi || '').trim() || null,
            is_correct: ans === 'B',
          },
          {
            key: 'C',
            text_en: (row.option_c_en || '').trim() || null,
            text_hi: (row.option_c_hi || '').trim() || null,
            is_correct: ans === 'C',
          },
          {
            key: 'D',
            text_en: (row.option_d_en || '').trim() || null,
            text_hi: (row.option_d_hi || '').trim() || null,
            is_correct: ans === 'D',
          },
        ],
      });
    }
  });

  return {
    totalRows: rows.length,
    validRows,
    validCount: validRows.length,
    invalidRows,
    invalidCount: invalidRows.length,
    warnings,
    warningCount: warnings.length,
  };
}

module.exports = {
  validateExamMetadata,
  validateQuestionRows,
  normalizeText,
  examKey,
  examLabel,
};

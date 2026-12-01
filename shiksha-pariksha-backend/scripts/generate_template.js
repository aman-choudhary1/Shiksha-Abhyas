const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

const DEFAULT_PATH = path.join(__dirname, '../fixtures/Question_Upload_Template.xlsx');

const COLUMNS = [
  { header: 'Question No.', key: 'question_no', width: 13 },
  { header: 'Subject', key: 'subject', width: 30 },
  { header: 'Question (English)', key: 'question_en', width: 48 },
  { header: 'Question (Hindi)', key: 'question_hi', width: 48 },
  { header: 'Option A (English)', key: 'option_a_en', width: 30 },
  { header: 'Option A (Hindi)', key: 'option_a_hi', width: 30 },
  { header: 'Option B (English)', key: 'option_b_en', width: 30 },
  { header: 'Option B (Hindi)', key: 'option_b_hi', width: 30 },
  { header: 'Option C (English)', key: 'option_c_en', width: 30 },
  { header: 'Option C (Hindi)', key: 'option_c_hi', width: 30 },
  { header: 'Option D (English)', key: 'option_d_en', width: 30 },
  { header: 'Option D (Hindi)', key: 'option_d_hi', width: 30 },
  { header: 'Correct Answer (A/B/C/D)', key: 'correct_answer', width: 16 },
  { header: 'Exam', key: 'exam', width: 14 },
  { header: 'Year', key: 'year', width: 9 },
  { header: 'Shift / Session', key: 'shift', width: 24 },
  { header: 'Remarks', key: 'remarks', width: 30 },
  { header: 'Topic', key: 'topic', width: 28 },
  { header: 'Explanation (English)', key: 'explanation_en', width: 48 },
  { header: 'Explanation (Hindi)', key: 'explanation_hi', width: 48 },
];

const SAMPLE_ROWS = [
  {
    question_no: 1,
    subject: 'Child Development and Pedagogy',
    question_en: 'Which of the following questions promotes critical and creative thinking in children?',
    question_hi: 'निम्नलिखित में से कौन सा प्रश्न बच्चों में आलोचनात्मक और रचनात्मक सोच को बढ़ावा देता है?',
    option_a_en: 'Which can be the best way to save water and why?',
    option_a_hi: 'पानी बचाने का सबसे अच्छा तरीका कौन सा हो सकता है और क्यों?',
    option_b_en: 'Where does water come from in your city?',
    option_b_hi: 'आपके शहर में पानी कहाँ से आता है?',
    option_c_en: 'How many states and how many capitals are there in your country?',
    option_c_hi: 'आपके देश में कितने राज्य और कितनी राजधानियाँ हैं?',
    option_d_en: 'What is the name of your country and its geographical location on the map?',
    option_d_hi: 'आपके देश का नाम क्या है और मानचित्र पर उसकी भौगोलिक स्थिति क्या है?',
    correct_answer: 'A',
    exam: 'CTET',
    year: 2023,
    shift: 'Paper 2 (Aug 2023)',
    remarks: '',
  },
  {
    question_no: 2,
    subject: 'Child Development and Pedagogy',
    question_en: 'What is the role of evidence in critical thinking?',
    question_hi: 'आलोचनात्मक चिंतन में साक्ष्य की क्या भूमिका है?',
    option_a_en: 'Evidence should be evaluated in a logical and systematic way.',
    option_a_hi: 'साक्ष्यों का मूल्यांकन तार्किक और व्यवस्थित तरीके से किया जाना चाहिए।',
    option_b_en: 'Evidence should be accepted without analysis.',
    option_b_hi: 'साक्ष्य को बिना विश्लेषण के स्वीकार किया जाना चाहिए।',
    option_c_en: 'Evidence is irrelevant to critical thinking.',
    option_c_hi: 'आलोचनात्मक चिंतन के लिए साक्ष्य अप्रासंगिक है।',
    option_d_en: 'Evidence should be ignored in favour of personal opinion.',
    option_d_hi: 'व्यक्तिगत राय के पक्ष में साक्ष्यों को नजरअंदाज किया जाना चाहिए।',
    correct_answer: 'A',
    exam: 'CTET',
    year: 2023,
    shift: 'Paper 2 (Aug 2023)',
    remarks: '',
  },
  {
    question_no: 3,
    subject: 'Child Development and Pedagogy',
    question_en: 'What does inclusive education entail?',
    question_hi: 'समावेशी शिक्षा में क्या-क्या शामिल है?',
    option_a_en: 'Standard curriculum for all learners',
    option_a_hi: 'सभी शिक्षार्थियों के लिए मानक पाठ्यक्रम',
    option_b_en: 'Segregation and categorisation of students on the basis of their abilities',
    option_b_hi: 'छात्रों को उनकी क्षमताओं के आधार पर अलग करना और वर्गीकृत करना',
    option_c_en: 'Provisioning of only vocational education to learners with special needs',
    option_c_hi: 'विशेष आवश्यकताओं वाले शिक्षार्थियों को केवल व्यावसायिक शिक्षा प्रदान करना',
    option_d_en: 'Flexibility in the curriculum as a result of recognition of individual differences',
    option_d_hi: 'व्यक्तिगत भिन्नताओं की पहचान के परिणामस्वरूप पाठ्यक्रम में लचीलापन',
    correct_answer: 'D',
    exam: 'CTET',
    year: 2023,
    shift: 'Paper 2 (Aug 2023)',
    remarks: '',
  },
];

const INSTRUCTIONS = [
  ['Question No.', 'Required. Positive whole number. Must be unique per Subject within one exam paper.', '1, 2, 3...'],
  ['Subject', 'Required. Subject / section name.', 'Child Development and Pedagogy'],
  ['Question (English)', 'Question text in English. Required if Hindi is blank.', ''],
  ['Question (Hindi)', 'Question text in Hindi. Required if English is blank.', ''],
  ['Option A–D (English / Hindi)', 'All four options are required, in at least one language each.', ''],
  ['Correct Answer (A/B/C/D)', 'Required. Exactly A, B, C or D.', 'A'],
  ['Exam', 'Required (or type a default Exam in the upload form). Exam name.', 'CTET'],
  ['Year', 'Optional. 4-digit year.', '2023'],
  ['Shift / Session', 'Optional. Paper / shift. Exam + Year + Shift together identify one paper.', 'Paper 2 (Aug 2023)'],
  ['Remarks', 'Optional. Any note about the question; stored with it.', ''],
  ['Topic', 'Optional. Chapter or topic, used for topic-wise practice. Keep spelling identical.', 'Inclusive Education'],
  ['Explanation (English / Hindi)', 'Optional. Why the correct answer is right; shown in review and practice.', ''],
  ['Multiple papers', 'One file may contain several exams / years / shifts — each becomes its own exam paper.', ''],
];

async function generateTemplate(outputPath) {
  const targetPath = outputPath || DEFAULT_PATH;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Shiksha Pariksha Question Bank';
  workbook.created = new Date();
  workbook.modified = new Date();

  // ─── Sheet 1: Questions ──────────────────────────────────────────
  const ws = workbook.addWorksheet('Questions', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLUMNS;

  const headerRow = ws.getRow(1);
  headerRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3A5F' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  headerRow.height = 32;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };

  const answerCol = COLUMNS.findIndex((c) => c.key === 'correct_answer') + 1;

  SAMPLE_ROWS.forEach((rowObj) => {
    const row = ws.addRow(rowObj);
    row.alignment = { vertical: 'top', wrapText: true };
    row.getCell(1).alignment = { vertical: 'top', horizontal: 'center' };
    row.getCell(answerCol).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F766E' } };
    for (let c = 1; c <= COLUMNS.length; c++) {
      row.getCell(c).border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    }
  });

  // Dropdown for Correct Answer on the first 5000 rows
  for (let r = 2; r <= 5001; r++) {
    ws.getCell(r, answerCol).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"A,B,C,D"'],
    };
  }

  // ─── Sheet 2: Start_Here ─────────────────────────────────────────
  const help = workbook.addWorksheet('Start_Here');
  help.columns = [
    { header: 'Column', key: 'c', width: 30 },
    { header: 'Rule', key: 'r', width: 80 },
    { header: 'Example', key: 'e', width: 32 },
  ];
  const helpHeader = help.getRow(1);
  helpHeader.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  helpHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
  helpHeader.height = 26;
  INSTRUCTIONS.forEach(([c, r, e]) => {
    const row = help.addRow({ c, r, e });
    row.alignment = { vertical: 'middle', wrapText: true };
    row.getCell(1).font = { bold: true };
  });

  await workbook.xlsx.writeFile(targetPath);
  console.log(`Excel template generated at: ${targetPath}`);
  return targetPath;
}

if (require.main === module) {
  generateTemplate()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to generate template:', err);
      process.exit(1);
    });
}

module.exports = { generateTemplate };

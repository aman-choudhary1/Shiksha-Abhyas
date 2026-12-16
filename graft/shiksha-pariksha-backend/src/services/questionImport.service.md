# shiksha-pariksha-backend/src/services/questionImport.service.js

- groupByExam · function · L12-L28 — function groupByExam(rows)
- findExamId · function · L33-L43 — async function findExamId(runner, { exam_name, year, shift })
- existingQuestionKeys · function · L48-L57 — async function existingQuestionKeys(runner, examId)
- rowKey · function · L59-L59 — rowKey = (row)
- locateIssues · function · L62-L71 — function locateIssues(issues, columns)
- analyze · function · L78-L262 — async function analyze(runner, fileBuffer, fileName, options)
- addRow · function · L91-L100 — addRow = (info, status, issues)
- paperFor · function · L103-L108 — paperFor = (key, label)
- count · function · L191-L191 — count = (status)
- rejection · function · L265-L270 — function rejection(report, message)
- QuestionImportService · class · L272-L400 — class QuestionImportService
- validateUpload · method · L276-L279 — static async validateUpload(fileBuffer, fileName, options = {})
- importQuestions · method · L285-L399 — static async importQuestions(fileBuffer, fileName, options = {})
- getSubjectId · function · L328-L334 — getSubjectId = async (subjName)

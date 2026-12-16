# shiksha-pariksha-backend/src/repositories/question.repository.js

- QuestionRepository · class · L3-L231 — class QuestionRepository
- insertQuestion · method · L7-L27 — static async insertQuestion(client, { exam_id, subject_id, question_number, question_text_en, question_text_hi, remarks, topic, explanation_en, explanation_hi })
- insertQuestionOptions · method · L32-L53 — static async insertQuestionOptions(client, questionId, options)
- deleteExamQuestions · method · L58-L63 — static async deleteExamQuestions(client, examId)
- findExistingQuestions · method · L68-L80 — static async findExistingQuestions(client, examId, subjectId, questionNumbers = [])
- listQuestions · method · L86-L183 — static async listQuestions({ examId, subjectId, search, page = 1, limit = 20 }, includeAnswerKey = false)
- getQuestionById · method · L188-L230 — static async getQuestionById(id, includeAnswerKey = false)

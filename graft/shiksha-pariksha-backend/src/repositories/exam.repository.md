# shiksha-pariksha-backend/src/repositories/exam.repository.js

- ExamRepository · class · L3-L236 — class ExamRepository
- findOrCreateExam · method · L7-L32 — static async findOrCreateExam(client, { name, year, shift, language, source_file })
- findOrCreateSubject · method · L37-L60 — static async findOrCreateSubject(client, name)
- listExams · method · L65-L84 — static async listExams()
- getExamById · method · L89-L107 — static async getExamById(id)
- getSubjectsForExam · method · L112-L126 — static async getSubjectsForExam(examId)
- deleteExam · method · L131-L135 — static async deleteExam(id)
- createImportJob · method · L140-L149 — static async createImportJob(client, { exam_id, file_name, total_rows })
- updateImportJob · method · L154-L174 — static async updateImportJob(client, id, { status, imported_rows, failed_rows, error_details })
- getImportJobs · method · L179-L209 — static async getImportJobs({ page = 1, limit = 20 })
- getImportJobById · method · L214-L235 — static async getImportJobById(id)

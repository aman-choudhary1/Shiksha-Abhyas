# shiksha-pariksha-backend/src/services/attempt.service.js

- AttemptService · class · L3-L387 — class AttemptService
- startAttempt · method · L8-L51 — static async startAttempt(testId, userId)
- getAttemptQuestions · method · L56-L98 — static async getAttemptQuestions(attemptId, userId)
- saveAnswer · method · L103-L135 — static async saveAnswer(attemptId, userId, questionId, selectedKey, timeSpentSec)
- clearAnswer · method · L140-L147 — static async clearAnswer(attemptId, userId, questionId)
- submitAttempt · method · L152-L198 — static async submitAttempt(attemptId, userId)
- getReview · method · L203-L238 — static async getReview(attemptId, userId)
- _comparison · method · L244-L279 — static async _comparison(attempt)
- _reviewRows · method · L281-L306 — static async _reviewRows(attemptId, testId)
- getUserResults · method · L311-L350 — static async getUserResults(userId, page = 1, limit = 10)
- _verifyActiveAttempt · method · L352-L373 — static async _verifyActiveAttempt(attemptId, userId)
- _verifyAttemptOwnership · method · L375-L386 — static async _verifyAttemptOwnership(attemptId, userId)

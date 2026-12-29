-- Migration 021: find answers by question (question reports, answer-key fixes, deleting a paper)
-- without reading the whole table. The old attempt_id index is dropped in exchange: the
-- UNIQUE (attempt_id, question_id) constraint already covers it, so saving an answer costs the same.
-- Building it blocks saving answers for a short while on a big table: run it outside test hours.

CREATE INDEX IF NOT EXISTS idx_attempt_answers_question ON attempt_answers(question_id);
DROP INDEX IF EXISTS idx_attempt_answers_attempt;

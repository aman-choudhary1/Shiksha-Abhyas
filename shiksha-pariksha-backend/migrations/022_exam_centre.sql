-- Migration 022: Exam Centre (strict exam mode for teachers)
-- An admin marks a test as an exam. Exams are taken in the Exam Centre only, once per person,
-- full screen. Leaving full screen or the window counts as a warning; at the limit the server
-- submits the paper itself.
-- New columns have constant defaults, so adding them does not rewrite the tables.

ALTER TABLE practice_tests ADD COLUMN IF NOT EXISTS is_exam BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS is_exam       BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS violations    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS violation_log JSONB   NOT NULL DEFAULT '[]'::jsonb;
-- manual | time | violations (NULL for practice tests and old attempts)
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS submit_reason VARCHAR(20);

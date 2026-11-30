-- Migration 006: Question bank columns for the bilingual Excel format
--
-- Excel column              -> Database
-- Question No.              -> questions.question_number
-- Subject                   -> subjects.name            (questions.subject_id)
-- Question (English/Hindi)  -> questions.question_text_en / question_text_hi
-- Option A-D (English/Hindi)-> question_options.option_text_en / option_text_hi
-- Correct Answer (A/B/C/D)  -> question_options.is_correct
-- Exam                      -> exams.name
-- Year                      -> exams.year
-- Shift / Session           -> exams.shift               (new)
-- Remarks                   -> questions.remarks         (new)
--
-- An exam paper is identified by (name, year, shift), e.g.
-- ("CTET", 2023, "Paper 2 (Aug 2023)").

ALTER TABLE exams     ADD COLUMN IF NOT EXISTS shift   VARCHAR(150);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS remarks TEXT;

CREATE INDEX IF NOT EXISTS idx_exams_name_year_shift
    ON exams (LOWER(name), year, LOWER(COALESCE(shift, '')));

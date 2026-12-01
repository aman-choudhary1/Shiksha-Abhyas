-- Migration 007: topics, answer explanations and practice history
--
-- Excel column              -> Database
-- Topic                     -> questions.topic
-- Explanation (English)     -> questions.explanation_en
-- Explanation (Hindi)       -> questions.explanation_hi

ALTER TABLE questions ADD COLUMN IF NOT EXISTS topic          VARCHAR(150);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS explanation_en TEXT;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS explanation_hi TEXT;

CREATE INDEX IF NOT EXISTS idx_questions_subject_topic ON questions(subject_id, topic);

-- Answers given in practice mode (outside timed tests)
CREATE TABLE IF NOT EXISTS practice_answers (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id)     ON DELETE CASCADE,
    question_id   BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_key  CHAR(1) NOT NULL CHECK (selected_key IN ('A','B','C','D')),
    is_correct    BOOLEAN NOT NULL,
    answered_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_practice_answers_user ON practice_answers(user_id, question_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_answers_question ON practice_answers(question_id);

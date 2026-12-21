-- School-class questions (Class 10 first) and worked solutions.
-- class_level NULL = the teacher exam bank (CTET / CGTET); a number = that school class.

ALTER TABLE questions ADD COLUMN IF NOT EXISTS class_level SMALLINT
    CHECK (class_level BETWEEN 1 AND 12);
CREATE INDEX IF NOT EXISTS idx_questions_class ON questions(class_level, subject_id);

-- hints and steps are lists of {"en": "...", "hi": "..."}, shown one at a time
CREATE TABLE IF NOT EXISTS question_solutions (
    question_id BIGINT PRIMARY KEY REFERENCES questions(id) ON DELETE CASCADE,
    hints       JSONB NOT NULL DEFAULT '[]',
    steps       JSONB NOT NULL DEFAULT '[]',
    verified    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Written (descriptive) questions with model answers, and the student's own marking.
-- Kept apart from `questions` so they can never be picked into an MCQ test.

CREATE TABLE IF NOT EXISTS written_questions (
    id          BIGSERIAL PRIMARY KEY,
    class_level SMALLINT NOT NULL CHECK (class_level BETWEEN 1 AND 12),
    subject_id  BIGINT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    source      TEXT NOT NULL,                 -- which paper it came from
    code        TEXT NOT NULL,                 -- place in the paper: '2', '12a', '12b' (a/b = either one)
    marks       SMALLINT NOT NULL CHECK (marks BETWEEN 1 AND 10),
    topic       TEXT,
    text_en     TEXT NOT NULL,
    text_hi     TEXT,
    table_data  JSONB,                         -- rows of cells, for questions that come with a table
    hints       JSONB NOT NULL DEFAULT '[]',   -- [{en, hi}]
    answer      JSONB NOT NULL DEFAULT '[]',   -- model answer, line by line [{en, hi}]
    points      JSONB NOT NULL DEFAULT '[]',   -- marking points [{en, hi, marks}]
    verified    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (subject_id, source, code)
);
CREATE INDEX IF NOT EXISTS idx_written_class ON written_questions(class_level, subject_id);

-- One row each time a student marks their own answer; the latest one counts
CREATE TABLE IF NOT EXISTS written_attempts (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id   BIGINT NOT NULL REFERENCES written_questions(id) ON DELETE CASCADE,
    ticked        JSONB NOT NULL DEFAULT '[]',  -- positions of the marking points the student had
    marks_awarded NUMERIC(4,1) NOT NULL,
    created_at    TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_written_attempts_user ON written_attempts(user_id, question_id, created_at DESC);

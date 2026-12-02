-- Migration 008: learners report mistakes in questions (wrong answer key, typo, translation)

CREATE TABLE IF NOT EXISTS question_reports (
    id             BIGSERIAL PRIMARY KEY,
    question_id    BIGINT NOT NULL REFERENCES questions(id)     ON DELETE CASCADE,
    user_id        BIGINT NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
    attempt_id     BIGINT          REFERENCES test_attempts(id) ON DELETE SET NULL,
    issue_type     VARCHAR(20) NOT NULL
                       CHECK (issue_type IN ('wrong_answer','question_error','option_error','translation','other')),
    suggested_key  CHAR(1) CHECK (suggested_key IN ('A','B','C','D')),
    comment        TEXT,
    status         VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','fixed','rejected')),
    admin_note     TEXT,
    resolved_by    BIGINT REFERENCES users(id) ON DELETE SET NULL,
    resolved_at    TIMESTAMPTZ,
    created_at     TIMESTAMPTZ DEFAULT NOW(),
    updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- One open report per learner per question (a new report updates it)
CREATE UNIQUE INDEX IF NOT EXISTS idx_question_reports_open
    ON question_reports(question_id, user_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_question_reports_status ON question_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_question_reports_user   ON question_reports(user_id, updated_at DESC);

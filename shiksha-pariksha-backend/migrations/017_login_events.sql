-- Migration 017: one row per successful sign-in, for the admin analytics dashboard.
-- Only the role, the sign-in method and a device class are kept: no IP address, no browser string.

CREATE TABLE IF NOT EXISTS login_events (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role        VARCHAR(20) NOT NULL,
    method      VARCHAR(20) NOT NULL DEFAULT 'password' CHECK (method IN ('password','vsk_password','vsk_sso')),
    device      VARCHAR(10) NOT NULL DEFAULT 'desktop' CHECK (device IN ('mobile','tablet','desktop')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_events_time ON login_events(created_at);
CREATE INDEX IF NOT EXISTS idx_login_events_user ON login_events(user_id, created_at DESC);

-- Date-range filters on attempts and practice
CREATE INDEX IF NOT EXISTS idx_attempts_submitted ON test_attempts(submitted_at);
CREATE INDEX IF NOT EXISTS idx_attempts_started   ON test_attempts(started_at);
CREATE INDEX IF NOT EXISTS idx_practice_answers_time ON practice_answers(answered_at);

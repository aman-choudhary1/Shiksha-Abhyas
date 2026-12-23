-- Self-registration for teachers without a VSK login, with admin approval.
-- Existing accounts stay 'approved'. A self-registered account starts 'pending' and cannot
-- sign in until an admin approves it.

ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status VARCHAR(10) NOT NULL DEFAULT 'approved';
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_approval;
ALTER TABLE users ADD CONSTRAINT chk_users_approval
  CHECK (approval_status IN ('pending', 'approved', 'rejected'));

ALTER TABLE users ADD COLUMN IF NOT EXISTS self_registered BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewed_by  BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewed_at  TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS review_note  VARCHAR(200);

CREATE INDEX IF NOT EXISTS idx_users_pending ON users (created_at) WHERE approval_status = 'pending';
CREATE INDEX IF NOT EXISTS idx_users_created ON users (created_at);

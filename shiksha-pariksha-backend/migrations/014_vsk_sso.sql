-- Sign in with a VSK (attendance) account.
-- A VSK teacher gets one users row, keyed by sso_sub ('teacher:<teacher_code>'), created on first
-- sign-in. Such a row has no email/phone and no usable password here: VSK checks the password.

ALTER TABLE users ADD COLUMN IF NOT EXISTS sso_sub     TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sso_login   VARCHAR(50);   -- VSK teacher code, for admins
ALTER TABLE users ADD COLUMN IF NOT EXISTS udise_code  VARCHAR(20);   -- the teacher's school in VSK
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_sso_sub ON users (sso_sub);

ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_contact;
ALTER TABLE users ADD CONSTRAINT chk_users_contact
  CHECK (phone IS NOT NULL OR email IS NOT NULL OR sso_sub IS NOT NULL);

-- Migration 015: every VSK staff type takes tests, VSK officers read the reports.
--
-- Staff (Teacher, headMaster, nonTeaching; REGULAR, SAGES, GUEST, NAGAR_NIGAM, OTHER) all get
-- role 'teacher'. Their VSK role, staff group, school and district are kept on the users row so
-- the test reports can filter and scope by them.
-- Officers: Developer and stateAdmin become 'admin'; districtAdmin, districtProgrammer and DEO
-- become the view-only 'district' role, limited to district_cd.

ALTER TABLE users ADD COLUMN IF NOT EXISTS vsk_role     VARCHAR(30);   -- Teacher | headMaster | nonTeaching, or the officer's VSK role
ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_group  VARCHAR(20);   -- REGULAR | SAGES | GUEST | NAGAR_NIGAM | OTHER
ALTER TABLE users ADD COLUMN IF NOT EXISTS school_name  VARCHAR(250);
ALTER TABLE users ADD COLUMN IF NOT EXISTS district_cd  VARCHAR(10);

CREATE INDEX IF NOT EXISTS idx_users_district ON users (district_cd) WHERE sso_sub IS NOT NULL;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('teacher','student','parent','student_plus','district','admin'));

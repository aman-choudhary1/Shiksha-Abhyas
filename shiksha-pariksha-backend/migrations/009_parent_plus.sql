-- Migration 009: "Parent Plus" portal — a separate login for guardians with
-- attendance, school calendar, diary, marks, requests to the school, leave
-- applications, authorised pick-up persons and achievements.
--
-- Parent Plus users are linked to their children through the existing
-- parent_student_links table, so all existing parent features keep working.

-- ── New role ──────────────────────────────────────────────────
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('teacher','student','parent','parent_plus','admin'));

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_target_role_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_target_role_check
    CHECK (target_role IN ('teacher','student','parent','parent_plus','all'));

-- ── School profile (one row) ──────────────────────────────────
CREATE TABLE IF NOT EXISTS pp_school (
    id                 SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    name               VARCHAR(200) NOT NULL,
    region             VARCHAR(100),
    phone              VARCHAR(30),
    email              VARCHAR(150),
    website            VARCHAR(200),
    address            TEXT,
    udise_code         VARCHAR(30),
    board_affiliation  VARCHAR(50),
    established        VARCHAR(20),
    updated_at         TIMESTAMPTZ DEFAULT NOW()
);

-- ── Extra student details (personal info, addresses, class teacher) ──
CREATE TABLE IF NOT EXISTS pp_student_details (
    student_user_id       BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    admission_no          VARCHAR(30) UNIQUE,
    dob                   DATE,
    gender                VARCHAR(10),
    blood_group           VARCHAR(5),
    mother_tongue         VARCHAR(40),
    permanent_address     TEXT,
    correspondence_address TEXT,
    class_teacher_name    VARCHAR(120),
    class_teacher_phone   VARCHAR(20)
);

-- ── Daily attendance ──────────────────────────────────────────
-- Leave counts as absent; medical leave, on duty and permitted leave count as present.
CREATE TABLE IF NOT EXISTS pp_attendance (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    att_date         DATE   NOT NULL,
    status           VARCHAR(20) NOT NULL
                       CHECK (status IN ('present','absent','leave','medical_leave','on_duty','permitted_leave')),
    remark           TEXT,
    UNIQUE (student_user_id, att_date)
);
CREATE INDEX IF NOT EXISTS idx_pp_att_student_date ON pp_attendance(student_user_id, att_date);

-- ── School calendar: holidays, events, exams ──────────────────
CREATE TABLE IF NOT EXISTS pp_calendar_events (
    id          BIGSERIAL PRIMARY KEY,
    event_date  DATE NOT NULL,
    end_date    DATE,
    title       VARCHAR(200) NOT NULL,
    kind        VARCHAR(10) NOT NULL DEFAULT 'event'
                  CHECK (kind IN ('holiday','event','exam','meeting')),
    UNIQUE (event_date, title)
);
CREATE INDEX IF NOT EXISTS idx_pp_cal_date ON pp_calendar_events(event_date);

-- ── Diary: homework, remarks, notices, activities ─────────────
-- Entries are for a whole class (class_level [+ section]) or one student.
CREATE TABLE IF NOT EXISTS pp_diary (
    id               BIGSERIAL PRIMARY KEY,
    class_level      SMALLINT,
    section          VARCHAR(5),
    student_user_id  BIGINT REFERENCES users(id) ON DELETE CASCADE,
    category         VARCHAR(12) NOT NULL
                       CHECK (category IN ('homework','remark','notice','activity')),
    subject          VARCHAR(80),
    title            VARCHAR(200) NOT NULL,
    body             TEXT,
    entry_date       DATE NOT NULL DEFAULT CURRENT_DATE,
    created_by       BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pp_diary_class   ON pp_diary(class_level, entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_pp_diary_student ON pp_diary(student_user_id, entry_date DESC);

-- ── Exam marks (academic performance) ─────────────────────────
CREATE TABLE IF NOT EXISTS pp_marks (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exam_name        VARCHAR(80) NOT NULL,
    exam_date        DATE,
    subject          VARCHAR(80) NOT NULL,
    marks_obtained   NUMERIC(6,2) NOT NULL,
    max_marks        NUMERIC(6,2) NOT NULL CHECK (max_marks > 0),
    grade            VARCHAR(5),
    UNIQUE (student_user_id, exam_name, subject)
);

-- ── School communication: requests with a message thread ──────
CREATE TABLE IF NOT EXISTS pp_requests (
    id               BIGSERIAL PRIMARY KEY,
    parent_user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category         VARCHAR(20) NOT NULL DEFAULT 'general'
                       CHECK (category IN ('general','academic','fee','transport','health','other')),
    subject          VARCHAR(200) NOT NULL,
    status           VARCHAR(10) NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active','resolved','closed')),
    created_at       TIMESTAMPTZ DEFAULT NOW(),
    updated_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pp_req_parent ON pp_requests(parent_user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS pp_request_messages (
    id          BIGSERIAL PRIMARY KEY,
    request_id  BIGINT NOT NULL REFERENCES pp_requests(id) ON DELETE CASCADE,
    sender      VARCHAR(10) NOT NULL CHECK (sender IN ('parent','school')),
    message     TEXT NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pp_reqmsg_req ON pp_request_messages(request_id, created_at);

-- ── Leave applications ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pp_leaves (
    id               BIGSERIAL PRIMARY KEY,
    parent_user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_date        DATE NOT NULL,
    to_date          DATE NOT NULL,
    reason           TEXT NOT NULL,
    status           VARCHAR(10) NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','approved','rejected')),
    school_note      TEXT,
    created_at       TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_pp_leave_dates CHECK (to_date >= from_date)
);
CREATE INDEX IF NOT EXISTS idx_pp_leaves_parent ON pp_leaves(parent_user_id, created_at DESC);

-- ── Authorised pick-up persons ("Attender") ───────────────────
CREATE TABLE IF NOT EXISTS pp_authorized_persons (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name             VARCHAR(120) NOT NULL,
    relation         VARCHAR(40)  NOT NULL,
    phone            VARCHAR(20),
    address          TEXT,
    is_active        BOOLEAN DEFAULT TRUE,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pp_auth_student ON pp_authorized_persons(student_user_id);

-- ── Achievements ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pp_achievements (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    category         VARCHAR(20) NOT NULL DEFAULT 'academic'
                       CHECK (category IN ('academic','sports','arts','discipline','other')),
    awarded_on       DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX IF NOT EXISTS idx_pp_ach_student ON pp_achievements(student_user_id, awarded_on DESC);

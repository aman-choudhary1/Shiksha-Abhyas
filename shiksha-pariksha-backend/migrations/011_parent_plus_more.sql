-- Migration 011: more Parent Plus content — syllabus, learning feedback,
-- co-curricular activities and the photo gallery.

-- ── Syllabus: units and topics per class and subject ─────────
CREATE TABLE IF NOT EXISTS pp_syllabus (
    id           BIGSERIAL PRIMARY KEY,
    class_level  SMALLINT NOT NULL,
    subject      VARCHAR(80) NOT NULL,
    unit_no      SMALLINT NOT NULL,
    unit_title   VARCHAR(200) NOT NULL,
    topics       TEXT[] NOT NULL DEFAULT '{}',
    term         VARCHAR(30),
    UNIQUE (class_level, subject, unit_no)
);

-- ── Learning feedback from teachers, per subject ─────────────
CREATE TABLE IF NOT EXISTS pp_feedback (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject          VARCHAR(80) NOT NULL,
    teacher_name     VARCHAR(120),
    rating           SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    strengths        TEXT,
    next_steps       TEXT,
    term             VARCHAR(30),
    feedback_date    DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX IF NOT EXISTS idx_pp_feedback_student ON pp_feedback(student_user_id, feedback_date DESC);

-- ── Co-curricular activities ──────────────────────────────────
CREATE TABLE IF NOT EXISTS pp_activities (
    id               BIGSERIAL PRIMARY KEY,
    student_user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name             VARCHAR(160) NOT NULL,
    category         VARCHAR(12) NOT NULL DEFAULT 'other'
                       CHECK (category IN ('sports','arts','club','community','other')),
    role_or_level    VARCHAR(80),
    description      TEXT,
    activity_date    DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX IF NOT EXISTS idx_pp_activities_student ON pp_activities(student_user_id, activity_date DESC);

-- ── Photo gallery: school events (class_level NULL = whole school) ──
CREATE TABLE IF NOT EXISTS pp_gallery (
    id           BIGSERIAL PRIMARY KEY,
    class_level  SMALLINT,
    title        VARCHAR(160) NOT NULL,
    caption      TEXT,
    image_url    TEXT NOT NULL,
    event_date   DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX IF NOT EXISTS idx_pp_gallery_date ON pp_gallery(event_date DESC);

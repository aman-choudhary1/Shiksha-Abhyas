-- Migration 012: marks belong to a class, so a student's earlier classes
-- (for example Class 9 results) stay available next to the current class.

ALTER TABLE pp_marks ADD COLUMN IF NOT EXISTS class_level SMALLINT;

UPDATE pp_marks m
   SET class_level = COALESCE(sp.class_level, 0)
  FROM student_profiles sp
 WHERE sp.user_id = m.student_user_id AND m.class_level IS NULL;
UPDATE pp_marks SET class_level = 0 WHERE class_level IS NULL;

ALTER TABLE pp_marks ALTER COLUMN class_level SET NOT NULL;

ALTER TABLE pp_marks DROP CONSTRAINT IF EXISTS pp_marks_student_user_id_exam_name_subject_key;
ALTER TABLE pp_marks ADD CONSTRAINT pp_marks_student_class_exam_subject_key
    UNIQUE (student_user_id, class_level, exam_name, subject);

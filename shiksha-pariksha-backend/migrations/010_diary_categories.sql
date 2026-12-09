-- Migration 010: Student Diary categories.
-- Remarks are removed; "indiscipline" and "low_attendance" are added.

ALTER TABLE pp_diary DROP CONSTRAINT IF EXISTS pp_diary_category_check;
ALTER TABLE pp_diary ALTER COLUMN category TYPE VARCHAR(20);

-- Existing remarks are kept, as plain notices.
UPDATE pp_diary SET category = 'notice' WHERE category = 'remark';

ALTER TABLE pp_diary ADD CONSTRAINT pp_diary_category_check
    CHECK (category IN ('homework','indiscipline','low_attendance','notice','activity'));

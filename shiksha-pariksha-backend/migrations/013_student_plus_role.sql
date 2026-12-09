-- Migration 013: the "Parent Plus" login is now called "Student Plus".
-- Rename its role value and move the demo account to the new name.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE users SET role = 'student_plus' WHERE role = 'parent_plus';
ALTER TABLE users ADD CONSTRAINT users_role_check
    CHECK (role IN ('teacher','student','parent','student_plus','admin'));

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_target_role_check;
UPDATE notifications SET target_role = 'student_plus' WHERE target_role = 'parent_plus';
ALTER TABLE notifications ADD CONSTRAINT notifications_target_role_check
    CHECK (target_role IN ('teacher','student','parent','student_plus','all'));

-- Demo account: parentplus@shiksha.local -> studentplus@shiksha.local
UPDATE users SET email = 'studentplus@shiksha.local'
 WHERE email = 'parentplus@shiksha.local'
   AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'studentplus@shiksha.local');

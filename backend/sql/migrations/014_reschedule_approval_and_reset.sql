-- Add approval tracking for class_reschedules & owner reset timestamp on students
ALTER TABLE class_reschedules ADD COLUMN IF NOT EXISTS approval_notes TEXT NULL AFTER status;
ALTER TABLE class_reschedules ADD COLUMN IF NOT EXISTS approved_by INT NULL AFTER approval_notes;
ALTER TABLE class_reschedules ADD COLUMN IF NOT EXISTS approved_at DATETIME NULL AFTER approved_by;
ALTER TABLE students ADD COLUMN IF NOT EXISTS reschedule_reset_at DATETIME NULL;

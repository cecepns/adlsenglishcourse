-- Add reschedule_seq to class_reschedules to track "Reschedule ke-X dari 6" within 12-meeting / 3-month cycle
ALTER TABLE class_reschedules ADD COLUMN IF NOT EXISTS reschedule_seq INT NULL AFTER status;

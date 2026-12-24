-- A short comment per application, e.g. "I have 35 days of speedups".
-- When the King appoints the applicant, the comment is copied to the booking.
ALTER TABLE appointment_applications ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';

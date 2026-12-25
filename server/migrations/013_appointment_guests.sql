-- The admin can put a player in a slot by typing their name, even without a website account.
ALTER TABLE appointment_bookings ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE appointment_bookings ADD COLUMN IF NOT EXISTS guest_name TEXT;
ALTER TABLE appointment_bookings DROP CONSTRAINT IF EXISTS appointment_bookings_holder_chk;
ALTER TABLE appointment_bookings ADD CONSTRAINT appointment_bookings_holder_chk
  CHECK ((user_id IS NOT NULL AND guest_name IS NULL) OR (user_id IS NULL AND length(trim(guest_name)) > 0));
-- The same typed name cannot hold two positions at the same time
CREATE UNIQUE INDEX IF NOT EXISTS appointment_bookings_guest_slot_uq
  ON appointment_bookings (schedule_id, lower(trim(guest_name)), slot_start) WHERE guest_name IS NOT NULL;

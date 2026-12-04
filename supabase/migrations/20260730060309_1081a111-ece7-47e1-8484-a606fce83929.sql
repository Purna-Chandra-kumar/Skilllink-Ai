ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS service_title text NOT NULL DEFAULT '';

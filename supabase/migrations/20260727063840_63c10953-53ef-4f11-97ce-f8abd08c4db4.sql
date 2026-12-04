ALTER TABLE public.worker_profiles
  ADD COLUMN IF NOT EXISTS profession text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS working_hours text,
  ADD COLUMN IF NOT EXISTS skills text[] NOT NULL DEFAULT '{}';

UPDATE public.worker_profiles SET profession = headline WHERE profession = '' AND headline <> '';
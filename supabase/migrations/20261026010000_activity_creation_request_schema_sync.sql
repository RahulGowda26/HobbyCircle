ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS creation_request_id TEXT;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'activities_creation_request_id_length_check'
      AND conrelid = 'public.activities'::regclass
  ) THEN
    ALTER TABLE public.activities
      ADD CONSTRAINT activities_creation_request_id_length_check
      CHECK (
        creation_request_id IS NULL
        OR pg_catalog.char_length(creation_request_id) BETWEEN 1 AND 128
      );
  END IF;
END;
$migration$;

CREATE UNIQUE INDEX IF NOT EXISTS activities_creator_creation_request_uidx
  ON public.activities (creator_id, creation_request_id)
  WHERE creation_request_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';

-- HobbyCircle: production-correct activity expiration.
-- scheduled_at remains the start instant. Existing rows receive a documented
-- one-hour default end time; scheduled_at is never changed.

ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS end_at TIMESTAMPTZ;

UPDATE public.activities
SET end_at = scheduled_at + interval '1 hour'
WHERE end_at IS NULL;

ALTER TABLE public.activities ALTER COLUMN end_at SET NOT NULL;
ALTER TABLE public.activities DROP CONSTRAINT IF EXISTS activities_end_after_start;
ALTER TABLE public.activities ADD CONSTRAINT activities_end_after_start CHECK (end_at > scheduled_at);
CREATE INDEX IF NOT EXISTS idx_activities_end_at ON public.activities(end_at);

-- Defense in depth: reject joined/waitlisted writes after expiration.
CREATE OR REPLACE FUNCTION public.prevent_expired_activity_participation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('joined', 'waitlisted') AND EXISTS (
    SELECT 1 FROM public.activities a
    WHERE a.id = NEW.activity_id AND a.end_at <= now()
  ) THEN
    RAISE EXCEPTION 'Activity has ended and cannot accept participants';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_expired_activity_participation ON public.activity_participants;
CREATE TRIGGER trg_prevent_expired_activity_participation
  BEFORE INSERT OR UPDATE OF status ON public.activity_participants
  FOR EACH ROW EXECUTE FUNCTION public.prevent_expired_activity_participation();
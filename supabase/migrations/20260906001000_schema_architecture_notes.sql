-- HobbyCircle schema architecture follow-up.
-- Remote migration history must be verified before applying this migration.
-- The two historical repair migrations at 20260905213000 and 20260905220000
-- overlap; neither is rewritten or deleted here.
--
-- public.moments remains the canonical table because the current app uses it
-- for Profile and activity-linked permanent Moments. Home returns no global
-- permanent feed. The historical table-to-view replacement is not canonical.
-- This migration is intentionally data-preserving and only records that choice.

COMMENT ON TABLE public.moments IS
  'Permanent profile/activity Moments; Stories are separate 24-hour content.';
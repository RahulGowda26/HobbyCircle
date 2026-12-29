-- Support activity poster images used by creation, discovery, and detail screens.
-- Nullable so existing activities remain valid and no placeholder URL is required.

ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS photo_url TEXT;

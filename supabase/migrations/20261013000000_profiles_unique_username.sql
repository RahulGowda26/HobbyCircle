-- ==============================================================================
-- HOBBYCIRCLE — UNIQUE USERNAME SYSTEM MIGRATION
-- Migration: 20261013000000_profiles_unique_username.sql
-- Enforces application-wide unique, case-insensitive usernames (@username)
-- ==============================================================================

-- 1. Add username column to profiles table if not exists
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS username TEXT;

-- 2. Create case-insensitive unique index on lower(username)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower 
ON public.profiles (LOWER(username)) 
WHERE username IS NOT NULL;

-- 3. Add check constraint for allowed characters and length (3-30 chars, alphanumeric + underscores)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'check_profiles_username_format'
  ) THEN
    ALTER TABLE public.profiles
    ADD CONSTRAINT check_profiles_username_format
    CHECK (username IS NULL OR username ~ '^[a-zA-Z0-9_]{3,30}$');
  END IF;
END $$;

-- 4. Backfill existing profiles with default lowercase usernames where null
-- Generate unique username based on lower(first_name) or 'user_' + substr(id, 1, 6)
UPDATE public.profiles
SET username = LOWER(REGEXP_REPLACE(first_name, '[^a-zA-Z0-9_]', '', 'g'))
WHERE username IS NULL 
  AND first_name IS NOT NULL 
  AND length(REGEXP_REPLACE(first_name, '[^a-zA-Z0-9_]', '', 'g')) >= 3;

-- For any remaining profiles where username is still null or conflicted, generate fallback
UPDATE public.profiles
SET username = 'user_' || SUBSTRING(id::TEXT, 1, 6)
WHERE username IS NULL;

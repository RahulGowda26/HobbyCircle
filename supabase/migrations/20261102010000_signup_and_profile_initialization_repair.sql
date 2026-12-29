-- ==============================================================================
-- FORAY — Migration: 20261102010000_signup_and_profile_initialization_repair.sql
-- Resolves root-cause signup failure, missing profile trigger, and username checks
-- ==============================================================================

-- 1. Relax NOT NULL constraints on public.profiles for uncompleted onboarding drafts
-- Validation is enforced strictly at onboarding completion (ProfileService.completeOnboarding)
ALTER TABLE public.profiles ALTER COLUMN first_name DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN date_of_birth DROP NOT NULL;

-- 1b. Ensure user_locations latitude and longitude have sensible defaults and do not block registration
ALTER TABLE public.user_locations ALTER COLUMN latitude DROP NOT NULL;
ALTER TABLE public.user_locations ALTER COLUMN longitude DROP NOT NULL;
ALTER TABLE public.user_locations ALTER COLUMN latitude SET DEFAULT 12.9715987;
ALTER TABLE public.user_locations ALTER COLUMN longitude SET DEFAULT 77.5945627;

-- 2. Add username column if missing or ensure unique index
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'username'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN username TEXT;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower_unique
  ON public.profiles (LOWER(username))
  WHERE username IS NOT NULL;

-- 3. Automatic Profile Creation Trigger on auth.users
-- Guarantees that every new registration (Email/Password, OAuth, OTP) immediately
-- receives an initialized profile and default state without client-side race conditions.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $$
DECLARE
  v_first_name TEXT;
  v_username TEXT;
  v_avatar_url TEXT;
  v_counter INTEGER := 0;
  v_candidate_username TEXT;
BEGIN
  -- Extract first name from metadata or email username
  v_first_name := COALESCE(
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1),
    'Member'
  );

  -- Extract avatar URL if provided by OAuth provider (e.g. Google)
  v_avatar_url := COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture',
    NULL
  );

  -- Generate clean, sanitized base username adhering to ^[a-zA-Z0-9_]{3,30}$
  v_candidate_username := LOWER(REGEXP_REPLACE(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  IF v_candidate_username IS NULL OR LENGTH(v_candidate_username) < 3 THEN
    v_candidate_username := 'user_' || SUBSTRING(REPLACE(NEW.id::text, '-', '') FROM 1 FOR 6);
  ELSIF LENGTH(v_candidate_username) > 20 THEN
    v_candidate_username := SUBSTRING(v_candidate_username FROM 1 FOR 20);
  END IF;

  v_username := v_candidate_username;

  -- Ensure username uniqueness
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(v_username)) LOOP
    v_counter := v_counter + 1;
    v_username := v_candidate_username || v_counter::text;
  END LOOP;

  -- Insert profile row
  BEGIN
    INSERT INTO public.profiles (
      id,
      first_name,
      username,
      avatar_url,
      onboarding_completed,
      onboarding_step,
      created_at,
      updated_at
    ) VALUES (
      NEW.id,
      v_first_name,
      v_username,
      v_avatar_url,
      false,
      'welcome',
      now(),
      now()
    )
    ON CONFLICT (id) DO UPDATE
    SET
      first_name = COALESCE(public.profiles.first_name, EXCLUDED.first_name),
      username = COALESCE(public.profiles.username, EXCLUDED.username),
      avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
      updated_at = now();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user: Failed to insert profile for user %: %', NEW.id, SQLERRM;
  END;

  -- Initialize default user location record (Bengaluru default)
  BEGIN
    INSERT INTO public.user_locations (
      user_id,
      latitude,
      longitude,
      city,
      country,
      location_updated_at
    ) VALUES (
      NEW.id,
      12.9715987,
      77.5945627,
      'Bengaluru',
      'India',
      now()
    )
    ON CONFLICT (user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user: Failed to insert default user_locations for user %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$$;

-- Attach trigger to auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. Secure RPC for case-insensitive username availability check
-- Callable by both anon (during pre-signup checks) and authenticated users without 42501 errors
CREATE OR REPLACE FUNCTION public.check_username_available(
  p_username TEXT,
  p_exclude_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $$
DECLARE
  v_normalized TEXT;
  v_exists BOOLEAN;
BEGIN
  IF p_username IS NULL THEN
    RETURN FALSE;
  END IF;

  v_normalized := LOWER(TRIM(p_username));
  IF LENGTH(v_normalized) < 3 OR LENGTH(v_normalized) > 30 THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE LOWER(username) = v_normalized
      AND (p_exclude_user_id IS NULL OR id != p_exclude_user_id)
  ) INTO v_exists;

  RETURN NOT v_exists;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_username_available(TEXT, UUID) FROM public;
GRANT EXECUTE ON FUNCTION public.check_username_available(TEXT, UUID) TO anon, authenticated;

-- 5. Explicit table grants for authenticated role
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_hobbies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_availability TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_hobby_playstyles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_motivations TO authenticated;


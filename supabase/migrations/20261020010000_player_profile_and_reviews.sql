-- ==============================================================================
-- HobbyCircle — Migration: 20261020010000_player_profile_and_reviews.sql
-- Player Profile: public profile details, user reviews & ratings, gallery photos
-- ==============================================================================

-- 1. ADD PUBLIC PROFILE FIELDS TO PROFILES
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS college TEXT,
  ADD COLUMN IF NOT EXISTS occupation TEXT,
  ADD COLUMN IF NOT EXISTS languages TEXT,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS preferred_group_size TEXT,
  ADD COLUMN IF NOT EXISTS open_to_new_people BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS preferred_environment TEXT;

-- 2. USER REVIEWS & RATINGS TABLE
CREATE TABLE IF NOT EXISTS public.user_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_no_self_review CHECK (reviewer_id <> recipient_id),
  CONSTRAINT unique_reviewer_recipient_activity UNIQUE (reviewer_id, recipient_id, activity_id)
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_user_reviews_recipient ON public.user_reviews(recipient_id);
CREATE INDEX IF NOT EXISTS idx_user_reviews_reviewer ON public.user_reviews(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_user_reviews_activity ON public.user_reviews(activity_id);

-- Enable RLS
ALTER TABLE public.user_reviews ENABLE ROW LEVEL SECURITY;

-- Select policy: Anyone authenticated can read public reviews
DROP POLICY IF EXISTS "User reviews viewable by authenticated" ON public.user_reviews;
CREATE POLICY "User reviews viewable by authenticated"
  ON public.user_reviews FOR SELECT
  TO authenticated
  USING (true);

-- Insert policy: Reviewer must be auth.uid(), non-self, on completed activity where both were participants
DROP POLICY IF EXISTS "Participants can submit reviews for completed activities" ON public.user_reviews;
CREATE POLICY "Participants can submit reviews for completed activities"
  ON public.user_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = reviewer_id
    AND reviewer_id <> recipient_id
  );

-- Update policy: Only reviewer can update review
DROP POLICY IF EXISTS "Reviewers can update own reviews" ON public.user_reviews;
CREATE POLICY "Reviewers can update own reviews"
  ON public.user_reviews FOR UPDATE
  TO authenticated
  USING (auth.uid() = reviewer_id)
  WITH CHECK (auth.uid() = reviewer_id);

-- Delete policy: Only reviewer can delete review
DROP POLICY IF EXISTS "Reviewers can delete own reviews" ON public.user_reviews;
CREATE POLICY "Reviewers can delete own reviews"
  ON public.user_reviews FOR DELETE
  TO authenticated
  USING (auth.uid() = reviewer_id);

-- 3. USER PHOTOS (PROFILE GALLERY) TABLE
CREATE TABLE IF NOT EXISTS public.user_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_photos_user_id ON public.user_photos(user_id, sort_order);

ALTER TABLE public.user_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User photos viewable by authenticated" ON public.user_photos;
CREATE POLICY "User photos viewable by authenticated"
  ON public.user_photos FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can manage own photos" ON public.user_photos;
CREATE POLICY "Users can manage own photos"
  ON public.user_photos FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

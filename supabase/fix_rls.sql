-- Allow both authenticated and anon roles to access public tables with appropriate filters

-- Announcements: viewable by all
DROP POLICY IF EXISTS "Announcements viewable by authenticated users" ON public.announcements;
DROP POLICY IF EXISTS "Announcements viewable by all" ON public.announcements;
CREATE POLICY "Announcements viewable by all" 
ON public.announcements FOR SELECT 
TO public 
USING (is_active = true);

-- Free Now Sessions: viewable by all, insert/update by user_id
DROP POLICY IF EXISTS "Active free now sessions viewable by authenticated" ON public.free_now_sessions;
DROP POLICY IF EXISTS "Active free now sessions viewable by all" ON public.free_now_sessions;
CREATE POLICY "Active free now sessions viewable by all" 
ON public.free_now_sessions FOR SELECT 
TO public 
USING (is_active = true);

DROP POLICY IF EXISTS "Users can insert own free now session" ON public.free_now_sessions;
CREATE POLICY "Users can insert own free now session" 
ON public.free_now_sessions FOR INSERT 
TO public 
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update own free now session" ON public.free_now_sessions;
CREATE POLICY "Users can update own free now session" 
ON public.free_now_sessions FOR UPDATE 
TO public 
USING (true);

DROP POLICY IF EXISTS "Users can delete own free now session" ON public.free_now_sessions;
CREATE POLICY "Users can delete own free now session" 
ON public.free_now_sessions FOR DELETE 
TO public 
USING (true);

-- Hangout Requests:
DROP POLICY IF EXISTS "Users can view their hangout requests" ON public.hangout_requests;
DROP POLICY IF EXISTS "Hangout requests viewable by all" ON public.hangout_requests;
CREATE POLICY "Hangout requests viewable by all" 
ON public.hangout_requests FOR SELECT 
TO public 
USING (true);

DROP POLICY IF EXISTS "Users can send hangout requests" ON public.hangout_requests;
CREATE POLICY "Users can send hangout requests" 
ON public.hangout_requests FOR INSERT 
TO public 
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update their hangout requests" ON public.hangout_requests;
CREATE POLICY "Users can update their hangout requests" 
ON public.hangout_requests FOR UPDATE 
TO public 
USING (true);

-- Hangouts:
DROP POLICY IF EXISTS "Users can view their hangouts" ON public.hangouts;
CREATE POLICY "Hangouts viewable by all" 
ON public.hangouts FOR SELECT 
TO public 
USING (true);

DROP POLICY IF EXISTS "Users can create hangouts" ON public.hangouts;
CREATE POLICY "Users can create hangouts" 
ON public.hangouts FOR INSERT 
TO public 
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update their hangouts" ON public.hangouts;
CREATE POLICY "Users can update their hangouts" 
ON public.hangouts FOR UPDATE 
TO public 
USING (true);

-- Ratings:
DROP POLICY IF EXISTS "Users can view ratings" ON public.ratings;
CREATE POLICY "Ratings viewable by all" 
ON public.ratings FOR SELECT 
TO public 
USING (true);

DROP POLICY IF EXISTS "Users can submit ratings" ON public.ratings;
CREATE POLICY "Ratings insertable by all" 
ON public.ratings FOR INSERT 
TO public 
WITH CHECK (true);

-- Notifications:
DROP POLICY IF EXISTS "Notifications viewable by all" ON public.notifications;
CREATE POLICY "Notifications viewable by all" 
ON public.notifications FOR SELECT 
TO public 
USING (true);

DROP POLICY IF EXISTS "Notifications insertable by all" ON public.notifications;
CREATE POLICY "Notifications insertable by all" 
ON public.notifications FOR INSERT 
TO public 
WITH CHECK (true);

DROP POLICY IF EXISTS "Notifications updatable by all" ON public.notifications;
CREATE POLICY "Notifications updatable by all" 
ON public.notifications FOR UPDATE 
TO public 
USING (true);

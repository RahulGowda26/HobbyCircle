-- ==============================================================================
-- FORAY CONTROL — PHASE 3: DOMAIN 3 (CONTENT MANAGEMENT & MODERATION)
-- Authoritative schema extensions, tables, permissions, and administrative RPCs
-- ==============================================================================

-- 1. EXTEND public.posts FOR MODERATION & EDITORIAL PLACEMENTS
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'flagged', 'hidden', 'removed')),
  ADD COLUMN IF NOT EXISTS moderated_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz,
  ADD COLUMN IF NOT EXISTS moderation_reason text;

CREATE INDEX IF NOT EXISTS idx_posts_moderation ON public.posts(moderation_status, is_hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_featured ON public.posts(is_featured, created_at DESC);

-- 2. EXTEND public.post_comments FOR MODERATION
ALTER TABLE public.post_comments
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'flagged', 'hidden', 'removed')),
  ADD COLUMN IF NOT EXISTS moderated_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz,
  ADD COLUMN IF NOT EXISTS moderation_reason text;

CREATE INDEX IF NOT EXISTS idx_post_comments_moderation ON public.post_comments(moderation_status, is_hidden, created_at DESC);

-- 3. EXTEND public.stories FOR MODERATION
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'flagged', 'hidden', 'removed')),
  ADD COLUMN IF NOT EXISTS moderated_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz,
  ADD COLUMN IF NOT EXISTS moderation_reason text;

CREATE INDEX IF NOT EXISTS idx_stories_moderation ON public.stories(moderation_status, is_hidden, expires_at DESC);

-- 4. EXTEND public.announcements FOR AUDIENCE & PINNING
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS target_audience text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_announcements_active ON public.announcements(is_active, pinned DESC, sort_order ASC);

-- 5. CONTENT MODERATION QUEUE (REPORTED CONTENT)
CREATE TABLE IF NOT EXISTS public.content_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content_type text NOT NULL CHECK (content_type IN ('post', 'comment', 'story', 'media')),
    content_id uuid NOT NULL,
    author_id uuid REFERENCES auth.users(id),
    reason text NOT NULL,
    details text,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed', 'escalated')),
    resolved_at timestamptz,
    resolved_by uuid REFERENCES auth.users(id),
    resolution_notes text,
    action_taken text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_content_reports_status ON public.content_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_content ON public.content_reports(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_author ON public.content_reports(author_id);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view content reports" ON public.content_reports;
CREATE POLICY "Admins can view content reports"
    ON public.content_reports FOR SELECT
    TO authenticated
    USING (admin.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update content reports" ON public.content_reports;
CREATE POLICY "Admins can update content reports"
    ON public.content_reports FOR UPDATE
    TO authenticated
    USING (admin.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users can file content reports" ON public.content_reports;
CREATE POLICY "Users can file content reports"
    ON public.content_reports FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = reporter_id);

-- 6. SEED NEW GRANULAR PERMISSIONS & LINK TO ROLES
INSERT INTO admin.permissions (key, module, action, description)
VALUES
    ('content.restore', 'content', 'restore', 'Restore previously hidden or removed posts, comments and stories'),
    ('media.manage', 'content', 'media_manage', 'Inspect storage buckets, browse media assets, and identify orphaned files'),
    ('announcements.manage', 'marketing', 'announcements_manage', 'Create, publish, edit and schedule platform announcements')
ON CONFLICT (key) DO UPDATE SET 
    description = EXCLUDED.description,
    module = EXCLUDED.module,
    action = EXCLUDED.action;

INSERT INTO admin.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin.roles r
CROSS JOIN admin.permissions p
WHERE r.key IN ('super_admin', 'moderator')
  AND p.key IN ('content.restore', 'media.manage', 'announcements.manage')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 7. RPC: LIST POSTS DIRECTORY WITH SEARCH & FILTERING
CREATE OR REPLACE FUNCTION public.foray_admin_list_posts(
    p_search text DEFAULT NULL,
    p_status text DEFAULT 'all',
    p_type text DEFAULT 'all',
    p_sort text DEFAULT 'created_at_desc',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_result jsonb;
    v_total integer;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: user % is not an authorized administrator', v_caller
            USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'content.read') THEN
        RAISE EXCEPTION 'Access denied: user lacks content.read permission'
            USING ERRCODE = '42501';
    END IF;

    -- Compute filtered count
    SELECT count(*)
    INTO v_total
    FROM public.posts p
    LEFT JOIN public.profiles u ON u.id = p.user_id
    WHERE 
        (p_search IS NULL OR p_search = '' OR 
         p.caption ILIKE '%' || p_search || '%' OR
         p.location_name ILIKE '%' || p_search || '%' OR
         u.username ILIKE '%' || p_search || '%' OR
         u.first_name ILIKE '%' || p_search || '%')
      AND (
        p_status = 'all' OR
        (p_status = 'approved' AND p.moderation_status = 'approved' AND p.is_hidden = false) OR
        (p_status = 'hidden' AND (p.moderation_status = 'hidden' OR p.is_hidden = true)) OR
        (p_status = 'removed' AND p.moderation_status = 'removed') OR
        (p_status = 'flagged' AND p.moderation_status = 'flagged') OR
        (p_status = 'featured' AND p.is_featured = true)
      )
      AND (
        p_type = 'all' OR
        p.media_type = p_type
      );

    -- Fetch posts array
    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'posts', COALESCE(jsonb_agg(post_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            p.id,
            p.user_id,
            p.media_url,
            p.media_type,
            p.caption,
            p.location_name,
            p.is_hidden,
            p.is_featured,
            p.moderation_status,
            p.moderation_reason,
            p.moderated_at,
            p.created_at,
            p.updated_at,
            jsonb_build_object(
                'id', u.id,
                'first_name', u.first_name,
                'username', u.username,
                'avatar_url', u.avatar_url,
                'is_verified', u.is_verified
            ) AS author,
            h.name AS hobby_name,
            (SELECT count(*) FROM public.post_likes pl WHERE pl.post_id = p.id) AS likes_count,
            (SELECT count(*) FROM public.post_comments pc WHERE pc.post_id = p.id) AS comments_count,
            (SELECT count(*) FROM public.content_reports cr WHERE cr.content_type = 'post' AND cr.content_id = p.id) AS reports_count
        FROM public.posts p
        LEFT JOIN public.profiles u ON u.id = p.user_id
        LEFT JOIN public.hobbies h ON h.id = p.hobby_id
        WHERE 
            (p_search IS NULL OR p_search = '' OR 
             p.caption ILIKE '%' || p_search || '%' OR
             p.location_name ILIKE '%' || p_search || '%' OR
             u.username ILIKE '%' || p_search || '%' OR
             u.first_name ILIKE '%' || p_search || '%')
          AND (
            p_status = 'all' OR
            (p_status = 'approved' AND p.moderation_status = 'approved' AND p.is_hidden = false) OR
            (p_status = 'hidden' AND (p.moderation_status = 'hidden' OR p.is_hidden = true)) OR
            (p_status = 'removed' AND p.moderation_status = 'removed') OR
            (p_status = 'flagged' AND p.moderation_status = 'flagged') OR
            (p_status = 'featured' AND p.is_featured = true)
          )
          AND (
            p_type = 'all' OR
            p.media_type = p_type
          )
        ORDER BY
            CASE WHEN p_sort = 'created_at_desc' THEN p.created_at END DESC NULLS LAST,
            CASE WHEN p_sort = 'created_at_asc' THEN p.created_at END ASC NULLS LAST,
            CASE WHEN p_sort = 'likes_desc' THEN (SELECT count(*) FROM public.post_likes pl WHERE pl.post_id = p.id) END DESC NULLS LAST,
            p.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) post_row;

    RETURN v_result;
END;
$$;

-- 8. RPC: GET POST DETAILS & COMMENTS
CREATE OR REPLACE FUNCTION public.foray_admin_get_post_details(p_post_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_post record;
    v_comments jsonb;
    v_reports jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'content.read') THEN
        RAISE EXCEPTION 'Access denied: lacks content.read' USING ERRCODE = '42501';
    END IF;

    -- Fetch post record
    SELECT 
        p.id,
        p.user_id,
        p.media_url,
        p.media_type,
        p.caption,
        p.location_name,
        p.is_hidden,
        p.is_featured,
        p.moderation_status,
        p.moderation_reason,
        p.moderated_at,
        p.created_at,
        p.updated_at,
        u.first_name AS author_name,
        u.username AS author_username,
        u.avatar_url AS author_avatar,
        u.is_verified AS author_verified,
        h.name AS hobby_name,
        mod_p.first_name AS moderator_name,
        (SELECT count(*) FROM public.post_likes pl WHERE pl.post_id = p.id) AS likes_count,
        (SELECT count(*) FROM public.post_comments pc WHERE pc.post_id = p.id) AS comments_count
    INTO v_post
    FROM public.posts p
    LEFT JOIN public.profiles u ON u.id = p.user_id
    LEFT JOIN public.hobbies h ON h.id = p.hobby_id
    LEFT JOIN public.profiles mod_p ON mod_p.id = p.moderated_by
    WHERE p.id = p_post_id;

    IF v_post.id IS NULL THEN
        RAISE EXCEPTION 'Post not found: %', p_post_id USING ERRCODE = 'P0002';
    END IF;

    -- Fetch comments
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', pc.id,
        'user_id', pc.user_id,
        'text', pc.text,
        'created_at', pc.created_at,
        'is_hidden', pc.is_hidden,
        'moderation_status', pc.moderation_status,
        'author_name', c_u.first_name,
        'author_username', c_u.username,
        'author_avatar', c_u.avatar_url,
        'likes_count', pc.likes_count
    ) ORDER BY pc.created_at ASC), '[]'::jsonb)
    INTO v_comments
    FROM public.post_comments pc
    LEFT JOIN public.profiles c_u ON c_u.id = pc.user_id
    WHERE pc.post_id = p_post_id;

    -- Fetch reports against this post
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', cr.id,
        'reason', cr.reason,
        'details', cr.details,
        'status', cr.status,
        'reporter_name', rep_u.first_name,
        'reporter_username', rep_u.username,
        'created_at', cr.created_at
    ) ORDER BY cr.created_at DESC), '[]'::jsonb)
    INTO v_reports
    FROM public.content_reports cr
    LEFT JOIN public.profiles rep_u ON rep_u.id = cr.reporter_id
    WHERE cr.content_type = 'post' AND cr.content_id = p_post_id;

    RETURN jsonb_build_object(
        'post', to_jsonb(v_post),
        'comments', v_comments,
        'reports', v_reports
    );
END;
$$;

-- 9. RPC: MODERATE POST (HIDE, REMOVE, RESTORE, FEATURE)
CREATE OR REPLACE FUNCTION public.foray_admin_moderate_post(
    p_post_id uuid,
    p_action text,
    p_reason text,
    p_link_penalty boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_author_id uuid;
    v_old_status text;
    v_new_status text;
    v_is_hidden boolean;
    v_is_featured boolean;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'content.moderate') OR 
            admin.has_permission(v_caller, 'content.delete') OR 
            admin.has_permission(v_caller, 'content.restore') OR
            admin.has_permission(v_caller, 'content.publish')) THEN
        RAISE EXCEPTION 'Access denied: lacks content moderation permissions' USING ERRCODE = '42501';
    END IF;

    SELECT user_id, moderation_status, is_hidden, is_featured
    INTO v_author_id, v_old_status, v_is_hidden, v_is_featured
    FROM public.posts
    WHERE id = p_post_id;

    IF v_author_id IS NULL THEN
        RAISE EXCEPTION 'Post not found: %', p_post_id USING ERRCODE = 'P0002';
    END IF;

    IF p_action = 'hide' THEN
        v_new_status := 'hidden';
        v_is_hidden := true;
    ELSIF p_action = 'remove' THEN
        v_new_status := 'removed';
        v_is_hidden := true;
    ELSIF p_action = 'restore' THEN
        v_new_status := 'approved';
        v_is_hidden := false;
    ELSIF p_action = 'feature' THEN
        v_is_featured := true;
        v_new_status := v_old_status;
    ELSIF p_action = 'unfeature' THEN
        v_is_featured := false;
        v_new_status := v_old_status;
    ELSE
        RAISE EXCEPTION 'Invalid action: %', p_action USING ERRCODE = '22023';
    END IF;

    -- Update post
    UPDATE public.posts
    SET 
        moderation_status = v_new_status,
        is_hidden = v_is_hidden,
        is_featured = v_is_featured,
        moderated_by = v_caller,
        moderated_at = now(),
        moderation_reason = p_reason,
        updated_at = now()
    WHERE id = p_post_id;

    -- Optionally link violation to author's user moderation history
    IF p_action = 'remove' AND p_link_penalty = true THEN
        INSERT INTO admin.moderation_actions (
            user_id, admin_id, action_type, reason, metadata
        ) VALUES (
            v_author_id, v_caller, 'warn', 'Content removed for policy violation: ' || p_reason,
            jsonb_build_object('post_id', p_post_id, 'action', p_action)
        );
    END IF;

    -- Log audit action
    PERFORM admin.log_audit_action(
        'post.' || p_action,
        'content',
        'post',
        p_post_id::text,
        jsonb_build_object('status', v_old_status, 'is_hidden', v_is_hidden),
        jsonb_build_object('status', v_new_status, 'is_hidden', v_is_hidden, 'is_featured', v_is_featured),
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'post_id', p_post_id,
        'action', p_action,
        'moderation_status', v_new_status,
        'is_hidden', v_is_hidden,
        'is_featured', v_is_featured
    );
END;
$$;

-- 10. RPC: LIST COMMENTS WITH MODERATION STATE
CREATE OR REPLACE FUNCTION public.foray_admin_list_comments(
    p_search text DEFAULT NULL,
    p_status text DEFAULT 'all',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_result jsonb;
    v_total integer;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: user is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'content.read') THEN
        RAISE EXCEPTION 'Access denied: lacks content.read' USING ERRCODE = '42501';
    END IF;

    SELECT count(*)
    INTO v_total
    FROM public.post_comments pc
    LEFT JOIN public.profiles u ON u.id = pc.user_id
    WHERE 
        (p_search IS NULL OR p_search = '' OR 
         pc.text ILIKE '%' || p_search || '%' OR
         u.username ILIKE '%' || p_search || '%')
      AND (
        p_status = 'all' OR
        (p_status = 'approved' AND pc.moderation_status = 'approved' AND pc.is_hidden = false) OR
        (p_status = 'hidden' AND (pc.moderation_status = 'hidden' OR pc.is_hidden = true)) OR
        (p_status = 'removed' AND pc.moderation_status = 'removed')
      );

    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'comments', COALESCE(jsonb_agg(c_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            pc.id,
            pc.post_id,
            pc.user_id,
            pc.text,
            pc.is_hidden,
            pc.moderation_status,
            pc.moderation_reason,
            pc.likes_count,
            pc.created_at,
            jsonb_build_object(
                'id', u.id,
                'first_name', u.first_name,
                'username', u.username,
                'avatar_url', u.avatar_url
            ) AS author,
            p.caption AS post_caption,
            p.media_url AS post_media_url
        FROM public.post_comments pc
        LEFT JOIN public.profiles u ON u.id = pc.user_id
        LEFT JOIN public.posts p ON p.id = pc.post_id
        WHERE 
            (p_search IS NULL OR p_search = '' OR 
             pc.text ILIKE '%' || p_search || '%' OR
             u.username ILIKE '%' || p_search || '%')
          AND (
            p_status = 'all' OR
            (p_status = 'approved' AND pc.moderation_status = 'approved' AND pc.is_hidden = false) OR
            (p_status = 'hidden' AND (pc.moderation_status = 'hidden' OR pc.is_hidden = true)) OR
            (p_status = 'removed' AND pc.moderation_status = 'removed')
          )
        ORDER BY pc.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) c_row;

    RETURN v_result;
END;
$$;

-- 11. RPC: MODERATE COMMENT (REMOVE / HIDE / RESTORE)
CREATE OR REPLACE FUNCTION public.foray_admin_moderate_comment(
    p_comment_id uuid,
    p_action text,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_new_status text;
    v_is_hidden boolean;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: user is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF p_action = 'remove' OR p_action = 'hide' THEN
        v_new_status := 'removed';
        v_is_hidden := true;
    ELSIF p_action = 'restore' THEN
        v_new_status := 'approved';
        v_is_hidden := false;
    ELSE
        RAISE EXCEPTION 'Invalid action: %', p_action USING ERRCODE = '22023';
    END IF;

    UPDATE public.post_comments
    SET 
        moderation_status = v_new_status,
        is_hidden = v_is_hidden,
        moderated_by = v_caller,
        moderated_at = now(),
        moderation_reason = p_reason,
        updated_at = now()
    WHERE id = p_comment_id;

    PERFORM admin.log_audit_action(
        'comment.' || p_action,
        'content',
        'post_comments',
        p_comment_id::text,
        '{}'::jsonb,
        jsonb_build_object('moderation_status', v_new_status, 'is_hidden', v_is_hidden),
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'comment_id', p_comment_id,
        'moderation_status', v_new_status,
        'is_hidden', v_is_hidden
    );
END;
$$;

-- 12. RPC: LIST STORIES WITH STATUS & VIEWS
CREATE OR REPLACE FUNCTION public.foray_admin_list_stories(
    p_status text DEFAULT 'all',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_result jsonb;
    v_total integer;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    SELECT count(*)
    INTO v_total
    FROM public.stories s
    WHERE 
        p_status = 'all' OR
        (p_status = 'active' AND s.expires_at > now() AND s.is_hidden = false) OR
        (p_status = 'expired' AND s.expires_at <= now()) OR
        (p_status = 'removed' AND s.is_hidden = true);

    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'stories', COALESCE(jsonb_agg(s_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            s.id,
            s.user_id,
            s.media_url,
            s.media_type,
            s.caption,
            s.created_at,
            s.expires_at,
            s.is_hidden,
            s.moderation_status,
            s.moderation_reason,
            (s.expires_at <= now()) AS is_expired,
            jsonb_build_object(
                'id', u.id,
                'first_name', u.first_name,
                'username', u.username,
                'avatar_url', u.avatar_url
            ) AS author,
            (SELECT count(*) FROM public.story_views sv WHERE sv.story_id = s.id) AS views_count
        FROM public.stories s
        LEFT JOIN public.profiles u ON u.id = s.user_id
        WHERE 
            p_status = 'all' OR
            (p_status = 'active' AND s.expires_at > now() AND s.is_hidden = false) OR
            (p_status = 'expired' AND s.expires_at <= now()) OR
            (p_status = 'removed' AND s.is_hidden = true)
        ORDER BY s.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) s_row;

    RETURN v_result;
END;
$$;

-- 13. RPC: MODERATE STORY
CREATE OR REPLACE FUNCTION public.foray_admin_moderate_story(
    p_story_id uuid,
    p_action text,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_is_hidden boolean;
    v_status text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF p_action = 'remove' THEN
        v_is_hidden := true;
        v_status := 'removed';
    ELSIF p_action = 'restore' THEN
        v_is_hidden := false;
        v_status := 'approved';
    ELSE
        RAISE EXCEPTION 'Invalid story action: %', p_action USING ERRCODE = '22023';
    END IF;

    UPDATE public.stories
    SET 
        is_hidden = v_is_hidden,
        moderation_status = v_status,
        moderated_by = v_caller,
        moderated_at = now(),
        moderation_reason = p_reason
    WHERE id = p_story_id;

    PERFORM admin.log_audit_action(
        'story.' || p_action,
        'content',
        'stories',
        p_story_id::text,
        '{}'::jsonb,
        jsonb_build_object('is_hidden', v_is_hidden, 'status', v_status),
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'story_id', p_story_id,
        'is_hidden', v_is_hidden
    );
END;
$$;

-- 14. RPC: LIST CONTENT MODERATION QUEUE
CREATE OR REPLACE FUNCTION public.foray_admin_list_content_reports(
    p_status text DEFAULT 'pending',
    p_type text DEFAULT 'all',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_result jsonb;
    v_total integer;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    SELECT count(*)
    INTO v_total
    FROM public.content_reports cr
    WHERE 
        (p_status = 'all' OR cr.status = p_status)
        AND (p_type = 'all' OR cr.content_type = p_type);

    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'reports', COALESCE(jsonb_agg(rep_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            cr.id,
            cr.content_type,
            cr.content_id,
            cr.author_id,
            cr.reason,
            cr.details,
            cr.status,
            cr.resolution_notes,
            cr.action_taken,
            cr.created_at,
            cr.resolved_at,
            jsonb_build_object(
                'id', rep_p.id,
                'username', rep_p.username,
                'first_name', rep_p.first_name
            ) AS reporter,
            jsonb_build_object(
                'id', auth_p.id,
                'username', auth_p.username,
                'first_name', auth_p.first_name
            ) AS content_author,
            CASE 
                WHEN cr.content_type = 'post' THEN (SELECT p.caption FROM public.posts p WHERE p.id = cr.content_id)
                WHEN cr.content_type = 'comment' THEN (SELECT pc.text FROM public.post_comments pc WHERE pc.id = cr.content_id)
                WHEN cr.content_type = 'story' THEN (SELECT s.caption FROM public.stories s WHERE s.id = cr.content_id)
                ELSE NULL
            END AS snippet_preview,
            CASE 
                WHEN cr.content_type = 'post' THEN (SELECT p.media_url FROM public.posts p WHERE p.id = cr.content_id)
                WHEN cr.content_type = 'story' THEN (SELECT s.media_url FROM public.stories s WHERE s.id = cr.content_id)
                ELSE NULL
            END AS media_preview
        FROM public.content_reports cr
        LEFT JOIN public.profiles rep_p ON rep_p.id = cr.reporter_id
        LEFT JOIN public.profiles auth_p ON auth_p.id = cr.author_id
        WHERE 
            (p_status = 'all' OR cr.status = p_status)
            AND (p_type = 'all' OR cr.content_type = p_type)
        ORDER BY cr.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) rep_row;

    RETURN v_result;
END;
$$;

-- 15. RPC: RESOLVE CONTENT MODERATION REPORT
CREATE OR REPLACE FUNCTION public.foray_admin_resolve_content_report(
    p_report_id uuid,
    p_status text,
    p_resolution_notes text,
    p_action_taken text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_old_status text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    SELECT status INTO v_old_status
    FROM public.content_reports
    WHERE id = p_report_id;

    IF v_old_status IS NULL THEN
        RAISE EXCEPTION 'Content report not found: %', p_report_id USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.content_reports
    SET 
        status = p_status,
        resolved_at = now(),
        resolved_by = v_caller,
        resolution_notes = p_resolution_notes,
        action_taken = p_action_taken
    WHERE id = p_report_id;

    PERFORM admin.log_audit_action(
        'content_report.' || p_status,
        'content',
        'content_reports',
        p_report_id::text,
        jsonb_build_object('status', v_old_status),
        jsonb_build_object('status', p_status, 'resolution_notes', p_resolution_notes, 'action_taken', p_action_taken),
        'Moderator resolved content incident'
    );

    RETURN jsonb_build_object(
        'success', true,
        'report_id', p_report_id,
        'status', p_status
    );
END;
$$;

-- 16. RPC: STORAGE MEDIA ASSET BROWSER & ORPHAN DETECTOR
CREATE OR REPLACE FUNCTION public.foray_admin_list_storage_media(
    p_bucket text DEFAULT 'all',
    p_orphan_filter text DEFAULT 'all', -- 'all', 'orphans_only', 'referenced_only'
    p_limit integer DEFAULT 30,
    p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, storage, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_result jsonb;
    v_total integer;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'media.manage') OR admin.has_permission(v_caller, 'content.read')) THEN
        RAISE EXCEPTION 'Access denied: lacks media.manage permission' USING ERRCODE = '42501';
    END IF;

    -- Query storage objects with reference tracking
    SELECT count(*)
    INTO v_total
    FROM storage.objects o
    WHERE 
        (p_bucket = 'all' OR o.bucket_id = p_bucket)
        AND (
            p_orphan_filter = 'all' OR
            (p_orphan_filter = 'orphans_only' AND NOT (
                EXISTS (SELECT 1 FROM public.posts p WHERE p.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.profiles prof WHERE prof.avatar_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.communities c WHERE c.avatar_url LIKE '%' || o.name || '%')
            )) OR
            (p_orphan_filter = 'referenced_only' AND (
                EXISTS (SELECT 1 FROM public.posts p WHERE p.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.profiles prof WHERE prof.avatar_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.communities c WHERE c.avatar_url LIKE '%' || o.name || '%')
            ))
        );

    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'media', COALESCE(jsonb_agg(m_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            o.id,
            o.bucket_id,
            o.name,
            (o.metadata->>'size')::bigint AS size_bytes,
            (o.metadata->>'mimetype')::text AS mime_type,
            o.created_at,
            o.updated_at,
            NOT (
                EXISTS (SELECT 1 FROM public.posts p WHERE p.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.profiles prof WHERE prof.avatar_url LIKE '%' || o.name || '%') OR
                EXISTS (SELECT 1 FROM public.communities c WHERE c.avatar_url LIKE '%' || o.name || '%')
            ) AS is_orphan,
            CASE 
                WHEN o.bucket_id = 'avatars' THEN 'profile/community avatar'
                WHEN o.bucket_id = 'posts' THEN 'feed post media'
                WHEN o.bucket_id = 'stories' THEN 'ephemeral story media'
                WHEN o.bucket_id = 'chat-media' THEN 'private chat attachment'
                ELSE 'general media'
            END AS bucket_purpose
        FROM storage.objects o
        WHERE 
            (p_bucket = 'all' OR o.bucket_id = p_bucket)
            AND (
                p_orphan_filter = 'all' OR
                (p_orphan_filter = 'orphans_only' AND NOT (
                    EXISTS (SELECT 1 FROM public.posts p WHERE p.media_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.profiles prof WHERE prof.avatar_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.communities c WHERE c.avatar_url LIKE '%' || o.name || '%')
                )) OR
                (p_orphan_filter = 'referenced_only' AND (
                    EXISTS (SELECT 1 FROM public.posts p WHERE p.media_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.stories s WHERE s.media_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.profiles prof WHERE prof.avatar_url LIKE '%' || o.name || '%') OR
                    EXISTS (SELECT 1 FROM public.communities c WHERE c.avatar_url LIKE '%' || o.name || '%')
                ))
            )
        ORDER BY o.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) m_row;

    RETURN v_result;
END;
$$;

-- 17. RPC: ANNOUNCEMENTS MANAGEMENT
CREATE OR REPLACE FUNCTION public.foray_admin_list_announcements()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_rows jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', a.id,
        'title', a.title,
        'subtitle', a.subtitle,
        'description', a.description,
        'category', a.category,
        'badge_text', a.badge_text,
        'date_text', a.date_text,
        'image_url', a.image_url,
        'action_text', a.action_text,
        'action_url', a.action_url,
        'is_active', a.is_active,
        'sort_order', a.sort_order,
        'pinned', a.pinned,
        'target_audience', a.target_audience,
        'published_at', a.published_at,
        'created_at', a.created_at,
        'updated_at', a.updated_at
    ) ORDER BY a.pinned DESC, a.sort_order ASC, a.created_at DESC), '[]'::jsonb)
    INTO v_rows
    FROM public.announcements a;

    RETURN v_rows;
END;
$$;

-- 18. RPC: CREATE / EDIT ANNOUNCEMENT
CREATE OR REPLACE FUNCTION public.foray_admin_save_announcement(
    p_id uuid, -- NULL for new creation
    p_title text,
    p_subtitle text,
    p_description text,
    p_category text,
    p_badge_text text,
    p_date_text text,
    p_image_url text,
    p_action_text text,
    p_action_url text,
    p_is_active boolean,
    p_pinned boolean,
    p_sort_order integer,
    p_target_audience text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_announcement_id uuid;
    v_action text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'announcements.manage') OR admin.has_permission(v_caller, 'content.publish')) THEN
        RAISE EXCEPTION 'Access denied: lacks announcements.manage' USING ERRCODE = '42501';
    END IF;

    IF p_id IS NULL THEN
        v_action := 'announcement.create';
        INSERT INTO public.announcements (
            title, subtitle, description, category, badge_text, date_text,
            image_url, action_text, action_url, is_active, pinned, sort_order, target_audience
        ) VALUES (
            p_title, p_subtitle, p_description, p_category, p_badge_text, p_date_text,
            p_image_url, p_action_text, p_action_url, p_is_active, p_pinned, p_sort_order, p_target_audience
        ) RETURNING id INTO v_announcement_id;
    ELSE
        v_action := 'announcement.update';
        v_announcement_id := p_id;
        UPDATE public.announcements
        SET 
            title = p_title,
            subtitle = p_subtitle,
            description = p_description,
            category = p_category,
            badge_text = p_badge_text,
            date_text = p_date_text,
            image_url = p_image_url,
            action_text = p_action_text,
            action_url = p_action_url,
            is_active = p_is_active,
            pinned = p_pinned,
            sort_order = p_sort_order,
            target_audience = p_target_audience,
            updated_at = now()
        WHERE id = p_id;
    END IF;

    PERFORM admin.log_audit_action(
        v_action,
        'marketing',
        'announcements',
        v_announcement_id::text,
        '{}'::jsonb,
        jsonb_build_object('title', p_title, 'is_active', p_is_active, 'pinned', p_pinned),
        'Admin managed announcement placement'
    );

    RETURN jsonb_build_object(
        'success', true,
        'id', v_announcement_id
    );
END;
$$;


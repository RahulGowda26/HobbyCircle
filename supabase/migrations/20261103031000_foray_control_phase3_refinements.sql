-- ==============================================================================
-- FORAY CONTROL — PHASE 3: REFINEMENTS & ENHANCED PARAMETER DEFAULTS
-- ==============================================================================

-- 1. REFINED STORY MODERATION RPC
CREATE OR REPLACE FUNCTION public.foray_admin_moderate_story(
    p_story_id uuid,
    p_action text,
    p_reason text DEFAULT NULL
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
        RAISE EXCEPTION 'Access denied: user % is not an authorized administrator', v_caller
            USING ERRCODE = '42501';
    END IF;

    IF p_action = 'restore' THEN
        IF NOT (admin.has_permission(v_caller, 'content.restore') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.restore' USING ERRCODE = '42501';
        END IF;
        v_is_hidden := false;
        v_status := 'approved';
    ELSIF p_action = 'hide' THEN
        IF NOT (admin.has_permission(v_caller, 'content.delete') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.delete or content.moderate' USING ERRCODE = '42501';
        END IF;
        v_is_hidden := true;
        v_status := 'hidden';
    ELSIF p_action = 'remove' THEN
        IF NOT (admin.has_permission(v_caller, 'content.delete') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.delete or content.moderate' USING ERRCODE = '42501';
        END IF;
        v_is_hidden := true;
        v_status := 'removed';
    ELSE
        RAISE EXCEPTION 'Invalid story action: %', p_action USING ERRCODE = '22023';
    END IF;

    UPDATE public.stories
    SET 
        is_hidden = v_is_hidden,
        moderation_status = v_status,
        moderated_by = v_caller,
        moderated_at = now(),
        moderation_reason = COALESCE(p_reason, moderation_reason)
    WHERE id = p_story_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Story not found: %', p_story_id USING ERRCODE = 'P0002';
    END IF;

    -- Audit log entry
    PERFORM admin.log_audit_action(
        p_action => 'STORY_MODERATE',
        p_module => 'content',
        p_target_type => 'story',
        p_target_id => p_story_id::text,
        p_before => '{}'::jsonb,
        p_after => jsonb_build_object(
            'action', p_action,
            'is_hidden', v_is_hidden,
            'moderation_status', v_status,
            'reason', p_reason
        ),
        p_reason => p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'story_id', p_story_id,
        'action', p_action,
        'is_hidden', v_is_hidden,
        'moderation_status', v_status
    );
END;
$$;

-- 2. REFINED COMMENT MODERATION RPC
CREATE OR REPLACE FUNCTION public.foray_admin_moderate_comment(
    p_comment_id uuid,
    p_action text,
    p_reason text DEFAULT NULL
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

    IF p_action = 'hide' THEN
        IF NOT (admin.has_permission(v_caller, 'content.delete') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.delete or content.moderate' USING ERRCODE = '42501';
        END IF;
        v_new_status := 'hidden';
        v_is_hidden := true;
    ELSIF p_action = 'remove' THEN
        IF NOT (admin.has_permission(v_caller, 'content.delete') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.delete or content.moderate' USING ERRCODE = '42501';
        END IF;
        v_new_status := 'removed';
        v_is_hidden := true;
    ELSIF p_action = 'restore' THEN
        IF NOT (admin.has_permission(v_caller, 'content.restore') OR admin.has_permission(v_caller, 'content.moderate')) THEN
            RAISE EXCEPTION 'Access denied: lacks content.restore' USING ERRCODE = '42501';
        END IF;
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

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment not found: %', p_comment_id USING ERRCODE = 'P0002';
    END IF;

    PERFORM admin.log_audit_action(
        p_action => 'COMMENT_MODERATE',
        p_module => 'content',
        p_target_type => 'post_comments',
        p_target_id => p_comment_id::text,
        p_before => '{}'::jsonb,
        p_after => jsonb_build_object('moderation_status', v_new_status, 'is_hidden', v_is_hidden),
        p_reason => p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'comment_id', p_comment_id,
        'moderation_status', v_new_status,
        'is_hidden', v_is_hidden
    );
END;
$$;

-- 3. REFINED LIST COMMENTS WITH OPTIONAL POST_ID
DROP FUNCTION IF EXISTS public.foray_admin_list_comments(text, text, integer, integer);
DROP FUNCTION IF EXISTS public.foray_admin_list_comments(uuid, text, text, integer, integer);

CREATE OR REPLACE FUNCTION public.foray_admin_list_comments(
    p_post_id uuid DEFAULT NULL,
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
        (p_post_id IS NULL OR pc.post_id = p_post_id)
        AND (p_search IS NULL OR p_search = '' OR 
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
            (p_post_id IS NULL OR pc.post_id = p_post_id)
            AND (p_search IS NULL OR p_search = '' OR 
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

-- 4. REFINED POST DOSSIER DETAILS WITH AUDIT HISTORY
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
    v_history jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: user is not an administrator' USING ERRCODE = '42501';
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
        (SELECT count(*) FROM public.post_comments pc WHERE pc.post_id = p.id) AS comments_count,
        (SELECT count(*) FROM public.content_reports cr WHERE cr.content_type = 'post' AND cr.content_id = p.id) AS reports_count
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
        'content', pc.text,
        'text', pc.text,
        'likes_count', pc.likes_count,
        'is_hidden', pc.is_hidden,
        'moderation_status', pc.moderation_status,
        'created_at', pc.created_at,
        'author_username', cu.username,
        'author_name', cu.first_name,
        'author_avatar', cu.avatar_url
    ) ORDER BY pc.created_at ASC), '[]'::jsonb)
    INTO v_comments
    FROM public.post_comments pc
    LEFT JOIN public.profiles cu ON cu.id = pc.user_id
    WHERE pc.post_id = p_post_id;

    -- Fetch reports against this post
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', cr.id,
        'reporter_id', cr.reporter_id,
        'reason', cr.reason,
        'details', cr.details,
        'status', cr.status,
        'reporter_name', rep_u.first_name,
        'reporter_username', rep_u.username,
        'created_at', cr.created_at,
        'action_taken', cr.action_taken
    ) ORDER BY cr.created_at DESC), '[]'::jsonb)
    INTO v_reports
    FROM public.content_reports cr
    LEFT JOIN public.profiles rep_u ON rep_u.id = cr.reporter_id
    WHERE cr.content_type = 'post' AND cr.content_id = p_post_id;

    -- Fetch audit history for this post
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', al.id,
        'action', al.action,
        'admin_id', al.admin_id,
        'admin_email', (SELECT u.email FROM auth.users u WHERE u.id = al.admin_id),
        'notes', al.reason,
        'created_at', al.created_at
    ) ORDER BY al.created_at DESC), '[]'::jsonb)
    INTO v_history
    FROM admin.audit_logs al
    WHERE al.target_type = 'post' AND al.target_id = p_post_id::text;

    RETURN jsonb_build_object(
        'post', to_jsonb(v_post),
        'comments', v_comments,
        'reports', v_reports,
        'history', v_history
    );
END;
$$;

-- 5. REFINED LIST CONTENT REPORTS WITH FLEXIBLE PARAMETERS
DROP FUNCTION IF EXISTS public.foray_admin_list_content_reports;

CREATE OR REPLACE FUNCTION public.foray_admin_list_content_reports(
    p_status text DEFAULT 'pending',
    p_type text DEFAULT 'all',
    p_limit integer DEFAULT 25,
    p_offset integer DEFAULT 0,
    p_content_type text DEFAULT NULL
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
    v_effective_type text;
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

    v_effective_type := COALESCE(p_content_type, p_type, 'all');

    SELECT count(*)
    INTO v_total
    FROM public.content_reports cr
    WHERE 
        (p_status = 'all' OR cr.status = p_status)
        AND (v_effective_type = 'all' OR cr.content_type = v_effective_type);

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
            AND (v_effective_type = 'all' OR cr.content_type = v_effective_type)
        ORDER BY cr.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) rep_row;

    RETURN v_result;
END;
$$;

-- ==============================================================================
-- FORAY CONTROL — PHASE 2 REFINEMENTS & EXPIRY RECONCILIATION
-- Ensures suspension expiry auto-restoration and accurate status computation
-- ==============================================================================

-- 0. EXTEND user_restrictions CHECK CONSTRAINT TO SUPPORT FORAY CONTROL RESTRICTIONS
ALTER TABLE public.user_restrictions DROP CONSTRAINT IF EXISTS user_restrictions_restriction_type_check;
ALTER TABLE public.user_restrictions ADD CONSTRAINT user_restrictions_restriction_type_check 
  CHECK (restriction_type = ANY (ARRAY[
    'activity_join_ban'::text, 
    'full_ban'::text, 
    'full_restrict'::text, 
    'feature_post'::text, 
    'feature_activity_create'::text, 
    'feature_chat'::text
  ]));

-- 1. RECONCILE EXPIRED SUSPENSIONS FUNCTION & TRIGGER / RPC LOGIC
CREATE OR REPLACE FUNCTION public.foray_admin_reconcile_expired_statuses()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
BEGIN
    -- Reconcile expired profile suspensions
    UPDATE public.profiles
    SET 
        is_suspended = false,
        suspended_until = NULL,
        suspension_reason = NULL,
        updated_at = now()
    WHERE is_suspended = true 
      AND suspended_until IS NOT NULL 
      AND suspended_until <= now();

    -- Reconcile expired auth bans
    UPDATE auth.users
    SET banned_until = NULL
    WHERE banned_until IS NOT NULL 
      AND banned_until <= now();

    -- Reconcile expired feature restrictions
    UPDATE public.user_restrictions
    SET 
        is_active = false,
        revoked_at = now(),
        revocation_reason = 'Restriction expired automatically'
    WHERE is_active = true 
      AND expires_at IS NOT NULL 
      AND expires_at <= now();
END;
$$;

-- 2. UPDATE foray_admin_list_users TO USE EXPIRY RECONCILIATION & ACCURATE STATUS
CREATE OR REPLACE FUNCTION public.foray_admin_list_users(
    p_search text DEFAULT NULL,
    p_status text DEFAULT 'all',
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

    IF NOT admin.has_permission(v_caller, 'users.read') THEN
        RAISE EXCEPTION 'Access denied: user lacks users.read permission'
            USING ERRCODE = '42501';
    END IF;

    -- Self-heal any expired suspensions or restrictions before computing counts and listing
    PERFORM public.foray_admin_reconcile_expired_statuses();

    -- Compute filtered total count
    SELECT count(*)
    INTO v_total
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE 
        (p_search IS NULL OR p_search = '' OR 
         p.first_name ILIKE '%' || p_search || '%' OR
         p.username ILIKE '%' || p_search || '%' OR
         u.email ILIKE '%' || p_search || '%')
      AND (
        p_status = 'all' OR
        (p_status = 'suspended' AND (
            (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) OR
            (u.banned_until IS NOT NULL AND u.banned_until > now())
        )) OR
        (p_status = 'restricted' AND (
            NOT (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) AND
            (u.banned_until IS NULL OR u.banned_until <= now()) AND 
            EXISTS (
                SELECT 1 FROM public.user_restrictions ur 
                WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
            )
        )) OR
        (p_status = 'active' AND (
            NOT (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) AND
            (u.banned_until IS NULL OR u.banned_until <= now()) AND 
            NOT EXISTS (
                SELECT 1 FROM public.user_restrictions ur 
                WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
            )
        ))
      );

    -- Fetch users array
    SELECT jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'users', COALESCE(jsonb_agg(user_row), '[]'::jsonb)
    )
    INTO v_result
    FROM (
        SELECT 
            u.id,
            u.email,
            u.created_at,
            u.last_sign_in_at,
            p.first_name,
            p.username,
            p.avatar_url,
            p.onboarding_completed,
            p.is_verified,
            p.is_suspended,
            p.suspended_until,
            p.suspension_reason,
            CASE 
                WHEN (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) OR (u.banned_until IS NOT NULL AND u.banned_until > now()) THEN 'suspended'
                WHEN EXISTS (
                    SELECT 1 FROM public.user_restrictions ur 
                    WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
                ) THEN 'restricted'
                ELSE 'active'
            END AS account_status,
            (SELECT count(*) FROM public.user_hobbies uh WHERE uh.user_id = u.id) AS hobbies_count,
            (SELECT count(*) FROM public.activity_participants ap WHERE ap.user_id = u.id) +
            (SELECT count(*) FROM public.activities a WHERE a.creator_id = u.id) AS activities_count,
            (SELECT count(*) FROM public.community_members cm WHERE cm.user_id = u.id) AS communities_count,
            (SELECT count(*) FROM public.user_reports ur WHERE ur.reported_id = u.id) AS reports_count
        FROM auth.users u
        LEFT JOIN public.profiles p ON p.id = u.id
        WHERE 
            (p_search IS NULL OR p_search = '' OR 
             p.first_name ILIKE '%' || p_search || '%' OR
             p.username ILIKE '%' || p_search || '%' OR
             u.email ILIKE '%' || p_search || '%')
          AND (
            p_status = 'all' OR
            (p_status = 'suspended' AND (
                (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) OR
                (u.banned_until IS NOT NULL AND u.banned_until > now())
            )) OR
            (p_status = 'restricted' AND (
                NOT (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) AND
                (u.banned_until IS NULL OR u.banned_until <= now()) AND 
                EXISTS (
                    SELECT 1 FROM public.user_restrictions ur 
                    WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
                )
            )) OR
            (p_status = 'active' AND (
                NOT (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) AND
                (u.banned_until IS NULL OR u.banned_until <= now()) AND 
                NOT EXISTS (
                    SELECT 1 FROM public.user_restrictions ur 
                    WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
                )
            ))
          )
        ORDER BY
            CASE WHEN p_sort = 'created_at_desc' THEN u.created_at END DESC NULLS LAST,
            CASE WHEN p_sort = 'created_at_asc' THEN u.created_at END ASC NULLS LAST,
            CASE WHEN p_sort = 'username_asc' THEN p.username END ASC NULLS LAST,
            CASE WHEN p_sort = 'username_desc' THEN p.username END DESC NULLS LAST,
            CASE WHEN p_sort = 'last_active_desc' THEN u.last_sign_in_at END DESC NULLS LAST,
            u.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) user_row;

    RETURN v_result;
END;
$$;

-- 3. UPDATE foray_admin_get_user_360 WITH EXPIRY RECONCILIATION
CREATE OR REPLACE FUNCTION public.foray_admin_get_user_360(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_user record;
    v_hobbies jsonb;
    v_activities jsonb;
    v_communities jsonb;
    v_connections jsonb;
    v_posts jsonb;
    v_reports_against jsonb;
    v_reports_filed jsonb;
    v_mod_history jsonb;
    v_admin_notes jsonb;
    v_restrictions jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'users.read') THEN
        RAISE EXCEPTION 'Access denied: lacks users.read' USING ERRCODE = '42501';
    END IF;

    -- Reconcile expired statuses
    PERFORM public.foray_admin_reconcile_expired_statuses();

    -- Basic user and profile info
    SELECT 
        u.id,
        u.email,
        u.created_at,
        u.last_sign_in_at,
        u.banned_until,
        p.first_name,
        p.username,
        p.avatar_url,
        p.bio,
        p.date_of_birth,
        p.college,
        p.occupation,
        p.languages,
        p.discovery_radius_km,
        p.preferred_group_size,
        p.preferred_environment,
        p.open_to_new_people,
        p.onboarding_completed,
        p.onboarding_step,
        p.is_verified,
        p.is_suspended,
        p.suspended_until,
        p.suspension_reason,
        p.updated_at,
        CASE 
            WHEN (p.is_suspended = true AND (p.suspended_until IS NULL OR p.suspended_until > now())) OR (u.banned_until IS NOT NULL AND u.banned_until > now()) THEN 'suspended'
            WHEN EXISTS (
                SELECT 1 FROM public.user_restrictions ur 
                WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
            ) THEN 'restricted'
            ELSE 'active'
        END AS account_status
    INTO v_user
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE u.id = p_user_id;

    IF v_user.id IS NULL THEN
        RAISE EXCEPTION 'User not found: %', p_user_id USING ERRCODE = 'P0002';
    END IF;

    -- Hobbies
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', uh.id,
        'hobby_id', uh.hobby_id,
        'skill_level', uh.skill_level,
        'name', h.name,
        'category', h.category,
        'created_at', uh.created_at
    ) ORDER BY uh.created_at DESC), '[]'::jsonb)
    INTO v_hobbies
    FROM public.user_hobbies uh
    LEFT JOIN public.hobbies h ON h.id = uh.hobby_id
    WHERE uh.user_id = p_user_id;

    -- Activities (both created and joined)
    SELECT COALESCE(jsonb_agg(act_item ORDER BY act_item->>'scheduled_at' DESC NULLS LAST), '[]'::jsonb)
    INTO v_activities
    FROM (
        SELECT jsonb_build_object(
            'id', a.id,
            'title', a.title,
            'scheduled_at', a.scheduled_at,
            'location_name', a.location_name,
            'status', a.status,
            'role', 'creator',
            'created_at', a.created_at
        ) AS act_item
        FROM public.activities a
        WHERE a.creator_id = p_user_id
        UNION ALL
        SELECT jsonb_build_object(
            'id', a.id,
            'title', a.title,
            'scheduled_at', a.scheduled_at,
            'location_name', a.location_name,
            'status', ap.status,
            'role', 'participant',
            'created_at', ap.created_at
        ) AS act_item
        FROM public.activity_participants ap
        JOIN public.activities a ON a.id = ap.activity_id
        WHERE ap.user_id = p_user_id AND a.creator_id != p_user_id
    ) act_union;

    -- Communities
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'avatar_url', c.avatar_url,
        'role', cm.role,
        'joined_at', cm.joined_at
    ) ORDER BY cm.joined_at DESC), '[]'::jsonb)
    INTO v_communities
    FROM public.community_members cm
    JOIN public.communities c ON c.id = cm.community_id
    WHERE cm.user_id = p_user_id;

    -- Connections
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', conn.id,
        'friend_id', friend_p.id,
        'friend_name', friend_p.first_name,
        'friend_username', friend_p.username,
        'friend_avatar', friend_p.avatar_url,
        'direction', CASE WHEN conn.requester_id = p_user_id THEN 'outgoing' ELSE 'incoming' END,
        'status', conn.status,
        'created_at', conn.created_at
    ) ORDER BY conn.created_at DESC), '[]'::jsonb)
    INTO v_connections
    FROM public.connections conn
    JOIN public.profiles friend_p ON friend_p.id = CASE 
        WHEN conn.requester_id = p_user_id THEN conn.receiver_id 
        ELSE conn.requester_id 
    END
    WHERE conn.requester_id = p_user_id OR conn.receiver_id = p_user_id;

    -- Posts
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', p.id,
        'caption', p.caption,
        'media_url', p.media_url,
        'media_type', p.media_type,
        'created_at', p.created_at
    ) ORDER BY p.created_at DESC), '[]'::jsonb)
    INTO v_posts
    FROM public.posts p
    WHERE p.user_id = p_user_id;

    -- Reports against this user
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', r.id,
        'reporter_id', r.reporter_id,
        'reporter_name', rep_p.first_name,
        'reporter_username', rep_p.username,
        'reason', r.reason,
        'details', r.details,
        'status', r.status,
        'resolved_at', r.resolved_at,
        'resolution_notes', r.resolution_notes,
        'action_taken', r.action_taken,
        'created_at', r.created_at
    ) ORDER BY r.created_at DESC), '[]'::jsonb)
    INTO v_reports_against
    FROM public.user_reports r
    LEFT JOIN public.profiles rep_p ON rep_p.id = r.reporter_id
    WHERE r.reported_id = p_user_id;

    -- Reports filed by this user
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', r.id,
        'reported_id', r.reported_id,
        'reported_name', rep_p.first_name,
        'reported_username', rep_p.username,
        'reason', r.reason,
        'details', r.details,
        'status', r.status,
        'created_at', r.created_at
    ) ORDER BY r.created_at DESC), '[]'::jsonb)
    INTO v_reports_filed
    FROM public.user_reports r
    LEFT JOIN public.profiles rep_p ON rep_p.id = r.reported_id
    WHERE r.reporter_id = p_user_id;

    -- Moderation History
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', ma.id,
        'action_type', ma.action_type,
        'reason', ma.reason,
        'duration_days', ma.duration_days,
        'expires_at', ma.expires_at,
        'admin_id', ma.admin_id,
        'admin_name', adm_p.first_name,
        'created_at', ma.created_at
    ) ORDER BY ma.created_at DESC), '[]'::jsonb)
    INTO v_mod_history
    FROM admin.moderation_actions ma
    LEFT JOIN public.profiles adm_p ON adm_p.id = ma.admin_id
    WHERE ma.user_id = p_user_id;

    -- Admin Notes
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', an.id,
        'note', an.note,
        'admin_id', an.admin_id,
        'admin_name', adm_p.first_name,
        'created_at', an.created_at
    ) ORDER BY an.created_at DESC), '[]'::jsonb)
    INTO v_admin_notes
    FROM admin.user_admin_notes an
    LEFT JOIN public.profiles adm_p ON adm_p.id = an.admin_id
    WHERE an.user_id = p_user_id;

    -- Active Restrictions
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', ur.id,
        'restriction_type', ur.restriction_type,
        'reason', ur.reason,
        'started_at', ur.started_at,
        'expires_at', ur.expires_at,
        'is_active', ur.is_active,
        'revoked_at', ur.revoked_at,
        'revocation_reason', ur.revocation_reason
    ) ORDER BY ur.created_at DESC), '[]'::jsonb)
    INTO v_restrictions
    FROM public.user_restrictions ur
    WHERE ur.user_id = p_user_id;

    RETURN jsonb_build_object(
        'user', to_jsonb(v_user),
        'hobbies', v_hobbies,
        'activities', v_activities,
        'communities', v_communities,
        'connections', v_connections,
        'posts', v_posts,
        'reports_against', v_reports_against,
        'reports_filed', v_reports_filed,
        'moderation_history', v_mod_history,
        'admin_notes', v_admin_notes,
        'restrictions', v_restrictions
    );
END;
$$;

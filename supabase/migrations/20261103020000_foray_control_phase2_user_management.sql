-- ==============================================================================
-- FORAY CONTROL — PHASE 2: DOMAIN 2 (USER MANAGEMENT & MODERATION)
-- Authoritative schema extensions, tables, permissions, and administrative RPCs
-- ==============================================================================

-- 1. EXTEND public.profiles FOR MODERATION FLAGS
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS is_suspended boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspended_until timestamptz,
  ADD COLUMN IF NOT EXISTS suspension_reason text;

CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(is_suspended, created_at);

-- 2. EXTEND public.user_reports FOR RESOLUTION WORKFLOW
ALTER TABLE public.user_reports 
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed')),
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz,
  ADD COLUMN IF NOT EXISTS resolved_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS resolution_notes text,
  ADD COLUMN IF NOT EXISTS action_taken text;

CREATE INDEX IF NOT EXISTS idx_user_reports_reported_status ON public.user_reports(reported_id, status);
CREATE INDEX IF NOT EXISTS idx_user_reports_status_created ON public.user_reports(status, created_at DESC);

-- 3. ADMINISTRATIVE MODERATION ACTIONS TABLE
CREATE TABLE IF NOT EXISTS admin.moderation_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    admin_id uuid NOT NULL REFERENCES auth.users(id),
    action_type text NOT NULL CHECK (action_type IN ('suspend', 'restrict', 'reactivate', 'lift_restriction', 'warn', 'profile_edit')),
    reason text NOT NULL,
    duration_days integer,
    expires_at timestamptz,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mod_actions_user_id ON admin.moderation_actions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mod_actions_admin_id ON admin.moderation_actions(admin_id, created_at DESC);

-- 4. ADMINISTRATIVE INTERNAL USER NOTES TABLE
CREATE TABLE IF NOT EXISTS admin.user_admin_notes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    admin_id uuid NOT NULL REFERENCES auth.users(id),
    note text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_notes_user_id ON admin.user_admin_notes(user_id, created_at DESC);

-- Enable RLS on moderation tables
ALTER TABLE admin.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.user_admin_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view moderation actions" ON admin.moderation_actions;
CREATE POLICY "Admins can view moderation actions"
    ON admin.moderation_actions FOR SELECT
    TO authenticated
    USING (admin.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert moderation actions" ON admin.moderation_actions;
CREATE POLICY "Admins can insert moderation actions"
    ON admin.moderation_actions FOR INSERT
    TO authenticated
    WITH CHECK (admin.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view admin notes" ON admin.user_admin_notes;
CREATE POLICY "Admins can view admin notes"
    ON admin.user_admin_notes FOR SELECT
    TO authenticated
    USING (admin.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert admin notes" ON admin.user_admin_notes;
CREATE POLICY "Admins can insert admin notes"
    ON admin.user_admin_notes FOR INSERT
    TO authenticated
    WITH CHECK (admin.is_admin(auth.uid()));

-- 5. SEED NEW GRANULAR PERMISSIONS & LINK TO ROLES
INSERT INTO admin.permissions (key, module, action, description)
VALUES
    ('users.reactivate', 'users', 'reactivate', 'Restore or reactivate suspended user accounts'),
    ('users.notes_manage', 'users', 'notes_manage', 'Create, view and manage internal administrator notes on user accounts'),
    ('trust_safety.reports_resolve', 'trust_safety', 'reports_resolve', 'Resolve or dismiss user moderation reports')
ON CONFLICT (key) DO UPDATE SET 
    description = EXCLUDED.description,
    module = EXCLUDED.module,
    action = EXCLUDED.action;

-- Link new permissions to super_admin and moderator
INSERT INTO admin.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin.roles r
CROSS JOIN admin.permissions p
WHERE r.key IN ('super_admin', 'moderator')
  AND p.key IN ('users.reactivate', 'users.notes_manage', 'trust_safety.reports_resolve')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 6. RPC: LIST USERS WITH ADVANCED SEARCH, FILTERING & PAGINATION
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
        (p_status = 'suspended' AND (p.is_suspended = true OR (u.banned_until IS NOT NULL AND u.banned_until > now()))) OR
        (p_status = 'restricted' AND (p.is_suspended = false AND (u.banned_until IS NULL OR u.banned_until <= now()) AND EXISTS (
            SELECT 1 FROM public.user_restrictions ur 
            WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
        ))) OR
        (p_status = 'active' AND (p.is_suspended = false AND (u.banned_until IS NULL OR u.banned_until <= now()) AND NOT EXISTS (
            SELECT 1 FROM public.user_restrictions ur 
            WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
        )))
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
                WHEN p.is_suspended = true OR (u.banned_until IS NOT NULL AND u.banned_until > now()) THEN 'suspended'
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
            (p_status = 'suspended' AND (p.is_suspended = true OR (u.banned_until IS NOT NULL AND u.banned_until > now()))) OR
            (p_status = 'restricted' AND (p.is_suspended = false AND (u.banned_until IS NULL OR u.banned_until <= now()) AND EXISTS (
                SELECT 1 FROM public.user_restrictions ur 
                WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
            ))) OR
            (p_status = 'active' AND (p.is_suspended = false AND (u.banned_until IS NULL OR u.banned_until <= now()) AND NOT EXISTS (
                SELECT 1 FROM public.user_restrictions ur 
                WHERE ur.user_id = u.id AND ur.is_active = true AND ur.expires_at > now()
            )))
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

-- 7. RPC: GET USER 360 COMPREHENSIVE DOSSIER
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
            WHEN p.is_suspended = true OR (u.banned_until IS NOT NULL AND u.banned_until > now()) THEN 'suspended'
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

-- 8. RPC: SUSPEND USER
CREATE OR REPLACE FUNCTION public.foray_admin_suspend_user(
    p_user_id uuid,
    p_reason text,
    p_duration_days integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_expires_at timestamptz;
    v_before jsonb;
    v_after jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'users.suspend') THEN
        RAISE EXCEPTION 'Access denied: lacks users.suspend permission' USING ERRCODE = '42501';
    END IF;

    IF p_duration_days IS NOT NULL AND p_duration_days > 0 THEN
        v_expires_at := now() + (p_duration_days || ' days')::interval;
    ELSE
        v_expires_at := now() + interval '100 years'; -- Indefinite
    END IF;

    -- Snapshot before state
    SELECT jsonb_build_object(
        'is_suspended', p.is_suspended,
        'suspended_until', p.suspended_until,
        'banned_until', u.banned_until
    ) INTO v_before
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE u.id = p_user_id;

    -- Apply suspension to profiles
    UPDATE public.profiles
    SET 
        is_suspended = true,
        suspended_until = v_expires_at,
        suspension_reason = p_reason,
        updated_at = now()
    WHERE id = p_user_id;

    -- Apply ban to auth.users (enforces session revocation at auth engine)
    UPDATE auth.users
    SET banned_until = v_expires_at
    WHERE id = p_user_id;

    -- Insert record into admin.moderation_actions
    INSERT INTO admin.moderation_actions (
        user_id, admin_id, action_type, reason, duration_days, expires_at
    ) VALUES (
        p_user_id, v_caller, 'suspend', p_reason, p_duration_days, v_expires_at
    );

    -- Snapshot after state
    v_after := jsonb_build_object(
        'is_suspended', true,
        'suspended_until', v_expires_at,
        'suspension_reason', p_reason,
        'banned_until', v_expires_at
    );

    -- Audit log
    PERFORM admin.log_audit_action(
        'user.suspend',
        'users',
        'profile',
        p_user_id::text,
        v_before,
        v_after,
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'user_id', p_user_id,
        'status', 'suspended',
        'expires_at', v_expires_at
    );
END;
$$;

-- 9. RPC: REACTIVATE USER
CREATE OR REPLACE FUNCTION public.foray_admin_reactivate_user(
    p_user_id uuid,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_before jsonb;
    v_after jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'users.suspend') OR admin.has_permission(v_caller, 'users.reactivate')) THEN
        RAISE EXCEPTION 'Access denied: lacks permission to reactivate accounts' USING ERRCODE = '42501';
    END IF;

    -- Snapshot before state
    SELECT jsonb_build_object(
        'is_suspended', p.is_suspended,
        'suspended_until', p.suspended_until,
        'banned_until', u.banned_until
    ) INTO v_before
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE u.id = p_user_id;

    -- Lift suspension from profiles
    UPDATE public.profiles
    SET 
        is_suspended = false,
        suspended_until = NULL,
        suspension_reason = NULL,
        updated_at = now()
    WHERE id = p_user_id;

    -- Clear auth.users banned_until
    UPDATE auth.users
    SET banned_until = NULL
    WHERE id = p_user_id;

    -- Deactivate any active user restrictions
    UPDATE public.user_restrictions
    SET 
        is_active = false,
        revoked_at = now(),
        revocation_reason = 'Reactivated by administrator: ' || p_reason
    WHERE user_id = p_user_id AND is_active = true;

    -- Insert into admin.moderation_actions
    INSERT INTO admin.moderation_actions (
        user_id, admin_id, action_type, reason
    ) VALUES (
        p_user_id, v_caller, 'reactivate', p_reason
    );

    -- Snapshot after state
    v_after := jsonb_build_object(
        'is_suspended', false,
        'suspended_until', null,
        'banned_until', null
    );

    -- Audit log
    PERFORM admin.log_audit_action(
        'user.reactivate',
        'users',
        'profile',
        p_user_id::text,
        v_before,
        v_after,
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'user_id', p_user_id,
        'status', 'active'
    );
END;
$$;

-- 10. RPC: RESTRICT USER (FEATURE-LEVEL)
CREATE OR REPLACE FUNCTION public.foray_admin_restrict_user(
    p_user_id uuid,
    p_restriction_type text,
    p_reason text,
    p_duration_days integer DEFAULT 7
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_expires_at timestamptz;
    v_restriction_id uuid;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'users.restrict') THEN
        RAISE EXCEPTION 'Access denied: lacks users.restrict permission' USING ERRCODE = '42501';
    END IF;

    v_expires_at := now() + (COALESCE(p_duration_days, 7) || ' days')::interval;

    INSERT INTO public.user_restrictions (
        user_id, restriction_type, reason, started_at, expires_at, is_active
    ) VALUES (
        p_user_id, p_restriction_type, p_reason, now(), v_expires_at, true
    ) RETURNING id INTO v_restriction_id;

    INSERT INTO admin.moderation_actions (
        user_id, admin_id, action_type, reason, duration_days, expires_at, metadata
    ) VALUES (
        p_user_id, v_caller, 'restrict', p_reason, p_duration_days, v_expires_at,
        jsonb_build_object('restriction_id', v_restriction_id, 'restriction_type', p_restriction_type)
    );

    PERFORM admin.log_audit_action(
        'user.restrict',
        'users',
        'user_restrictions',
        v_restriction_id::text,
        '{}'::jsonb,
        jsonb_build_object('user_id', p_user_id, 'restriction_type', p_restriction_type, 'expires_at', v_expires_at),
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'restriction_id', v_restriction_id,
        'user_id', p_user_id,
        'expires_at', v_expires_at
    );
END;
$$;

-- 11. RPC: LIFT USER RESTRICTION
CREATE OR REPLACE FUNCTION public.foray_admin_lift_restriction(
    p_restriction_id uuid,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_user_id uuid;
    v_type text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT admin.has_permission(v_caller, 'users.restrict') THEN
        RAISE EXCEPTION 'Access denied: lacks users.restrict permission' USING ERRCODE = '42501';
    END IF;

    UPDATE public.user_restrictions
    SET 
        is_active = false,
        revoked_at = now(),
        revocation_reason = p_reason
    WHERE id = p_restriction_id
    RETURNING user_id, restriction_type INTO v_user_id, v_type;

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Restriction record not found: %', p_restriction_id USING ERRCODE = 'P0002';
    END IF;

    INSERT INTO admin.moderation_actions (
        user_id, admin_id, action_type, reason, metadata
    ) VALUES (
        v_user_id, v_caller, 'lift_restriction', p_reason,
        jsonb_build_object('restriction_id', p_restriction_id, 'restriction_type', v_type)
    );

    PERFORM admin.log_audit_action(
        'user.lift_restriction',
        'users',
        'user_restrictions',
        p_restriction_id::text,
        jsonb_build_object('is_active', true),
        jsonb_build_object('is_active', false, 'revocation_reason', p_reason),
        p_reason
    );

    RETURN jsonb_build_object(
        'success', true,
        'restriction_id', p_restriction_id,
        'user_id', v_user_id
    );
END;
$$;

-- 12. RPC: ADD ADMINISTRATIVE INTERNAL NOTE
CREATE OR REPLACE FUNCTION public.foray_admin_add_user_note(
    p_user_id uuid,
    p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_note_id uuid;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'users.notes_manage') OR admin.has_permission(v_caller, 'users.read')) THEN
        RAISE EXCEPTION 'Access denied: lacks permission to create admin notes' USING ERRCODE = '42501';
    END IF;

    INSERT INTO admin.user_admin_notes (
        user_id, admin_id, note
    ) VALUES (
        p_user_id, v_caller, p_note
    ) RETURNING id INTO v_note_id;

    PERFORM admin.log_audit_action(
        'user.note_add',
        'users',
        'user_admin_notes',
        v_note_id::text,
        '{}'::jsonb,
        jsonb_build_object('user_id', p_user_id),
        'Added administrative internal note'
    );

    RETURN jsonb_build_object(
        'success', true,
        'note_id', v_note_id,
        'user_id', p_user_id
    );
END;
$$;

-- 13. RPC: RESOLVE USER MODERATION REPORT
CREATE OR REPLACE FUNCTION public.foray_admin_resolve_report(
    p_report_id uuid,
    p_new_status text,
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
    v_reported_id uuid;
    v_old_status text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'trust_safety.cases_manage') OR admin.has_permission(v_caller, 'trust_safety.reports_resolve')) THEN
        RAISE EXCEPTION 'Access denied: lacks permission to resolve reports' USING ERRCODE = '42501';
    END IF;

    SELECT status, reported_id INTO v_old_status, v_reported_id
    FROM public.user_reports
    WHERE id = p_report_id;

    IF v_reported_id IS NULL THEN
        RAISE EXCEPTION 'Report record not found: %', p_report_id USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.user_reports
    SET 
        status = p_new_status,
        resolved_at = now(),
        resolved_by = v_caller,
        resolution_notes = p_resolution_notes,
        action_taken = p_action_taken
    WHERE id = p_report_id;

    PERFORM admin.log_audit_action(
        'report.resolve',
        'trust_safety',
        'user_reports',
        p_report_id::text,
        jsonb_build_object('status', v_old_status),
        jsonb_build_object('status', p_new_status, 'resolution_notes', p_resolution_notes, 'action_taken', p_action_taken),
        'Report resolved by administrator'
    );

    RETURN jsonb_build_object(
        'success', true,
        'report_id', p_report_id,
        'status', p_new_status
    );
END;
$$;

-- ==============================================================================
-- FORAY CONTROL — PHASE 4: DOMAIN 4 (GROWTH & EXPERIENCE)
-- Remote Configuration Management, Dynamic App Experience, Visual App Builder,
-- Versioning, Audience Targeting, Rollback, and Mobile Client Delivery.
-- ==============================================================================

-- 1. APP CONFIGURATIONS REPOSITORY TABLE
CREATE TABLE IF NOT EXISTS admin.app_configurations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scope text NOT NULL DEFAULT 'home_screen',
    version integer NOT NULL,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived', 'superseded')),
    environment text NOT NULL DEFAULT 'dev' CHECK (environment IN ('dev', 'staging', 'production')),
    title text NOT NULL,
    description text,
    config_data jsonb NOT NULL,
    created_by uuid REFERENCES auth.users(id),
    published_by uuid REFERENCES auth.users(id),
    published_at timestamptz,
    rollback_from_version integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_app_config_scope_env_version UNIQUE (scope, environment, version)
);

CREATE INDEX IF NOT EXISTS idx_app_configs_active 
    ON admin.app_configurations(scope, environment, status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_configs_version 
    ON admin.app_configurations(scope, environment, version DESC);

-- 2. SEED NEW GRANULAR PERMISSIONS & ASSIGN TO ROLES
INSERT INTO admin.permissions (key, module, action, description)
VALUES
    ('growth.draft', 'growth', 'draft', 'Create, edit, duplicate and preview dynamic app configuration drafts'),
    ('growth.publish', 'growth', 'publish', 'Publish versioned app configurations to staging or production mobile clients'),
    ('growth.rollback', 'growth', 'rollback', 'Roll back active mobile app configuration to a previous published version')
ON CONFLICT (key) DO UPDATE SET 
    description = EXCLUDED.description,
    module = EXCLUDED.module,
    action = EXCLUDED.action;

INSERT INTO admin.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM admin.roles r
CROSS JOIN admin.permissions p
WHERE r.key IN ('super_admin', 'operations_manager')
  AND p.key IN ('growth.draft', 'growth.publish', 'growth.rollback')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 3. CANONICAL DEFAULT HOME EXPERIENCE JSON
-- Serves as the authoritative fallback layout for the mobile client.
CREATE OR REPLACE FUNCTION admin.get_default_home_config_data()
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
SELECT jsonb_build_object(
    'sections', jsonb_build_array(
        jsonb_build_object(
            'id', 'sec_header',
            'type', 'header',
            'title', 'Brand Header & Profile',
            'subtitle', 'Logo, current city selector, notification badge, and avatar',
            'enabled', true,
            'order', 1,
            'is_system', true,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_search_bar',
            'type', 'search_bar',
            'title', 'Global Search & Filter',
            'subtitle', 'Full-width search trigger and discover filters modal',
            'enabled', true,
            'order', 2,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_quick_access',
            'type', 'quick_access',
            'title', 'Quick Access Controls',
            'subtitle', 'Track activity, log workout, view progress, and plan with friends',
            'enabled', true,
            'order', 3,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_spotlight_carousel',
            'type', 'spotlight_carousel',
            'title', 'In the Spotlight',
            'subtitle', 'Cover-flow curated activities and trending meetups',
            'enabled', true,
            'order', 4,
            'is_system', false,
            'config', jsonb_build_object('max_items', 10, 'card_style', 'cover_flow'),
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_your_plans',
            'type', 'your_plans',
            'title', 'Your Plans',
            'subtitle', 'Upcoming confirmed activities, turf bookings, and friend plans',
            'enabled', true,
            'order', 5,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_made_for_you',
            'type', 'made_for_you',
            'title', 'Made for You',
            'subtitle', 'Unified personalized hobby recommendations and category grid',
            'enabled', true,
            'order', 6,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_map_preview',
            'type', 'map_preview',
            'title', 'Nearby Map Preview',
            'subtitle', 'Interactive map preview card with local activities count',
            'enabled', true,
            'order', 7,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_people_cards',
            'type', 'people_cards',
            'title', 'People You Might Click With',
            'subtitle', 'Hobby-matched user suggestions with one-tap connect',
            'enabled', true,
            'order', 8,
            'is_system', false,
            'config', jsonb_build_object('max_cards', 8),
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_joined_communities',
            'type', 'joined_communities',
            'title', 'Communities',
            'subtitle', 'Joined and suggested hobby circles and clubs',
            'enabled', true,
            'order', 9,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_social_feed',
            'type', 'social_feed',
            'title', 'From Your Circle Feed',
            'subtitle', 'Vertical social feed with user posts, comments and GPS embeds',
            'enabled', true,
            'order', 10,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        ),
        jsonb_build_object(
            'id', 'sec_closing_banner',
            'type', 'closing_banner',
            'title', 'Closing Footer Banner',
            'subtitle', 'Brand signoff banner at bottom of feed',
            'enabled', true,
            'order', 11,
            'is_system', false,
            'config', '{}'::jsonb,
            'targeting', jsonb_build_object('audience', 'all', 'min_app_version', '1.0.0')
        )
    ),
    'banners', jsonb_build_array(),
    'theme_overrides', jsonb_build_object('seasonal_mode', 'default')
);
$$;

-- 4. SEED INITIAL PUBLISHED CONFIGURATIONS (DEV, STAGING, PROD)
INSERT INTO admin.app_configurations (
    scope, version, status, environment, title, description, config_data, published_at
)
VALUES
    ('home_screen', 1, 'published', 'dev', 'Default Canonical Home Layout', 'Baseline standard experience for dev environment', admin.get_default_home_config_data(), now()),
    ('home_screen', 1, 'published', 'staging', 'Default Canonical Home Layout', 'Baseline standard experience for staging environment', admin.get_default_home_config_data(), now()),
    ('home_screen', 1, 'published', 'production', 'Default Canonical Home Layout', 'Baseline standard experience for production environment', admin.get_default_home_config_data(), now())
ON CONFLICT (scope, environment, version) DO NOTHING;

-- 5. MOBILE CLIENT RETRIEVAL RPC (PUBLIC & SECURE)
-- Called directly by the Expo/React Native mobile client.
CREATE OR REPLACE FUNCTION public.foray_get_active_app_config(
    p_scope text DEFAULT 'home_screen',
    p_environment text DEFAULT 'dev',
    p_app_version text DEFAULT '1.0.0',
    p_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_config record;
    v_sections jsonb;
    v_user_verified boolean := false;
    v_user_created_at timestamptz := NULL;
    v_is_new_user boolean := false;
    v_filtered_sections jsonb := '[]'::jsonb;
    v_sec jsonb;
    v_target text;
BEGIN
    -- If user_id provided, inspect verification & age for audience filtering
    IF p_user_id IS NOT NULL THEN
        SELECT is_verified, created_at 
        INTO v_user_verified, v_user_created_at
        FROM public.profiles 
        WHERE id = p_user_id;

        IF v_user_created_at IS NOT NULL AND v_user_created_at > (now() - interval '7 days') THEN
            v_is_new_user := true;
        END IF;
    END IF;

    -- Retrieve current published record
    SELECT 
        id, scope, version, environment, title, config_data, published_at
    INTO v_config
    FROM admin.app_configurations
    WHERE scope = p_scope 
      AND environment = p_environment 
      AND status = 'published'
    ORDER BY published_at DESC NULLS LAST, version DESC
    LIMIT 1;

    -- Safe fallback to canonical layout if no published config found
    IF v_config.id IS NULL THEN
        RETURN jsonb_build_object(
            'version', 0,
            'scope', p_scope,
            'environment', p_environment,
            'is_fallback', true,
            'published_at', now(),
            'sections', admin.get_default_home_config_data()->'sections',
            'banners', '[]'::jsonb,
            'theme_overrides', '{}'::jsonb
        );
    END IF;

    -- Audience filtering for sections
    v_sections := COALESCE(v_config.config_data->'sections', '[]'::jsonb);
    FOR v_sec IN SELECT * FROM jsonb_array_elements(v_sections)
    LOOP
        -- Check if section is enabled
        IF (v_sec->>'enabled')::boolean = true THEN
            v_target := COALESCE(v_sec->'targeting'->>'audience', 'all');

            -- Target audience evaluation
            IF v_target = 'all' 
               OR (v_target = 'verified' AND v_user_verified = true)
               OR (v_target = 'new_users' AND v_is_new_user = true)
               OR (v_target = 'unverified' AND v_user_verified = false)
            THEN
                v_filtered_sections := v_filtered_sections || jsonb_build_array(v_sec);
            END IF;
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'config_id', v_config.id,
        'version', v_config.version,
        'scope', v_config.scope,
        'environment', v_config.environment,
        'title', v_config.title,
        'published_at', v_config.published_at,
        'is_fallback', false,
        'sections', v_filtered_sections,
        'banners', COALESCE(v_config.config_data->'banners', '[]'::jsonb),
        'theme_overrides', COALESCE(v_config.config_data->'theme_overrides', '{}'::jsonb)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.foray_get_active_app_config(text, text, text, uuid) TO anon, authenticated;

-- 6. ADMIN RPC: LIST APP CONFIGURATIONS & VERSION HISTORY
CREATE OR REPLACE FUNCTION public.foray_admin_list_app_configs(
    p_scope text DEFAULT 'home_screen',
    p_environment text DEFAULT 'dev',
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
    v_total integer;
    v_rows jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'growth.read') OR admin.has_permission(v_caller, 'growth.manage_config')) THEN
        RAISE EXCEPTION 'Access denied: lacks growth.read' USING ERRCODE = '42501';
    END IF;

    SELECT count(*)
    INTO v_total
    FROM admin.app_configurations
    WHERE (p_scope = 'all' OR scope = p_scope)
      AND (p_environment = 'all' OR environment = p_environment);

    SELECT COALESCE(jsonb_agg(c_row), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT 
            c.id,
            c.scope,
            c.version,
            c.status,
            c.environment,
            c.title,
            c.description,
            jsonb_array_length(COALESCE(c.config_data->'sections', '[]'::jsonb)) AS sections_count,
            c.created_at,
            c.published_at,
            c.rollback_from_version,
            creator.email AS creator_email,
            publisher.email AS publisher_email
        FROM admin.app_configurations c
        LEFT JOIN auth.users creator ON creator.id = c.created_by
        LEFT JOIN auth.users publisher ON publisher.id = c.published_by
        WHERE (p_scope = 'all' OR c.scope = p_scope)
          AND (p_environment = 'all' OR c.environment = p_environment)
        ORDER BY c.version DESC, c.created_at DESC
        LIMIT p_limit OFFSET p_offset
    ) c_row;

    RETURN jsonb_build_object(
        'total_count', v_total,
        'limit', p_limit,
        'offset', p_offset,
        'configs', v_rows
    );
END;
$$;

-- 7. ADMIN RPC: GET SINGLE APP CONFIGURATION DETAILS
CREATE OR REPLACE FUNCTION public.foray_admin_get_app_config(p_config_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_config record;
    v_history jsonb;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'growth.read') OR admin.has_permission(v_caller, 'growth.manage_config')) THEN
        RAISE EXCEPTION 'Access denied: lacks growth.read' USING ERRCODE = '42501';
    END IF;

    SELECT 
        c.*,
        creator.email AS creator_email,
        publisher.email AS publisher_email
    INTO v_config
    FROM admin.app_configurations c
    LEFT JOIN auth.users creator ON creator.id = c.created_by
    LEFT JOIN auth.users publisher ON publisher.id = c.published_by
    WHERE c.id = p_config_id;

    IF v_config.id IS NULL THEN
        RAISE EXCEPTION 'App configuration not found: %', p_config_id USING ERRCODE = 'P0002';
    END IF;

    -- Audit history for this config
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
    WHERE al.module = 'growth' AND al.target_id = p_config_id::text;

    RETURN jsonb_build_object(
        'config', to_jsonb(v_config),
        'audit_history', v_history
    );
END;
$$;

-- 8. ADMIN RPC: SAVE CONFIGURATION DRAFT
CREATE OR REPLACE FUNCTION public.foray_admin_save_app_config_draft(
    p_id uuid DEFAULT NULL,
    p_scope text DEFAULT 'home_screen',
    p_environment text DEFAULT 'dev',
    p_title text DEFAULT 'New Draft',
    p_description text DEFAULT NULL,
    p_config_data jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_config_id uuid;
    v_next_version integer;
    v_data jsonb;
    v_existing_status text;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'growth.draft') OR admin.has_permission(v_caller, 'growth.manage_config')) THEN
        RAISE EXCEPTION 'Access denied: user lacks growth.draft permission' USING ERRCODE = '42501';
    END IF;

    v_data := COALESCE(p_config_data, admin.get_default_home_config_data());

    IF p_id IS NULL THEN
        -- Compute next version integer
        SELECT COALESCE(max(version), 0) + 1
        INTO v_next_version
        FROM admin.app_configurations
        WHERE scope = p_scope AND environment = p_environment;

        INSERT INTO admin.app_configurations (
            scope, version, status, environment, title, description, config_data, created_by
        )
        VALUES (
            p_scope, v_next_version, 'draft', p_environment, p_title, p_description, v_data, v_caller
        )
        RETURNING id INTO v_config_id;
    ELSE
        -- Verify status: Published records are immutable; only drafts can be directly updated
        SELECT status INTO v_existing_status FROM admin.app_configurations WHERE id = p_id;
        IF v_existing_status IS NULL THEN
            RAISE EXCEPTION 'App configuration not found: %', p_id USING ERRCODE = 'P0002';
        END IF;

        IF v_existing_status = 'published' THEN
            -- Create a new draft cloned from this published record
            SELECT COALESCE(max(version), 0) + 1
            INTO v_next_version
            FROM admin.app_configurations
            WHERE scope = p_scope AND environment = p_environment;

            INSERT INTO admin.app_configurations (
                scope, version, status, environment, title, description, config_data, created_by
            )
            VALUES (
                p_scope, v_next_version, 'draft', p_environment, p_title, p_description, v_data, v_caller
            )
            RETURNING id INTO v_config_id;
        ELSE
            v_config_id := p_id;
            UPDATE admin.app_configurations
            SET 
                title = COALESCE(NULLIF(p_title, ''), title),
                description = COALESCE(p_description, description),
                config_data = v_data,
                updated_at = now()
            WHERE id = p_id
            RETURNING version INTO v_next_version;
        END IF;
    END IF;

    -- Audit log
    PERFORM admin.log_audit_action(
        p_action => 'CONFIG_DRAFT_SAVE',
        p_module => 'growth',
        p_target_type => 'app_configuration',
        p_target_id => v_config_id::text,
        p_before => '{}'::jsonb,
        p_after => jsonb_build_object(
            'id', v_config_id,
            'scope', p_scope,
            'version', v_next_version,
            'environment', p_environment,
            'title', p_title
        ),
        p_reason => 'Admin saved application experience draft'
    );

    RETURN jsonb_build_object(
        'success', true,
        'config_id', v_config_id,
        'version', v_next_version,
        'status', 'draft'
    );
END;
$$;

-- 9. ADMIN RPC: PUBLISH APP CONFIGURATION TO LIVE ENVIRONMENT
CREATE OR REPLACE FUNCTION public.foray_admin_publish_app_config(
    p_config_id uuid,
    p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_target record;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'growth.publish') OR admin.has_permission(v_caller, 'growth.manage_config')) THEN
        RAISE EXCEPTION 'Access denied: user lacks growth.publish permission' USING ERRCODE = '42501';
    END IF;

    SELECT id, scope, environment, version, title, status, config_data
    INTO v_target
    FROM admin.app_configurations
    WHERE id = p_config_id;

    IF v_target.id IS NULL THEN
        RAISE EXCEPTION 'Configuration not found: %', p_config_id USING ERRCODE = 'P0002';
    END IF;

    -- 1. Supersede any currently published configurations for this scope & environment
    UPDATE admin.app_configurations
    SET status = 'superseded', updated_at = now()
    WHERE scope = v_target.scope 
      AND environment = v_target.environment 
      AND status = 'published'
      AND id != v_target.id;

    -- 2. Activate target configuration as published
    UPDATE admin.app_configurations
    SET 
        status = 'published',
        published_by = v_caller,
        published_at = now(),
        updated_at = now()
    WHERE id = v_target.id;

    -- 3. Log immutable audit action
    PERFORM admin.log_audit_action(
        p_action => 'CONFIG_PUBLISH',
        p_module => 'growth',
        p_target_type => 'app_configuration',
        p_target_id => v_target.id::text,
        p_before => jsonb_build_object('status', v_target.status),
        p_after => jsonb_build_object(
            'status', 'published',
            'version', v_target.version,
            'scope', v_target.scope,
            'environment', v_target.environment,
            'published_at', now()
        ),
        p_reason => COALESCE(p_reason, 'Admin published application experience to mobile clients')
    );

    RETURN jsonb_build_object(
        'success', true,
        'config_id', v_target.id,
        'scope', v_target.scope,
        'version', v_target.version,
        'environment', v_target.environment,
        'status', 'published'
    );
END;
$$;

-- 10. ADMIN RPC: ROLLBACK CONFIGURATION TO PREVIOUS VERSION
CREATE OR REPLACE FUNCTION public.foray_admin_rollback_app_config(
    p_scope text,
    p_target_version integer,
    p_environment text DEFAULT 'dev',
    p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, admin, auth, pg_temp
AS $$
DECLARE
    v_caller uuid;
    v_target_source record;
    v_next_version integer;
    v_new_config_id uuid;
BEGIN
    v_caller := auth.uid();
    IF NOT admin.is_admin(v_caller) THEN
        RAISE EXCEPTION 'Access denied: caller is not an administrator' USING ERRCODE = '42501';
    END IF;

    IF NOT (admin.has_permission(v_caller, 'growth.rollback') OR admin.has_permission(v_caller, 'growth.manage_config')) THEN
        RAISE EXCEPTION 'Access denied: user lacks growth.rollback permission' USING ERRCODE = '42501';
    END IF;

    -- Fetch target historical version to restore
    SELECT id, scope, environment, title, description, config_data
    INTO v_target_source
    FROM admin.app_configurations
    WHERE scope = p_scope 
      AND environment = p_environment 
      AND version = p_target_version;

    IF v_target_source.id IS NULL THEN
        RAISE EXCEPTION 'Target historical version % not found for % (%)', p_target_version, p_scope, p_environment 
            USING ERRCODE = 'P0002';
    END IF;

    -- Determine new incremented version number
    SELECT COALESCE(max(version), 0) + 1
    INTO v_next_version
    FROM admin.app_configurations
    WHERE scope = p_scope AND environment = p_environment;

    -- 1. Supersede previous published configuration
    UPDATE admin.app_configurations
    SET status = 'superseded', updated_at = now()
    WHERE scope = p_scope 
      AND environment = p_environment 
      AND status = 'published';

    -- 2. Create new published version containing restored historical config_data
    INSERT INTO admin.app_configurations (
        scope, version, status, environment,
        title, description, config_data,
        created_by, published_by, published_at, rollback_from_version
    )
    VALUES (
        p_scope, v_next_version, 'published', p_environment,
        'Rollback to v' || p_target_version || ': ' || v_target_source.title,
        COALESCE(p_reason, 'Emergency or operational rollback to version ' || p_target_version),
        v_target_source.config_data,
        v_caller, v_caller, now(), p_target_version
    )
    RETURNING id INTO v_new_config_id;

    -- 3. Log immutable audit action
    PERFORM admin.log_audit_action(
        p_action => 'CONFIG_ROLLBACK',
        p_module => 'growth',
        p_target_type => 'app_configuration',
        p_target_id => v_new_config_id::text,
        p_before => jsonb_build_object('rolled_back_from_version', p_target_version),
        p_after => jsonb_build_object(
            'new_active_version', v_next_version,
            'scope', p_scope,
            'environment', p_environment,
            'status', 'published'
        ),
        p_reason => COALESCE(p_reason, 'Rollback to v' || p_target_version)
    );

    RETURN jsonb_build_object(
        'success', true,
        'config_id', v_new_config_id,
        'new_version', v_next_version,
        'rolled_back_from_version', p_target_version,
        'status', 'published'
    );
END;
$$;


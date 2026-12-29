-- FORAY Control Phase 1: Secure RPC Layer for Admin Schema
-- Exposes controlled, permission-checked RPCs in public schema for Next.js @supabase/ssr clients.

-- 1. List All System Roles with Permission Counts
CREATE OR REPLACE FUNCTION public.foray_admin_list_roles()
RETURNS JSONB AS $$
BEGIN
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Administrator privileges required.';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'key', r.key,
          'name', r.name,
          'description', r.description,
          'is_system', r.is_system,
          'created_at', r.created_at,
          'perm_count', (SELECT count(*) FROM admin.role_permissions rp WHERE rp.role_id = r.id)
        )
      )
      FROM admin.roles r
    ),
    '[]'::jsonb
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. List All Granular Permissions
CREATE OR REPLACE FUNCTION public.foray_admin_list_permissions()
RETURNS JSONB AS $$
BEGIN
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Administrator privileges required.';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'key', p.key,
          'module', p.module,
          'action', p.action,
          'description', p.description,
          'created_at', p.created_at
        ) ORDER BY p.module, p.key
      )
      FROM admin.permissions p
    ),
    '[]'::jsonb
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 3. List Active Administrator Role Assignments
CREATE OR REPLACE FUNCTION public.foray_admin_list_assignments()
RETURNS JSONB AS $$
BEGIN
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Administrator privileges required.';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', ra.id,
          'user_id', ra.user_id,
          'email', u.email,
          'role_key', r.key,
          'role_name', r.name,
          'assigned_at', ra.assigned_at
        ) ORDER BY ra.assigned_at DESC
      )
      FROM admin.role_assignments ra
      JOIN admin.roles r ON r.id = ra.role_id
      LEFT JOIN auth.users u ON u.id = ra.user_id
    ),
    '[]'::jsonb
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 4. List Immutable Audit Logs with Pagination
CREATE OR REPLACE FUNCTION public.foray_admin_list_audit_logs(
  p_limit INT DEFAULT 50,
  p_offset INT DEFAULT 0
)
RETURNS JSONB AS $$
BEGIN
  IF NOT admin.has_permission(auth.uid(), 'admin.audit_read') THEN
    RAISE EXCEPTION 'Access denied. Requires admin.audit_read permission.';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', al.id,
          'admin_id', al.admin_id,
          'admin_email', u.email,
          'action', al.action,
          'module', al.module,
          'target_type', al.target_type,
          'target_id', al.target_id,
          'before_state', al.before_state,
          'after_state', al.after_state,
          'reason', al.reason,
          'environment', al.environment,
          'status', al.status,
          'request_id', al.request_id,
          'created_at', al.created_at
        ) ORDER BY al.created_at DESC
      )
      FROM (
        SELECT * FROM admin.audit_logs
        ORDER BY created_at DESC
        LIMIT p_limit OFFSET p_offset
      ) al
      LEFT JOIN auth.users u ON u.id = al.admin_id
    ),
    '[]'::jsonb
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 5. Executive Overview Aggregates
CREATE OR REPLACE FUNCTION public.foray_admin_get_overview_stats()
RETURNS JSONB AS $$
BEGIN
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Administrator privileges required.';
  END IF;

  RETURN jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'total_activities', (SELECT count(*) FROM public.activities),
    'total_communities', (SELECT count(*) FROM public.communities),
    'total_audit_logs', (SELECT count(*) FROM admin.audit_logs)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


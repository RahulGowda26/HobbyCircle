-- FORAY Control Phase 1: Platform Foundation & RBAC Schema
-- Creates the `admin` schema, roles, permissions, role_assignments, immutable audit_logs,
-- security helper functions, RLS policies, and provisions the initial Super Admin.

-- 1. SCHEMA INITIALIZATION
CREATE SCHEMA IF NOT EXISTS admin;

GRANT USAGE ON SCHEMA admin TO postgres, authenticated, service_role;

-- 2. TABLES DEFINITIONS

-- Roles Table
CREATE TABLE IF NOT EXISTS admin.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Permissions Table
CREATE TABLE IF NOT EXISTS admin.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Role Permissions Join Table
CREATE TABLE IF NOT EXISTS admin.role_permissions (
  role_id UUID NOT NULL REFERENCES admin.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES admin.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- Role Assignments Table (User to Role mapping)
CREATE TABLE IF NOT EXISTS admin.role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES admin.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role_id)
);

-- Immutable Audit Logs Table
CREATE TABLE IF NOT EXISTS admin.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  before_state JSONB,
  after_state JSONB,
  request_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  environment TEXT NOT NULL DEFAULT 'development',
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'success',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. INDEXES FOR PERFORMANCE & AUDIT QUERIES
CREATE INDEX IF NOT EXISTS idx_admin_role_assignments_user ON admin.role_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_role_assignments_role ON admin.role_assignments(role_id);
CREATE INDEX IF NOT EXISTS idx_admin_permissions_module ON admin.permissions(module);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin ON admin.audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_module ON admin.audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target ON admin.audit_logs(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_request ON admin.audit_logs(request_id);

-- 4. IMMUTABILITY ENFORCEMENT ON AUDIT LOGS
CREATE OR REPLACE FUNCTION admin.enforce_audit_log_immutability()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'admin.audit_logs is append-only and strictly immutable. UPDATE and DELETE operations are forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_log_immutable ON admin.audit_logs;
CREATE TRIGGER trg_audit_log_immutable
BEFORE UPDATE OR DELETE ON admin.audit_logs
FOR EACH ROW
EXECUTE FUNCTION admin.enforce_audit_log_immutability();

-- 5. SECURITY DEFINER HELPER FUNCTIONS

-- Check if user is an admin
CREATE OR REPLACE FUNCTION admin.is_admin(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM admin.role_assignments WHERE user_id = p_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Check if user has specific permission
CREATE OR REPLACE FUNCTION admin.has_permission(p_user_id UUID, p_permission_key TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_is_super_admin BOOLEAN;
  v_has_perm BOOLEAN;
BEGIN
  IF p_user_id IS NULL OR p_permission_key IS NULL THEN
    RETURN FALSE;
  END IF;

  -- 1. Super Admin possesses universal permission
  SELECT EXISTS (
    SELECT 1 
    FROM admin.role_assignments ra
    JOIN admin.roles r ON r.id = ra.role_id
    WHERE ra.user_id = p_user_id AND r.key = 'super_admin'
  ) INTO v_is_super_admin;

  IF v_is_super_admin THEN
    RETURN TRUE;
  END IF;

  -- 2. Role-specific check
  SELECT EXISTS (
    SELECT 1
    FROM admin.role_assignments ra
    JOIN admin.role_permissions rp ON rp.role_id = ra.role_id
    JOIN admin.permissions p ON p.id = rp.permission_id
    WHERE ra.user_id = p_user_id AND p.key = p_permission_key
  ) INTO v_has_perm;

  RETURN COALESCE(v_has_perm, FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Fetch complete roles & permissions snapshot for a user
CREATE OR REPLACE FUNCTION admin.get_user_roles_and_permissions(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_roles JSONB;
  v_permissions JSONB;
  v_is_super BOOLEAN;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'user_id', NULL,
      'is_super_admin', FALSE,
      'roles', '[]'::jsonb,
      'permissions', '[]'::jsonb
    );
  END IF;

  SELECT jsonb_agg(r.key) INTO v_roles
  FROM admin.role_assignments ra
  JOIN admin.roles r ON r.id = ra.role_id
  WHERE ra.user_id = p_user_id;

  SELECT EXISTS (
    SELECT 1 
    FROM admin.role_assignments ra
    JOIN admin.roles r ON r.id = ra.role_id
    WHERE ra.user_id = p_user_id AND r.key = 'super_admin'
  ) INTO v_is_super;

  IF v_is_super THEN
    SELECT jsonb_agg(p.key) INTO v_permissions
    FROM admin.permissions p;
  ELSE
    SELECT jsonb_agg(DISTINCT p.key) INTO v_permissions
    FROM admin.role_assignments ra
    JOIN admin.role_permissions rp ON rp.role_id = ra.role_id
    JOIN admin.permissions p ON p.id = rp.permission_id
    WHERE ra.user_id = p_user_id;
  END IF;

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'is_super_admin', COALESCE(v_is_super, FALSE),
    'roles', COALESCE(v_roles, '[]'::jsonb),
    'permissions', COALESCE(v_permissions, '[]'::jsonb)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Log audit record function
CREATE OR REPLACE FUNCTION admin.log_audit_action(
  p_action TEXT,
  p_module TEXT,
  p_target_type TEXT,
  p_target_id TEXT,
  p_before JSONB DEFAULT NULL,
  p_after JSONB DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_environment TEXT DEFAULT 'development',
  p_status TEXT DEFAULT 'success'
) RETURNS UUID AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_audit_id UUID;
BEGIN
  INSERT INTO admin.audit_logs (
    admin_id, action, module, target_type, target_id, before_state, after_state,
    reason, request_id, ip_address, user_agent, environment, status
  ) VALUES (
    v_admin_id, p_action, p_module, p_target_type, p_target_id, p_before, p_after,
    p_reason, p_request_id, p_ip_address, p_user_agent, p_environment, p_status
  ) RETURNING id INTO v_audit_id;

  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. PUBLIC CONVENIENCE RPCs FOR APPS / @supabase/ssr
CREATE OR REPLACE FUNCTION public.foray_get_admin_context()
RETURNS JSONB AS $$
BEGIN
  RETURN admin.get_user_roles_and_permissions(auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.foray_check_admin_permission(p_permission_key TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN admin.has_permission(auth.uid(), p_permission_key);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.foray_log_admin_audit(
  p_action TEXT,
  p_module TEXT,
  p_target_type TEXT,
  p_target_id TEXT,
  p_before JSONB DEFAULT NULL,
  p_after JSONB DEFAULT NULL,
  p_reason TEXT DEFAULT NULL,
  p_request_id TEXT DEFAULT NULL,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_environment TEXT DEFAULT 'development',
  p_status TEXT DEFAULT 'success'
) RETURNS UUID AS $$
BEGIN
  IF NOT admin.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied. Caller is not an authorized administrator.';
  END IF;

  RETURN admin.log_audit_action(
    p_action, p_module, p_target_type, p_target_id, p_before, p_after,
    p_reason, p_request_id, p_ip_address, p_user_agent, p_environment, p_status
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE admin.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin.audit_logs ENABLE ROW LEVEL SECURITY;

-- Grants
GRANT SELECT ON ALL TABLES IN SCHEMA admin TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA admin TO service_role;

-- admin.roles policies
CREATE POLICY "Admins can view roles" ON admin.roles
  FOR SELECT TO authenticated
  USING (admin.is_admin(auth.uid()));

CREATE POLICY "Super Admins can manage roles" ON admin.roles
  FOR ALL TO authenticated
  USING (admin.has_permission(auth.uid(), 'admin.roles_manage'))
  WITH CHECK (admin.has_permission(auth.uid(), 'admin.roles_manage'));

-- admin.permissions policies
CREATE POLICY "Admins can view permissions" ON admin.permissions
  FOR SELECT TO authenticated
  USING (admin.is_admin(auth.uid()));

-- admin.role_permissions policies
CREATE POLICY "Admins can view role permissions" ON admin.role_permissions
  FOR SELECT TO authenticated
  USING (admin.is_admin(auth.uid()));

CREATE POLICY "Super Admins can manage role permissions" ON admin.role_permissions
  FOR ALL TO authenticated
  USING (admin.has_permission(auth.uid(), 'admin.roles_manage'))
  WITH CHECK (admin.has_permission(auth.uid(), 'admin.roles_manage'));

-- admin.role_assignments policies
CREATE POLICY "Admins can view role assignments" ON admin.role_assignments
  FOR SELECT TO authenticated
  USING (admin.is_admin(auth.uid()));

CREATE POLICY "Super Admins can assign roles" ON admin.role_assignments
  FOR INSERT TO authenticated
  WITH CHECK (admin.has_permission(auth.uid(), 'admin.roles_manage'));

CREATE POLICY "Super Admins can revoke role assignments" ON admin.role_assignments
  FOR DELETE TO authenticated
  USING (admin.has_permission(auth.uid(), 'admin.roles_manage'));

-- admin.audit_logs policies
CREATE POLICY "Authorized admins can view audit logs" ON admin.audit_logs
  FOR SELECT TO authenticated
  USING (admin.has_permission(auth.uid(), 'admin.audit_read'));

CREATE POLICY "Admins can insert audit logs" ON admin.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (admin.is_admin(auth.uid()));

-- Notice: No UPDATE or DELETE policies on admin.audit_logs!

-- 8. SEED SYSTEM ROLES
INSERT INTO admin.roles (key, name, description, is_system)
VALUES
  ('super_admin', 'Super Administrator', 'Full platform-wide administrative access and authorization configuration', true),
  ('moderator', 'Trust & Safety Moderator', 'Moderates content, reviews reports, issues warnings and applies restrictions', true),
  ('finance_operator', 'Finance Operator', 'Manages ledgers, transactions, refund approvals and payout reconciliations', true),
  ('support_agent', 'Customer Support Agent', 'Handles member tickets, general queries and issue escalation', true),
  ('operations_manager', 'Operations Manager', 'Manages live activities, bookings, venues and organizer verifications', true),
  ('analyst', 'Business & Telemetry Analyst', 'Read-only access to operational analytics, telemetry and executive aggregates', true)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_system = EXCLUDED.is_system;

-- 9. SEED GRANULAR PERMISSIONS FOR 14 DOMAINS
INSERT INTO admin.permissions (key, module, action, description)
VALUES
  -- 1. Executive Overview
  ('overview.read', 'overview', 'read', 'View executive business overview, core KPIs and operational alerts'),
  
  -- 2. User Management
  ('users.read', 'users', 'read', 'Search user directory and inspect User 360 profile views'),
  ('users.update', 'users', 'update', 'Modify permitted user profile attributes'),
  ('users.suspend', 'users', 'suspend', 'Suspend or restore user accounts with policy justification'),
  ('users.restrict', 'users', 'restrict', 'Apply feature-level restrictions to users'),
  ('users.delete_request', 'users', 'delete_request', 'Initiate GDPR/privacy account deletion request'),

  -- 3. Content Management
  ('content.read', 'content', 'read', 'View content moderation queues, posts and stories'),
  ('content.moderate', 'content', 'moderate', 'Review reported content, accept or reject submissions'),
  ('content.publish', 'content', 'publish', 'Publish or pin content items'),
  ('content.delete', 'content', 'delete', 'Remove abusive user-generated posts and media'),

  -- 4. Growth & Experience
  ('growth.read', 'growth', 'read', 'View growth configuration, spotlights, banners and collections'),
  ('growth.manage_spotlight', 'growth', 'manage_spotlight', 'Draft, schedule and rotate Daily Spotlight cards'),
  ('growth.manage_banners', 'growth', 'manage_banners', 'Configure home screen banners, popups and announcements'),
  ('growth.manage_config', 'growth', 'manage_config', 'Manage remote configuration and feature flags'),

  -- 5. Marketing & Campaigns
  ('marketing.read', 'marketing', 'read', 'View marketing campaigns, audience segments and delivery metrics'),
  ('marketing.campaign_create', 'marketing', 'campaign_create', 'Create and test notification or email campaigns'),
  ('marketing.campaign_send', 'marketing', 'campaign_send', 'Schedule and dispatch marketing campaigns'),

  -- 6. Advertising & Monetization
  ('advertising.read', 'advertising', 'read', 'View ad campaigns, performance metrics and advertiser submissions'),
  ('advertising.campaign_review', 'advertising', 'campaign_review', 'Review advertiser creatives and targeting criteria'),
  ('advertising.campaign_approve', 'advertising', 'campaign_approve', 'Approve and activate sponsored campaigns and app-open ads'),

  -- 7. Activity Operations
  ('activities.read', 'activities', 'read', 'View activity directory, live activity monitor and participant lists'),
  ('activities.manage', 'activities', 'manage', 'Edit activity parameters, reschedule or reassign hosts'),
  ('activities.cancel', 'activities', 'cancel', 'Cancel activities for safety or policy violations'),

  -- 8. Venue & Booking Operations
  ('venues_bookings.read', 'venues_bookings', 'read', 'View venues, court inventory, booking calendar and status'),
  ('venues_bookings.manage', 'venues_bookings', 'manage', 'Onboard venues, update court hours and verify partners'),
  ('venues_bookings.refund', 'venues_bookings', 'refund', 'Process booking cancellations and initiate refund requests'),

  -- 9. Finance
  ('finance.read', 'finance', 'read', 'View revenue overview, transaction ledgers and invoices'),
  ('finance.refund_approve', 'finance', 'refund_approve', 'Authorize financial refunds above operator thresholds'),
  ('finance.export', 'finance', 'export', 'Export financial ledgers and accounting reports'),

  -- 10. Trust & Safety
  ('trust_safety.read', 'trust_safety', 'read', 'View user and content incident reports, trust signals and history'),
  ('trust_safety.cases_manage', 'trust_safety', 'cases_manage', 'Assign, investigate and resolve safety cases'),
  ('trust_safety.restrict', 'trust_safety', 'restrict', 'Enforce safety restrictions, account freezes and bans'),

  -- 11. Customer Support
  ('support.read', 'support', 'read', 'View support ticket inbox, history and SLA analytics'),
  ('support.tickets_manage', 'support', 'tickets_manage', 'Assign, prioritize and escalate customer support tickets'),
  ('support.respond', 'support', 'respond', 'Reply to users with official support responses and templates'),

  -- 12. FORAY Pulse (Telemetry & Reliability)
  ('pulse.read', 'pulse', 'read', 'View system health, pipeline metrics, incidents and data quality'),
  ('pulse.incidents_manage', 'pulse', 'incidents_manage', 'Acknowledge, assign and investigate telemetry incidents'),
  ('pulse.incidents_resolve', 'pulse', 'incidents_resolve', 'Mark incidents resolved with evidence and recovery notes'),

  -- 13. Intelligence & Automation
  ('intelligence.read', 'intelligence', 'read', 'View AI insights, anomaly explanations and automation runs'),
  ('intelligence.automations_manage', 'intelligence', 'automations_manage', 'Configure automated workflows and command query plans'),

  -- 14. Administration
  ('admin.read', 'admin', 'read', 'View administrator accounts, role assignments and system settings'),
  ('admin.roles_manage', 'admin', 'roles_manage', 'Configure administrator roles, permissions and assignments'),
  ('admin.audit_read', 'admin', 'audit_read', 'Inspect immutable administrative audit trails'),
  ('admin.settings_manage', 'admin', 'settings_manage', 'Modify system settings and deployment environment policies')
ON CONFLICT (key) DO UPDATE SET
  module = EXCLUDED.module,
  action = EXCLUDED.action,
  description = EXCLUDED.description;

-- 10. MAP PERMISSIONS TO ROLES
-- Helper block to map permissions by role
DO $$
DECLARE
  v_role_id UUID;
  v_perm_id UUID;
BEGIN
  -- Moderator
  SELECT id INTO v_role_id FROM admin.roles WHERE key = 'moderator';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO admin.role_permissions (role_id, permission_id)
    SELECT v_role_id, id FROM admin.permissions
    WHERE module IN ('content', 'trust_safety')
       OR key IN ('users.read', 'users.suspend', 'users.restrict', 'support.read', 'overview.read')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Finance Operator
  SELECT id INTO v_role_id FROM admin.roles WHERE key = 'finance_operator';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO admin.role_permissions (role_id, permission_id)
    SELECT v_role_id, id FROM admin.permissions
    WHERE module = 'finance'
       OR key IN ('venues_bookings.read', 'venues_bookings.refund', 'overview.read', 'advertising.read')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Support Agent
  SELECT id INTO v_role_id FROM admin.roles WHERE key = 'support_agent';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO admin.role_permissions (role_id, permission_id)
    SELECT v_role_id, id FROM admin.permissions
    WHERE module = 'support'
       OR key IN ('users.read', 'activities.read', 'venues_bookings.read', 'overview.read')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Operations Manager
  SELECT id INTO v_role_id FROM admin.roles WHERE key = 'operations_manager';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO admin.role_permissions (role_id, permission_id)
    SELECT v_role_id, id FROM admin.permissions
    WHERE module IN ('activities', 'venues_bookings')
       OR key IN ('users.read', 'content.read', 'overview.read', 'growth.read')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Analyst
  SELECT id INTO v_role_id FROM admin.roles WHERE key = 'analyst';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO admin.role_permissions (role_id, permission_id)
    SELECT v_role_id, id FROM admin.permissions
    WHERE action = 'read'
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- 11. BOOTSTRAP INITIAL SUPER ADMIN (rahulgowda609@gmail.com)
DO $$
DECLARE
  v_admin_user_id UUID;
  v_super_admin_role_id UUID;
BEGIN
  -- Resolve user UUID by verified email
  SELECT id INTO v_admin_user_id 
  FROM auth.users 
  WHERE email = 'rahulgowda609@gmail.com' 
  LIMIT 1;

  IF v_admin_user_id IS NULL THEN
    RAISE EXCEPTION 'Target administrator account rahulgowda609@gmail.com was not found in auth.users. Bootstrap provisioning halted.';
  END IF;

  SELECT id INTO v_super_admin_role_id 
  FROM admin.roles 
  WHERE key = 'super_admin' 
  LIMIT 1;

  IF v_super_admin_role_id IS NULL THEN
    RAISE EXCEPTION 'Role super_admin does not exist in admin.roles.';
  END IF;

  -- Idempotently assign super_admin
  INSERT INTO admin.role_assignments (user_id, role_id, assigned_by)
  VALUES (v_admin_user_id, v_super_admin_role_id, v_admin_user_id)
  ON CONFLICT (user_id, role_id) DO NOTHING;

  -- Record initial assignment in audit trail
  INSERT INTO admin.audit_logs (
    admin_id, action, module, target_type, target_id, before_state, after_state, reason, environment, status
  ) VALUES (
    v_admin_user_id,
    'role.assigned',
    'admin',
    'admin.role_assignments',
    v_admin_user_id::text,
    NULL,
    jsonb_build_object(
      'role', 'super_admin',
      'email', 'rahulgowda609@gmail.com',
      'user_id', v_admin_user_id
    ),
    'Initial super_admin bootstrap provisioning during Phase 1 Platform Foundation',
    'development',
    'success'
  );
END $$;


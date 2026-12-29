import { createClient } from '../supabase/server';
import { redirect } from 'next/navigation';

export interface AdminContext {
  userId: string;
  email: string | null;
  isSuperAdmin: boolean;
  roles: string[];
  permissions: string[];
}

/**
 * Fetch authoritative administrator context for current session.
 * Executes on the server using verified session cookies.
 * Never trusts client-side metadata or claims.
 */
export async function getAdminContext(): Promise<AdminContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // Call the SECURITY DEFINER RPC to retrieve authenticated admin context
  const { data, error } = await supabase.rpc('foray_get_admin_context');

  if (error || !data) {
    console.warn('[RBAC] Error retrieving admin context:', error?.message);
    return null;
  }

  const isSuperAdmin = Boolean(data.is_super_admin);
  const roles: string[] = Array.isArray(data.roles) ? data.roles : [];
  const permissions: string[] = Array.isArray(data.permissions) ? data.permissions : [];

  // If user has no assigned admin roles and is not super admin, they are not an administrator
  if (!isSuperAdmin && roles.length === 0) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email || null,
    isSuperAdmin,
    roles,
    permissions,
  };
}

/**
 * Requires valid administrator session for a Server Component or Server Action.
 * Redirects unauthenticated users to /login, and non-admin authenticated users to /unauthorized.
 */
export async function requireAdminContext(): Promise<AdminContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const context = await getAdminContext();
  if (!context) {
    redirect('/unauthorized');
  }

  return context;
}

/**
 * Pure authorization check against resolved permissions.
 */
export function hasPermission(context: AdminContext, permissionKey: string): boolean {
  if (context.isSuperAdmin) {
    return true;
  }
  return context.permissions.includes(permissionKey);
}


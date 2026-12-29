import { redirect } from 'next/navigation';
import { requireAdminContext, hasPermission, type AdminContext } from './rbac';

export class UnauthorizedError extends Error {
  code = 'UNAUTHORIZED';
  constructor(message = 'You do not have permission to perform this action.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Server Component authorization guard.
 * Redirects authenticated admins who lack the required permission to /unauthorized.
 */
export async function requireAdminPermission(permissionKey: string): Promise<AdminContext> {
  const context = await requireAdminContext();
  if (!hasPermission(context, permissionKey)) {
    redirect('/unauthorized');
  }
  return context;
}

/**
 * Server-side authorization guard.
 * Asserts that the authenticated administrator possesses the requested permission.
 * Throws UnauthorizedError if authorization fails.
 */
export async function assertAdminPermission(
  permissionKey: string,
  customFailureMessage?: string
): Promise<AdminContext> {
  const context = await requireAdminContext();

  if (!hasPermission(context, permissionKey)) {
    throw new UnauthorizedError(
      customFailureMessage ||
        `Access denied. Requires permission: '${permissionKey}'. Current roles: [${context.roles.join(
          ', '
        )}]`
    );
  }

  return context;
}


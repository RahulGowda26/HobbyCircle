import { createClient } from '../supabase/server';
import { headers } from 'next/headers';

export interface AuditLogPayload {
  action: string;
  module: string;
  targetType: string;
  targetId?: string | null;
  beforeState?: Record<string, any> | null;
  afterState?: Record<string, any> | null;
  reason?: string | null;
  status?: 'success' | 'failure' | 'rejected';
  requestId?: string | null;
}

// Redact known sensitive fields recursively to prevent secret leakage
const REDACTED_KEYS = new Set([
  'password',
  'password_hash',
  'token',
  'access_token',
  'refresh_token',
  'secret',
  'service_role_key',
  'api_key',
  'auth_token',
  'otp',
  'authorization',
  'cookie',
]);

function sanitizePayload(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map(sanitizePayload);
  }

  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else if (typeof value === 'object') {
      clean[key] = sanitizePayload(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Server-side audit logging helper.
 * Enforces server-side administrator capture, sanitization and persistence.
 */
export async function logAuditEvent(payload: AuditLogPayload): Promise<string | null> {
  try {
    const supabase = await createClient();

    let clientIp: string | null = null;
    let userAgent: string | null = null;

    try {
      const headerList = await headers();
      clientIp =
        headerList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        headerList.get('x-real-ip') ||
        null;
      userAgent = headerList.get('user-agent') || null;
    } catch {
      // Headers may not be available in non-request server contexts
    }

    const environment = process.env.NEXT_PUBLIC_ENVIRONMENT || 'development';
    const correlationId =
      payload.requestId ||
      `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const { data, error } = await supabase.rpc('foray_log_admin_audit', {
      p_action: payload.action,
      p_module: payload.module,
      p_target_type: payload.targetType,
      p_target_id: payload.targetId || null,
      p_before: payload.beforeState ? sanitizePayload(payload.beforeState) : null,
      p_after: payload.afterState ? sanitizePayload(payload.afterState) : null,
      p_reason: payload.reason || null,
      p_request_id: correlationId,
      p_ip_address: clientIp,
      p_user_agent: userAgent,
      p_environment: environment,
      p_status: payload.status || 'success',
    });

    if (error) {
      console.warn('[AuditLogger] Failed to record audit log:', error.message);
      return null;
    }

    return data as string;
  } catch (err: any) {
    console.warn('[AuditLogger] Exception during audit logging:', err?.message);
    return null;
  }
}


/**
 * User-safe error mapper & error sanitization helpers.
 * Ensures internal Postgres, PostgREST, Storage, or Edge Function stack traces,
 * table/column names, and constraint identifiers are never shown to end users.
 */

const INTERNAL_PATTERNS = [
  'violates row-level security',
  'duplicate key value violates',
  'violates foreign key constraint',
  'violates check constraint',
  'null value in column',
  'relation "',
  'column "',
  'function public.',
  'function admin.',
  'pgrst',
  'jwt',
  'sqlstate',
  'postgres',
  'supabase',
];

export function toUserSafeError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (!error) return fallback;

  const rawMsg =
    typeof error === 'string'
      ? error
      : typeof (error as any)?.message === 'string'
      ? (error as any).message
      : '';

  const lower = rawMsg.toLowerCase().trim();
  if (!lower) return fallback;

  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('abort')) {
    return 'Network error. Please check your connection and try again.';
  }
  if (lower.includes('timeout') || lower.includes('timed out')) {
    return 'The request took too long. Please try again.';
  }
  if (lower.includes('not authenticated') || lower.includes('session has expired') || lower.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.';
  }
  if (lower.includes('permission') || lower.includes('not authorized') || lower.includes('row-level security')) {
    return 'You do not have permission to perform this action.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }

  for (const pattern of INTERNAL_PATTERNS) {
    if (lower.includes(pattern)) {
      return fallback;
    }
  }

  // Strip overly technical or multi-line stack-like errors
  if (rawMsg.length > 140 || rawMsg.includes('\n') || rawMsg.includes(' at ')) {
    return fallback;
  }

  return rawMsg;
}

/**
 * Neutralizes CSV / spreadsheet formula injection (CWE-1236) on user-supplied strings.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

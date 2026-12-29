/**
 * Scrubbed application logger.
 * Prevents leaking stack traces, tokens, emails, or internal payloads in release builds.
 */

const REDACT_KEYS = /authorization|apikey|token|password|secret|cookie|signature|latitude|longitude|email|phone/i;

function scrubArg(arg: unknown): unknown {
  if (typeof arg === 'string') {
    if (arg.length > 300) return `${arg.slice(0, 297)}...`;
    return arg;
  }
  if (arg instanceof Error) {
    return { name: arg.name, message: arg.message };
  }
  if (arg && typeof arg === 'object' && !Array.isArray(arg)) {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(arg)) {
      clean[key] = REDACT_KEYS.test(key) ? '[REDACTED]' : value;
    }
    return clean;
  }
  return arg;
}

export const safeLogger = {
  debug(tag: string, ...args: unknown[]): void {
    if (__DEV__) {
      console.log(tag, ...args.map(scrubArg));
    }
  },
  warn(tag: string, ...args: unknown[]): void {
    if (__DEV__) {
      console.warn(tag, ...args.map(scrubArg));
    }
  },
  error(tag: string, ...args: unknown[]): void {
    if (__DEV__) {
      console.error(tag, ...args.map(scrubArg));
    }
  },
};

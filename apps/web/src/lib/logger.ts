type LogLevel = 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = /password|pass|secret|token|cookie|authorization|uri|mongodb/i;

function sanitizeString(input: string): string {
  return input.replace(/mongodb(\+srv)?:\/\/[^\s"']+/gi, 'mongodb://$REDACTED$');
}

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.test(key)) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'string') {
      out[key] = sanitizeString(val);
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      out[key] = sanitizeMeta(val as Record<string, unknown>);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function logEvent(
  level: LogLevel,
  event: string,
  message: string,
  meta?: Record<string, unknown>,
) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    message: sanitizeString(message),
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };

  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function logApiError(
  event: string,
  err: unknown,
  meta?: Record<string, unknown>,
) {
  const rawMessage = err instanceof Error ? err.message : String(err);
  logEvent('error', event, rawMessage, {
    ...(meta || {}),
    errorName: err instanceof Error ? err.name : 'UnknownError',
  });
}

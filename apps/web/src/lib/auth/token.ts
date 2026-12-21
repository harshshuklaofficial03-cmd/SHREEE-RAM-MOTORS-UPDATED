import crypto from 'crypto';
import { getSessionSecret, type SessionPayload } from './edge-token';

export type { SessionPayload } from './edge-token';

/**
 * Sign session payload into a tamper-proof base64url HMAC-SHA256 token.
 */
export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  expiresInSeconds = 7 * 24 * 60 * 60, // 7 days default
): string {
  const secret = getSessionSecret();
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const fullPayload: SessionPayload = { ...payload, exp };

  const dataBase64 = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(dataBase64).digest('base64url');

  return `${dataBase64}.${signature}`;
}

/**
 * Verify HMAC token synchronously in Node.js routes and return decoded SessionPayload.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [dataBase64, signature] = parts;
    if (!dataBase64 || !signature) return null;

    const secret = getSessionSecret();
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(dataBase64)
      .digest('base64url');

    const sigA = Buffer.from(signature);
    const sigB = Buffer.from(expectedSignature);
    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(dataBase64, 'base64url').toString('utf-8'),
    ) as SessionPayload;

    if (
      !payload.userId ||
      !payload.role ||
      (payload.role !== 'OWNER' && payload.role !== 'SUPERVISOR')
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

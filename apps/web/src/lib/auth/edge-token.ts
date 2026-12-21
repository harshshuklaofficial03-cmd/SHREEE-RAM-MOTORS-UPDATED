import type { UserRole } from './permissions';

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  fullName: string;
  permissions?: string[];
  exp: number; // UNIX timestamp (seconds)
}

export const SESSION_COOKIE_NAME = 'srm_session';

export function getSessionSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  const isPlaceholder =
    !secret ||
    secret.length < 32 ||
    /change-this|placeholder|your-secure-random|insecure_auth_secret|dev_insecure/i.test(secret);

  if (isPlaceholder) {
    throw new Error(
      'AUTH_SECRET environment variable must be set to a cryptographically random value of at least 32 characters.',
    );
  }
  return secret;
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlToUtf8(base64url: string): string {
  const bytes = base64UrlToUint8Array(base64url);
  return new TextDecoder().decode(bytes);
}

/**
 * Edge- and Node-compatible HMAC-SHA256 verification using Web Crypto.
 */
export async function verifySessionTokenEdge(token: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [dataBase64, signatureBase64] = parts;
    if (!dataBase64 || !signatureBase64) return null;

    const secret = getSessionSecret();
    const enc = new TextEncoder();
    const key = await globalThis.crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const sigBytes = base64UrlToUint8Array(signatureBase64);
    const sigBuffer = sigBytes.buffer.slice(
      sigBytes.byteOffset,
      sigBytes.byteOffset + sigBytes.byteLength,
    ) as ArrayBuffer;
    const dataBytes = enc.encode(dataBase64);
    const isValid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBuffer,
      dataBytes,
    );

    if (!isValid) return null;

    const payload = JSON.parse(base64UrlToUtf8(dataBase64)) as SessionPayload;
    if (!payload.userId || !payload.role || (payload.role !== 'OWNER' && payload.role !== 'SUPERVISOR')) {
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

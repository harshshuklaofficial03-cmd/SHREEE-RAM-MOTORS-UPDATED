import dns from 'dns';
import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { logApiError, logEvent } from '@/lib/logger';
import * as dbModels from '@/lib/db/models';

// Work around Windows Node/c-ares defaulting to loopback 127.0.0.1 for SRV lookups (mongodb+srv://)
// and prefer IPv4 to avoid Atlas TLS alert 80 on IPv6-first dual-stack networks.
function ensureDnsWorkaround(): void {
  try {
    if (typeof dns.setDefaultResultOrder === 'function') {
      dns.setDefaultResultOrder('ipv4first');
    }
    const currentServers = typeof dns.getServers === 'function' ? dns.getServers() : [];
    const needsFallback =
      currentServers.length === 0 ||
      currentServers.every((s) => s === '127.0.0.1' || s === '::1');
    if (needsFallback) {
      if (typeof dns.setServers === 'function') {
        dns.setServers(['1.1.1.1', '8.8.8.8']);
      }
      if (dns.promises && typeof dns.promises.setServers === 'function') {
        dns.promises.setServers(['1.1.1.1', '8.8.8.8']);
      }
    }
  } catch {
    // Ignore on runtimes without mutable DNS resolver (e.g. Cloudflare workerd)
  }
}

ensureDnsWorkaround();

export const DB_QUERY_TIMEOUT_MS = 8000;

/**
 * Global cache interface for Mongoose connection across Next.js hot reloads.
 */
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined;
}

let cached = global.mongooseCache;

if (!cached) {
  cached = global.mongooseCache = { conn: null, promise: null };
}

export type StorageMode = 'mongodb' | 'demo';

export class DatabaseUnavailableError extends Error {
  readonly code: 'DATABASE_NOT_CONFIGURED' | 'DATABASE_CONNECTION_FAILED';
  readonly statusCode: number;

  constructor(
    code: 'DATABASE_NOT_CONFIGURED' | 'DATABASE_CONNECTION_FAILED',
    message: string,
  ) {
    super(message);
    this.name = 'DatabaseUnavailableError';
    this.code = code;
    this.statusCode = 503;
  }
}

export function hasUriPlaceholder(uri: string): boolean {
  return /<(?:db_)?password>|<user(?:name)?>|%3C(?:db_)?password%3E/i.test(uri);
}

function normalizeMongoUri(raw?: string): string {
  return (raw || '').trim().replace(/^["']|["']$/g, '').trim();
}

/**
 * Check whether MONGODB_URI is populated with a valid non-placeholder MongoDB URI.
 */
export function isMongoConfigured(): boolean {
  const uri = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) return false;
  if (hasUriPlaceholder(uri)) return false;
  return /^mongodb(\+srv)?:\/\/.+/i.test(uri);
}

/**
 * Demo mode is NEVER permitted in production and is NEVER activated silently.
 * Outside production, it is enabled only when ALLOW_DEMO_MODE === 'true'.
 */
export function isDemoModeEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return process.env.ALLOW_DEMO_MODE === 'true';
}

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';
  return (
    name === 'MongoNetworkError' ||
    name === 'MongoServerSelectionError' ||
    /ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket|timed out|connection/i.test(msg)
  );
}

/**
 * Bounded retry helper strictly for idempotent read/connect operations.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: { maxAttempts?: number; baseDelayMs?: number } = {},
): Promise<T> {
  const maxAttempts = Math.min(3, Math.max(1, options.maxAttempts ?? 2));
  const baseDelayMs = options.baseDelayMs ?? 150;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !isTransientDbError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    }
  }

  throw lastError;
}

/**
 * Connect to MongoDB using Mongoose with global connection caching and request timeouts.
 */
export async function connectToDatabase(): Promise<typeof mongoose> {
  // Ensure all Mongoose schemas remain registered across cold route invocations for .populate()
  if (Object.keys(dbModels).length === 0) {
    throw new Error('Database models failed to register.');
  }
  ensureDnsWorkaround();

  const uri = normalizeMongoUri(process.env.MONGODB_URI);

  if (!uri || !/^mongodb(\+srv)?:\/\/.+/i.test(uri)) {
    throw new DatabaseUnavailableError(
      'DATABASE_NOT_CONFIGURED',
      'MONGODB_URI is not configured. Set a valid MongoDB Atlas or local URI in apps/web/.env.local.',
    );
  }

  if (hasUriPlaceholder(uri)) {
    throw new DatabaseUnavailableError(
      'DATABASE_NOT_CONFIGURED',
      'MONGODB_URI still contains a placeholder (<db_password>). Replace it with your actual MongoDB database user password.',
    );
  }

  if (cached!.conn && cached!.conn.connection.readyState === 1) {
    return cached!.conn;
  }

  const startedAt = Date.now();
  if (!cached!.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: DB_QUERY_TIMEOUT_MS,
      connectTimeoutMS: DB_QUERY_TIMEOUT_MS,
      socketTimeoutMS: 30000,
    };

    cached!.promise = mongoose.connect(uri, opts);
  }

  // Share only an in-flight attempt. A settled promise can outlive its socket pool.
  const attempt = cached!.promise;
  try {
    cached!.conn = await attempt;
    return cached!.conn;
  } catch (err: unknown) {
    cached!.conn = null;
    const msg = err instanceof Error ? err.message : 'Unable to connect to MongoDB';
    const category = /authentication failed|bad auth/i.test(msg)
      ? 'authentication'
      : /ENOTFOUND|EAI_AGAIN|querySrv|queryTxt/i.test(msg)
        ? 'dns'
        : /certificate|TLS|SSL/i.test(msg)
          ? 'tls'
          : 'connection';
    logEvent('error', 'db.connect', 'MongoDB connection failed', {
      category,
      errorName: err instanceof Error ? err.name : 'UnknownError',
      errorCode: (err as { code?: string })?.code || '',
      syscall: (err as { syscall?: string })?.syscall || '',
      dnsServers: typeof dns.getServers === 'function' ? dns.getServers() : [],
      promisesDnsServers:
        dns.promises && typeof dns.promises.getServers === 'function'
          ? dns.promises.getServers()
          : [],
      elapsedMs: Date.now() - startedAt,
    });
    throw new DatabaseUnavailableError(
      'DATABASE_CONNECTION_FAILED',
      `MongoDB connection failed (${category})`,
    );
  } finally {
    if (cached!.promise === attempt) cached!.promise = null;
  }
}

/**
 * Enforce persistent MongoDB in production and default configurations.
 * Falls back to demo mode ONLY in non-production when ALLOW_DEMO_MODE=true.
 */
export async function requireStorageMode(): Promise<StorageMode> {
  if (isMongoConfigured()) {
    await withRetry(() => connectToDatabase(), { maxAttempts: 2, baseDelayMs: 120 });
    return 'mongodb';
  }

  if (isDemoModeEnabled()) {
    return 'demo';
  }

  const rawUri = process.env.MONGODB_URI?.trim() || '';
  const msg = hasUriPlaceholder(rawUri)
    ? 'MONGODB_URI still contains a placeholder (<db_password>). Replace it with your actual MongoDB Atlas database user password in apps/web/.env.local.'
    : 'MongoDB database is not configured. Please add MONGODB_URI to apps/web/.env.local before using database features.';

  throw new DatabaseUnavailableError('DATABASE_NOT_CONFIGURED', msg);
}

/**
 * Convert route errors (including 503 database availability errors) into structured logs & safe API JSON.
 */
export function toApiErrorResponse(
  err: unknown,
  fallbackMessage: string,
  contextEvent = 'api.error',
) {
  logApiError(contextEvent, err);

  if (err instanceof DatabaseUnavailableError) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: err.code,
          message:
            process.env.NODE_ENV === 'production'
              ? 'Service is temporarily unavailable. Please try again shortly.'
              : err.message,
        },
      },
      { status: err.statusCode },
    );
  }

  const message =
    process.env.NODE_ENV === 'production'
      ? fallbackMessage
      : err instanceof Error
        ? err.message
        : fallbackMessage;

  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code: 'SERVER_ERROR',
        message,
      },
    },
    { status: 500 },
  );
}

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { verifySessionToken, SessionPayload } from './token';
import { SESSION_COOKIE_NAME } from './edge-token';
import {
  UserRole,
  Permission,
  hasPermission,
  getEffectivePermissions,
} from './permissions';
import { getLiveUserAuthState } from '@/lib/services/workshop-store';

export { SESSION_COOKIE_NAME } from './edge-token';
export type { SessionPayload } from './token';

/**
 * Retrieve verified session payload from the request's HttpOnly cookie.
 */
export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const session = verifySessionToken(token);
  if (!session) return null;

  try {
    if (process.env.SRM_DEPLOYMENT_TARGET === 'frontend') {
      // Frontend SSR must consult the live backend for account status and permissions.
      const backend = new URL('/api/auth/me', process.env.BACKEND_URL);
      const response = await fetch(backend, {
        headers: { Cookie: `${SESSION_COOKIE_NAME}=${token}` },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) return null;
      const { success, data } = await response.json();
      if (!success || data?.userId !== session.userId || !['OWNER', 'SUPERVISOR'].includes(data.role)) {
        return null;
      }
      return {
        ...session,
        role: data.role,
        permissions: getEffectivePermissions(data.role, data.permissions),
      };
    }

    const live = await getLiveUserAuthState(session.userId);
    if (!live.found || !live.isActive) {
      return null;
    }
    const effectiveRole = live.role ?? session.role;
    return {
      ...session,
      role: effectiveRole,
      permissions: getEffectivePermissions(effectiveRole, live.permissions),
    };
  } catch {
    // Fail closed if DB verification fails or database is unconfigured
    return null;
  }
}

/**
 * Server-side API guard to verify that the request has an active session with permitted roles and optional permission.
 * Client-provided roles are NEVER trusted.
 */
export async function requireAuth(
  allowedRoles?: UserRole[],
  requiredPermission?: Permission,
): Promise<{ session: SessionPayload } | { errorResponse: NextResponse }> {
  const session = await getServerSession();

  if (!session) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please sign in to the dashboard.',
          },
        },
        { status: 401 },
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'FORBIDDEN',
            message: `Access denied. Requires role: ${allowedRoles.join(', ')}`,
          },
        },
        { status: 403 },
      ),
    };
  }

  if (requiredPermission && !hasPermission(session.role, requiredPermission, session.permissions)) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'FORBIDDEN',
            message: `Access denied. Missing required permission: ${requiredPermission}`,
          },
        },
        { status: 403 },
      ),
    };
  }

  return { session };
}

/**
 * Server Component page guard for App Router pages under /dashboard.
 */
export async function requirePageAuth(options?: {
  allowedRoles?: UserRole[];
  requiredPermission?: Permission;
  loginPath?: string;
  deniedPath?: string;
}): Promise<SessionPayload> {
  const session = await getServerSession();
  const loginPath = options?.loginPath || '/dashboard/login';
  const deniedPath = options?.deniedPath || '/dashboard?denied=1';

  if (!session) {
    redirect(loginPath);
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(session.role)) {
    redirect(deniedPath);
  }

  if (
    options?.requiredPermission &&
    !hasPermission(session.role, options.requiredPermission, session.permissions)
  ) {
    redirect(deniedPath);
  }

  return session;
}

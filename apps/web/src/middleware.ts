import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionTokenEdge } from '@/lib/auth/edge-token';
import { canRoleAccessPath } from '@/lib/auth/permissions';

const LOGIN_PORTAL_PATHS = new Set([
  '/dashboard/login',
  '/admin/login',
  '/supervisor/login',
]);

const LOGIN_ALIAS_TARGETS: Record<string, string> = {
  '/login': '/dashboard/login',
  '/owner/login': '/admin/login',
  '/manager/login': '/supervisor/login',
};
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function getCanonicalHostname(rawUrl?: string): string {
  if (!rawUrl) return '';
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}

const TRUSTED_PRODUCTION_HOSTNAMES = new Set(
  [
    'shreerammotors-prayagraj.netlify.app',
    getCanonicalHostname(process.env.NEXT_PUBLIC_SITE_URL),
    getCanonicalHostname(process.env.NEXT_PUBLIC_APP_URL),
    getCanonicalHostname(process.env.URL),
    getCanonicalHostname(process.env.BACKEND_URL),
    process.env.VERCEL_URL?.toLowerCase(),
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.toLowerCase(),
  ].filter(Boolean),
);

function extractHostname(hostHeader: string | null): string {
  if (!hostHeader) return '';
  const first = hostHeader.split(',')[0]?.trim().toLowerCase() || '';
  if (first.startsWith('[')) {
    const end = first.indexOf(']');
    return end >= 0 ? first.slice(0, end + 1) : first;
  }
  return first.split(':')[0] || '';
}

function isExternalTunnelRequest(request: NextRequest): boolean {
  const host = extractHostname(request.headers.get('host'));
  const forwardedHost = extractHostname(request.headers.get('x-forwarded-host'));

  if (host.endsWith('.trycloudflare.com') || forwardedHost.endsWith('.trycloudflare.com')) {
    return true;
  }

  const effectiveHost = forwardedHost || host;
  const hasCloudflareHeaders = request.headers.has('cf-ray') ||
    request.headers.has('cf-connecting-ip') || request.headers.has('cf-visitor');
  if (hasCloudflareHeaders && LOCAL_HOSTNAMES.has(effectiveHost)) {
    return true;
  }
  if (effectiveHost && TRUSTED_PRODUCTION_HOSTNAMES.has(effectiveHost)) {
    // Reject if an untrusted host header is mismatched alongside a trusted one
    if (host && forwardedHost && !TRUSTED_PRODUCTION_HOSTNAMES.has(host) && !LOCAL_HOSTNAMES.has(host)) {
      return true;
    }
    return false;
  }

  if (
    hasCloudflareHeaders
  ) {
    return true;
  }

  if (forwardedHost && !LOCAL_HOSTNAMES.has(forwardedHost)) {
    return true;
  }
  if (host && !LOCAL_HOSTNAMES.has(host)) {
    return true;
  }
  return false;
}

function isBlockedOnPreviewTunnel(pathname: string, method: string): boolean {
  if (
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/supervisor' ||
    pathname.startsWith('/supervisor/') ||
    pathname === '/owner' ||
    pathname.startsWith('/owner/') ||
    pathname === '/manager' ||
    pathname.startsWith('/manager/')
  ) {
    return true;
  }

  if (pathname.startsWith('/api/')) {
    if (pathname === '/api/bookings' && method.toUpperCase() === 'POST') {
      return false;
    }
    if (['/api/track', '/api/estimate-approval', '/api/invoice-access'].includes(pathname) && method.toUpperCase() === 'POST') {
      return false;
    }
    return true;
  }

  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    isExternalTunnelRequest(request) &&
    isBlockedOnPreviewTunnel(pathname, request.method)
  ) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'PREVIEW_TUNNEL_RESTRICTED',
            message: 'Access to internal and diagnostic APIs is disabled on preview links.',
          },
        },
        {
          status: 403,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }

    return new NextResponse(
      'Access to internal workshop dashboards and staff login is restricted on preview links.',
      {
        status: 403,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      },
    );
  }

  const isAdminPortal =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/owner' ||
    pathname.startsWith('/owner/') ||
    pathname === '/dashboard/admin';
  const isSupervisorPortal =
    pathname === '/supervisor' ||
    pathname.startsWith('/supervisor/') ||
    pathname === '/manager' ||
    pathname.startsWith('/manager/') ||
    pathname === '/dashboard/supervisor';
  const isDashboardRoute = pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  const isProtectedPage = isDashboardRoute || isAdminPortal || isSupervisorPortal;
  const isDashboardApi = pathname.startsWith('/api/dashboard/');

  const aliasTarget = LOGIN_ALIAS_TARGETS[pathname];
  if (aliasTarget) {
    return NextResponse.redirect(new URL(aliasTarget, request.url));
  }

  if (!isProtectedPage && !isDashboardApi) {
    return NextResponse.next();
  }

  if (LOGIN_PORTAL_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionTokenEdge(token) : null;

  if (!session) {
    if (isDashboardApi) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required. Please sign in.',
          },
        },
        { status: 401 },
      );
    }

    const loginPath = isAdminPortal
      ? '/admin/login'
      : isSupervisorPortal
        ? '/supervisor/login'
        : '/dashboard/login';
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set('next', pathname);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  if (isProtectedPage && !canRoleAccessPath(session.role, pathname)) {
    const deniedTarget = isAdminPortal ? '/supervisor?denied=1' : '/dashboard?denied=1';
    return NextResponse.redirect(new URL(deniedTarget, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/admin',
    '/admin/:path*',
    '/supervisor',
    '/supervisor/:path*',
    '/owner',
    '/owner/:path*',
    '/manager',
    '/manager/:path*',
    '/login',
    '/login/:path*',
    '/api/:path*',
  ],
};

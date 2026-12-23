import { NextRequest, NextResponse } from 'next/server';
import { signSessionToken } from '@/lib/auth/token';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { authenticateStaffUser, recordAuditLog } from '@/lib/services/workshop-store';
import { getRoleDisplayLabel } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { apiValidationError, validateEmailAddress } from '@/lib/validation';

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0]?.trim() === 'https';
  }
  return request.nextUrl.protocol === 'https:';
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const limit = checkRateLimit({
    key: `auth:login:${clientIp}`,
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfterSeconds,
      'Too many sign-in attempts. Please wait a few minutes and try again.',
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON' },
      },
      { status: 400 },
    );
  }

  try {
    const emailRes = validateEmailAddress(body.email, { required: true });
    const password = typeof body.password === 'string' ? body.password : '';
    const portalRaw = typeof body.portal === 'string' ? body.portal.toUpperCase() : 'ALL';
    const portal =
      portalRaw === 'OWNER' || portalRaw === 'SUPERVISOR' ? portalRaw : 'ALL';

    const fieldErrors: Record<string, string> = {};
    if (!emailRes.valid && emailRes.error) fieldErrors.email = emailRes.error;
    if (!password.trim()) fieldErrors.password = 'Password is required.';
    if (Object.keys(fieldErrors).length > 0) {
      return apiValidationError(fieldErrors);
    }
    const email = emailRes.value;

    const result = await authenticateStaffUser(email, password);
    if (!result.user) {
      const status = result.errorCode === 'ACCOUNT_DISABLED' ? 403 : 401;
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: result.errorCode || 'INVALID_CREDENTIALS',
            message: result.errorMessage || 'Invalid email or password',
          },
        },
        { status },
      );
    }

    const { user } = result;
    if (portal === 'OWNER' && user.role !== 'OWNER') {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'ROLE_PORTAL_MISMATCH',
            message:
              'Supervisor accounts cannot sign in via the Admin Portal. Please use Supervisor Login (/supervisor/login).',
          },
        },
        { status: 403 },
      );
    }

    const redirectTo =
      portal === 'SUPERVISOR'
        ? '/supervisor'
        : user.role === 'OWNER'
          ? '/admin'
          : '/supervisor';

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      permissions: user.permissions,
    });

    await recordAuditLog({
      actor: {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      action: 'STAFF_LOGIN',
      resourceType: 'Session',
      summary: `${getRoleDisplayLabel(user.role)} signed in (${user.email}).`,
    });

    const response = NextResponse.json({
      success: true,
      data: {
        redirectTo,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          roleLabel: getRoleDisplayLabel(user.role),
          permissions: user.permissions,
        },
      },
      error: null,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isHttpsRequest(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Login failed');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { recordAuditLog } from '@/lib/services/workshop-store';

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0]?.trim() === 'https';
  }
  return request.nextUrl.protocol === 'https:';
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (session) {
    try {
      await recordAuditLog({
        actor: session,
        action: 'STAFF_LOGOUT',
        resourceType: 'Session',
        summary: `${session.fullName} signed out.`,
      });
    } catch {
      // Logout must always clear session cookie even if DB audit logging fails
    }
  }

  const response = NextResponse.json({
    success: true,
    data: { message: 'Logged out successfully' },
    error: null,
  });

  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return response;
}

import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth/session';
import { getRoleDisplayLabel } from '@/lib/auth/permissions';

export async function GET() {
  const session = await getServerSession();

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' },
      },
      { status: 401 },
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      userId: session.userId,
      email: session.email,
      role: session.role,
      roleLabel: getRoleDisplayLabel(session.role),
      fullName: session.fullName,
      permissions: session.permissions ?? [],
    },
    error: null,
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  AttendanceError,
  getAttendanceOverview,
  markAttendance,
} from '@/lib/services/attendance';

function handleError(error: unknown) {
  if (error instanceof AttendanceError) {
    return NextResponse.json(
      { success: false, data: null, error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  return toApiErrorResponse(error, 'Attendance request failed');
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const data = await getAttendanceOverview(
      searchParams.get('date') || undefined,
      searchParams.get('month') || undefined,
    );
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return handleError(new AttendanceError(400, 'INVALID_JSON', 'Invalid attendance payload'));
  }
  try {
    const data = await markAttendance(body, auth.session);
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

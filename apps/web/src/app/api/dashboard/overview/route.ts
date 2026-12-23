import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { getDashboardOverviewData } from '@/lib/services/workshop-data';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const sp = request.nextUrl.searchParams;
    const preset = sp.get('preset') || undefined;
    const from = sp.get('from') || undefined;
    const to = sp.get('to') || undefined;
    const data = await getDashboardOverviewData(auth.session, { preset, from, to });
    return NextResponse.json({ success: true, data, error: null });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load dashboard overview');
  }
}

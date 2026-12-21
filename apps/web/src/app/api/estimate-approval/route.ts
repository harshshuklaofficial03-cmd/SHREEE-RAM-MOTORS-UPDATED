import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { decideRepairEstimate, WorkshopOperationError } from '@/lib/services/workshop-data';

export async function POST(request: NextRequest) {
  const limit = checkRateLimit({ key: 'estimate-link:' + getClientIp(request), limit: 30, windowMs: 60000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds, 'Too many requests. Try again shortly.');
  const body = await request.json().catch(() => null);
  if (typeof body?.token !== 'string' ||
      (body.decision !== undefined && body.decision !== 'approved' && body.decision !== 'rejected')) {
    return NextResponse.json({ success: false, error: { message: 'Invalid approval request' } }, { status: 400 });
  }
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const data = await decideRepairEstimate({ token: body.token, decision: body.decision });
    return NextResponse.json({ success: true, data }, { headers });
  } catch (error) {
    if (error instanceof WorkshopOperationError) {
      return NextResponse.json({ success: false, error: { message: error.message } }, { status: error.status, headers });
    }
    return NextResponse.json({ success: false, error: { message: 'Could not load the repair estimate' } }, { status: 503, headers });
  }
}

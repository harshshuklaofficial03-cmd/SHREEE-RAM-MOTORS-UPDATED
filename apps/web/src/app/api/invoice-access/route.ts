import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { readSharedInvoice, WorkshopOperationError } from '@/lib/services/workshop-data';

export async function POST(request: NextRequest) {
  const limit = checkRateLimit({ key: 'invoice-link:' + getClientIp(request), limit: 30, windowMs: 60000 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds, 'Too many requests. Try again shortly.');
  const body = await request.json().catch(() => null);
  const headers = { 'Cache-Control': 'no-store' };
  if (typeof body?.token !== 'string') {
    return NextResponse.json({ error: { message: 'Open the complete invoice link' } }, { status: 400, headers });
  }
  try {
    return NextResponse.json({ data: await readSharedInvoice(body.token) }, { headers });
  } catch (error) {
    const status = error instanceof WorkshopOperationError ? error.status : 503;
    return NextResponse.json({ error: { message: 'This invoice link is unavailable or expired' } }, { status, headers });
  }
}

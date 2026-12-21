import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS, hasPermission } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { decideRepairEstimate, getRepairEstimate, publishRepairEstimate, WorkshopOperationError } from '@/lib/services/workshop-data';

function errorResponse(error: unknown) {
  if (error instanceof WorkshopOperationError) {
    return NextResponse.json({ success: false, error: { code: error.code, message: error.message } }, { status: error.status });
  }
  return toApiErrorResponse(error, 'Could not process the repair estimate');
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.JOB_CARDS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const data = await getRepairEstimate(request.nextUrl.searchParams.get('id') || '');
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.JOB_CARDS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;
  if (!hasPermission(auth.session.role, PERMISSIONS.ESTIMATES_MANAGE, auth.session.permissions)) {
    return NextResponse.json({ success: false, error: { message: 'Estimate permission required' } }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body.id !== 'string') {
    return NextResponse.json({ success: false, error: { message: 'Job card ID required' } }, { status: 400 });
  }
  try {
    const data = body.action === 'publish'
      ? await publishRepairEstimate(body.id, body.discountPaise, auth.session)
      : { estimate: await decideRepairEstimate({ cardId: body.id, revision: body.revision,
          decision: body.action === 'approved' || body.action === 'rejected' ? body.action : undefined,
          note: typeof body.note === 'string' ? body.note.trim() : '', actor: auth.session }) };
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

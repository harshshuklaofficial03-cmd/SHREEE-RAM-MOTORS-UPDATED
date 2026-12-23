import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { hasPermission, PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { createFeedbackLinkForJobCard } from '@/lib/services/feedback';
import { WorkshopOperationError } from '@/lib/services/workshop-data';

const HEADERS = { 'Cache-Control': 'no-store' };

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR']);
  if ('errorResponse' in auth) return auth.errorResponse;

  const allowed =
    hasPermission(auth.session.role, PERMISSIONS.JOB_CARDS_MANAGE, auth.session.permissions) ||
    hasPermission(auth.session.role, PERMISSIONS.INVOICES_GENERATE, auth.session.permissions);
  if (!allowed) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'FORBIDDEN', message: 'You do not have permission to share job card feedback links.' },
      },
      { status: 403, headers: HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid request body' } },
      { status: 400, headers: HEADERS },
    );
  }

  const ref =
    typeof body.jobCardId === 'string' && body.jobCardId.trim()
      ? body.jobCardId
      : typeof body.jobCardNumber === 'string'
        ? body.jobCardNumber
        : '';

  try {
    const data = await createFeedbackLinkForJobCard(ref, auth.session);
    return NextResponse.json({ success: true, data, error: null }, { headers: HEADERS });
  } catch (error) {
    if (error instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: error.code, message: error.message } },
        { status: error.status, headers: HEADERS },
      );
    }
    return toApiErrorResponse(error, 'Failed to generate feedback link');
  }
}

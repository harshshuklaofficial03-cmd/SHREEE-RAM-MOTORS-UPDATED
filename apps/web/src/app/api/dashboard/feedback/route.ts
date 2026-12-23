import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  FeedbackValidationError,
  getAdminFeedbackDetail,
  listAdminFeedback,
  updateAdminFeedback,
} from '@/lib/services/feedback';
import { WorkshopOperationError } from '@/lib/services/workshop-data';

const HEADERS = { 'Cache-Control': 'no-store' };

/**
 * Strictly Admin (OWNER) only — Customer feedback dashboard, complaint resolution,
 * customer history, and public testimonial approval.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FEEDBACK_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  const sp = request.nextUrl.searchParams;
  const id = sp.get('id');

  try {
    if (id) {
      const detail = await getAdminFeedbackDetail(id);
      return NextResponse.json({ success: true, data: detail, error: null }, { headers: HEADERS });
    }

    const data = await listAdminFeedback({
      q: sp.get('q') || undefined,
      rating: sp.get('rating') || undefined,
      resolutionStatus: sp.get('resolutionStatus') || undefined,
      testimonialStatus: sp.get('testimonialStatus') || undefined,
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      page: Number(sp.get('page') || 1),
      limit: Number(sp.get('limit') || 20),
    });
    return NextResponse.json({ success: true, data, error: null }, { headers: HEADERS });
  } catch (error) {
    if (error instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: error.code, message: error.message } },
        { status: error.status, headers: HEADERS },
      );
    }
    return toApiErrorResponse(error, 'Failed to load customer feedback');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FEEDBACK_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } },
      { status: 400, headers: HEADERS },
    );
  }

  if (typeof body.id !== 'string' || !body.id.trim()) {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_ID', message: 'Feedback ID is required' } },
      { status: 400, headers: HEADERS },
    );
  }

  const action = body.action === 'SET_TESTIMONIAL' ? 'SET_TESTIMONIAL' : body.action === 'RESOLVE' ? 'RESOLVE' : null;
  if (!action) {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_ACTION', message: 'Unsupported feedback action' } },
      { status: 400, headers: HEADERS },
    );
  }

  try {
    const updated = await updateAdminFeedback(
      body.id,
      action,
      {
        resolutionStatus: body.resolutionStatus,
        resolutionNotes: body.resolutionNotes,
        approved: body.approved,
      },
      auth.session,
    );
    return NextResponse.json({ success: true, data: updated, error: null }, { headers: HEADERS });
  } catch (error) {
    if (error instanceof FeedbackValidationError) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'VALIDATION_FAILED', message: error.message, fields: error.fields },
        },
        { status: 400, headers: HEADERS },
      );
    }
    if (error instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: error.code, message: error.message } },
        { status: error.status, headers: HEADERS },
      );
    }
    return toApiErrorResponse(error, 'Failed to update feedback');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { hasPermission, PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  createDashboardJobCard,
  searchJobCardParts,
  updateJobCardPlan,
  listDashboardJobCards,
  updateDashboardJobCard,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.JOB_CARDS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    if (searchParams.has('parts')) {
      const data = await searchJobCardParts((searchParams.get('parts') || '').trim().slice(0, 100));
      return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const statusFilter = searchParams.get('status') ?? undefined;
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardJobCards({
      statusFilter,
      role: auth.session.role,
      page,
      limit,
    });
    return NextResponse.json({ success: true, data, error: null });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load job cards');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.JOB_CARDS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } },
      { status: 400 },
    );
  }

  const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : undefined;
  if (bookingId && !hasPermission(auth.session.role, PERMISSIONS.BOOKINGS_MANAGE, auth.session.permissions)) {
    return NextResponse.json({ success: false, error: { message: 'Booking permission required' } }, { status: 403 });
  }
  const diagnosisNotes = typeof body.diagnosisNotes === 'string' ? body.diagnosisNotes.trim() : '';
  const registrationNumber =
    typeof body.registrationNumber === 'string' ? body.registrationNumber.trim().toUpperCase() : '';
  const carModel = typeof body.carModel === 'string' ? body.carModel.trim() : '';
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
  const odometerIn = Number(body.odometerIn) || 0;
  const bayNumber =
    typeof body.bayNumber === 'string' && body.bayNumber.trim()
      ? body.bayNumber.trim()
      : 'Bay 1 (Mechanical Lift)';
  const complaintNotes = typeof body.complaintNotes === 'string' ? body.complaintNotes.trim() : '';
  const assignedMechanicName =
    typeof body.assignedMechanicName === 'string' && body.assignedMechanicName.trim()
      ? body.assignedMechanicName.trim()
      : undefined;

  if (!bookingId && (!registrationNumber || !carModel || !customerName)) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Vehicle registration, model, and customer name are required',
        },
      },
      { status: 400 },
    );
  }

  try {
    const created = await createDashboardJobCard(
      {
        bookingId,
        diagnosisNotes,
        registrationNumber,
        carModel,
        customerName,
        customerPhone,
        odometerIn,
        bayNumber,
        complaintNotes,
        assignedMechanicName,
      },
      auth.session,
    );
    return NextResponse.json({ success: true, data: created, error: null }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    if (bookingId && (err as { code?: number })?.code === 11000) {
      return NextResponse.json({ success: false, error: { message: 'This booking already has a job card' } }, { status: 409 });
    }
    return toApiErrorResponse(err, 'Failed to create job card');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.JOB_CARDS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } },
      { status: 400 },
    );
  }

  try {
    const updated = body.plan && typeof body.plan === 'object'
      ? await updateJobCardPlan(typeof body.id === 'string' ? body.id : '', body.plan as Record<string, unknown>, auth.session)
      : await updateDashboardJobCard(body, auth.session);
    return NextResponse.json({ success: true, data: updated, error: null });
  } catch (err: unknown) {
    if (err instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    return toApiErrorResponse(err, 'Failed to update job card');
  }
}

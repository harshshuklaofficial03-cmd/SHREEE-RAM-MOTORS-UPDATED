import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { hasPermission, PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  repairJobCardLinks,
  createDashboardJobCard,
  searchJobCardParts,
  updateJobCardPlan,
  listDashboardJobCards,
  updateDashboardJobCard,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';
import {
  apiValidationError,
  collectFieldError,
  validateIndianMobile,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';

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
  const diagnosisNotes = typeof body.diagnosisNotes === 'string' ? body.diagnosisNotes.trim().slice(0, 1000) : '';
  const odoRaw = body.odometerIn === undefined || body.odometerIn === '' ? 0 : body.odometerIn;
  const odoRes = validateIntegerInput(odoRaw, {
    labelEn: 'Odometer in (km)',
    min: 0,
    max: 2000000,
    required: false,
  });
  const bayNumber =
    typeof body.bayNumber === 'string' && body.bayNumber.trim()
      ? body.bayNumber.trim().slice(0, 80)
      : 'Bay 1 (Mechanical Lift)';
  const complaintNotes = typeof body.complaintNotes === 'string' ? body.complaintNotes.trim().slice(0, 1000) : '';
  const assignedMechanicName =
    typeof body.assignedMechanicName === 'string' && body.assignedMechanicName.trim()
      ? body.assignedMechanicName.trim().slice(0, 100)
      : undefined;

  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'odometerIn', odoRes);

  let registrationNumber = '';
  let carModel = '';
  let customerName = '';
  let customerPhone = '';

  if (!bookingId) {
    const regRes = validateVehicleRegistration(body.registrationNumber, { required: true });
    const modelRes = validateMeaningfulText(body.carModel, {
      labelEn: 'Car model',
      minLen: 2,
      maxLen: 80,
      minLetters: 1,
    });
    const nameRes = validateMeaningfulName(body.customerName, {
      labelEn: 'Customer name',
      minLen: 2,
      maxLen: 100,
    });
    const phoneRes = validateIndianMobile(body.customerPhone, { required: true });
    collectFieldError(fieldErrors, 'registrationNumber', regRes);
    collectFieldError(fieldErrors, 'carModel', modelRes);
    collectFieldError(fieldErrors, 'customerName', nameRes);
    collectFieldError(fieldErrors, 'customerPhone', phoneRes);
    registrationNumber = regRes.value;
    carModel = modelRes.value;
    customerName = nameRes.value;
    customerPhone = phoneRes.value;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const odometerIn = odoRes.value;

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
    const updated = body.action === 'linkCustomerVehicle'
      ? await repairJobCardLinks(
          typeof body.id === 'string' ? body.id : '',
          {
            customerName: typeof body.customerName === 'string' ? body.customerName.trim() : undefined,
            customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone.trim() : undefined,
            registrationNumber:
              typeof body.registrationNumber === 'string' ? body.registrationNumber.trim().toUpperCase() : undefined,
            carModel: typeof body.carModel === 'string' ? body.carModel.trim() : undefined,
          },
          auth.session,
        )
      : body.plan && typeof body.plan === 'object'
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

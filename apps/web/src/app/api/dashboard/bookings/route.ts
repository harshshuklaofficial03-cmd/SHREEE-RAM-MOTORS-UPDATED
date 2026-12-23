import { parseArrival } from '@/lib/intake';
import {
  apiValidationError,
  collectFieldError,
  getTodayIstDate,
  validateBookingDate,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
  validateOptionalNotes,
  validateVehicleRegistration,
} from '@/lib/validation';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { hasPermission, PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopBookingDto } from '@/lib/domain-types';
import {
  assignPickupPerson,
  createWalkInBooking,
  listDashboardBookings,
  updateDashboardBookingStatus,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

const ALLOWED_STATUSES = new Set<WorkshopBookingDto['status']>([
  'PENDING',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const url = new URL(request.url);
    const statusFilter = url.searchParams.get('status') ?? undefined;
    const q = url.searchParams.get('q') ?? undefined;
    const page = Number(url.searchParams.get('page')) || undefined;
    const limit = Number(url.searchParams.get('limit')) || undefined;

    const data = await listDashboardBookings({ statusFilter, q, page, limit });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load bookings');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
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

  const arrival = parseArrival(body);
  if (!arrival) return NextResponse.json({ success: false, error: { code: 'INVALID_ARRIVAL', message: 'Choose a valid arrival method and provide a pickup address of up to 500 characters for home pickup.' } }, { status: 400 });

  const nameRes = validateMeaningfulName(body.customerName, {
    labelEn: 'Customer name',
    minLen: 2,
    maxLen: 100,
  });
  const phoneRes = validateIndianMobile(body.customerPhone, { required: true });
  const regRes = validateVehicleRegistration(body.registrationNumber, { required: true });
  const modelRes = validateMeaningfulText(body.carModel, {
    labelEn: 'Car model',
    minLen: 2,
    maxLen: 80,
    minLetters: 1,
  });
  const rawDate =
    typeof body.preferredDate === 'string' && body.preferredDate.trim()
      ? body.preferredDate.trim()
      : getTodayIstDate();
  const dateRes = validateBookingDate(rawDate, { allowPast: false, rejectFriday: false });
  const notesRes = validateOptionalNotes(body.notes, { labelEn: 'Intake notes', maxLen: 500 });

  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'customerName', nameRes);
  collectFieldError(fieldErrors, 'customerPhone', phoneRes);
  collectFieldError(fieldErrors, 'registrationNumber', regRes);
  collectFieldError(fieldErrors, 'carModel', modelRes);
  collectFieldError(fieldErrors, 'preferredDate', dateRes);
  collectFieldError(fieldErrors, 'notes', notesRes);
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const serviceCategory =
    typeof body.serviceCategory === 'string' && body.serviceCategory.trim()
      ? body.serviceCategory.trim().slice(0, 100)
      : 'General Periodic Maintenance';
  const preferredTimeSlot =
    typeof body.preferredTimeSlot === 'string' && body.preferredTimeSlot.trim()
      ? body.preferredTimeSlot.trim().slice(0, 40)
      : 'Walk-in Desk';

  try {
    const created = await createWalkInBooking(
      {
        ...arrival,
        customerName: nameRes.value,
        customerPhoneRaw: phoneRes.value,
        registrationNumber: regRes.value,
        carModel: modelRes.value,
        serviceCategory,
        preferredDate: dateRes.value,
        preferredTimeSlot,
        notes: notesRes.value,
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
    return toApiErrorResponse(err, 'Failed to create walk-in booking');
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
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

  const id = typeof body.id === 'string' ? body.id : '';
  const status =
    typeof body.status === 'string'
      ? (body.status.toUpperCase() as WorkshopBookingDto['status'])
      : undefined;

  if ('pickupPersonId' in body) {
    if (!hasPermission(auth.session.role, PERMISSIONS.MECHANICS_ASSIGN, auth.session.permissions)) {
      return NextResponse.json({ success: false, error: { message: 'Assignment permission required' } }, { status: 403 });
    }
    if (!id || typeof body.pickupPersonId !== 'string' || 'status' in body) {
      return NextResponse.json({ success: false, error: { message: 'Invalid pickup assignment' } }, { status: 400 });
    }
    try {
      const data = await assignPickupPerson(id, body.pickupPersonId, auth.session);
      return NextResponse.json({ success: true, data });
    } catch (err) {
      if (err instanceof WorkshopOperationError) {
        return NextResponse.json({ success: false, error: { code: err.code, message: err.message } }, { status: err.status });
      }
      return toApiErrorResponse(err, 'Unable to assign pickup');
    }
  }

  if (!id || !status || !ALLOWED_STATUSES.has(status)) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'VALIDATION_FAILED', message: 'Valid booking id and status are required' },
      },
      { status: 400 },
    );
  }

  try {
    const updated = await updateDashboardBookingStatus(id, status, auth.session);
    return NextResponse.json({ success: true, data: updated, error: null });
  } catch (err: unknown) {
    if (err instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    return toApiErrorResponse(err, 'Failed to update booking status');
  }
}

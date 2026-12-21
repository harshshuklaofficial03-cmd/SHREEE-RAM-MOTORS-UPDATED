import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import {
  connectToDatabase,
  requireStorageMode,
  toApiErrorResponse,
} from '@/lib/db/mongodb';
import { BookingModel, BookingStatus } from '@/lib/db/models/booking.model';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { VehicleModel } from '@/lib/db/models/vehicle.model';
void CustomerModel;
void VehicleModel;
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { getDemoStore, recordAuditLog } from '@/lib/services/workshop-store';

const VALID_STATUSES: BookingStatus[] = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
];

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  const { id } = params;

  try {
    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const booking = getDemoStore().bookings.find((b) => b.id === id || b.bookingCode === id);
      if (!booking) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'NOT_FOUND', message: `Booking ${id} not found` } },
          { status: 404 },
        );
      }
      return NextResponse.json({ success: true, data: booking, error: null });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'INVALID_ID', message: 'Invalid booking ID format' },
        },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const booking = await BookingModel.findById(id)
      .populate('customerId')
      .populate('vehicleId')
      .lean();

    if (!booking) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: `Booking with ID ${id} not found` },
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: booking,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to retrieve booking');
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  const { id } = params;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON' },
      },
      { status: 400 },
    );
  }

  try {
    const { status, notes } = body;

    if (status !== undefined && (typeof status !== 'string' || !VALID_STATUSES.includes(status as BookingStatus))) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'INVALID_STATUS',
            message: `Invalid booking status. Allowed: ${VALID_STATUSES.join(', ')}`,
          },
        },
        { status: 400 },
      );
    }

    if (notes !== undefined && notes !== null && typeof notes !== 'string') {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'VALIDATION_FAILED', message: 'Notes must be a string or null' },
        },
        { status: 400 },
      );
    }

    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const target = getDemoStore().bookings.find((b) => b.id === id || b.bookingCode === id);
      if (!target) {
        return NextResponse.json(
          { success: false, data: null, error: { code: 'NOT_FOUND', message: `Booking ${id} not found` } },
          { status: 404 },
        );
      }
      if (status) {
        target.status = status.toUpperCase() as typeof target.status;
      }
      if (typeof notes === 'string') {
        target.notes = notes;
      }
      await recordAuditLog({
        actor: auth.session,
        action: 'BOOKING_UPDATED',
        resourceType: 'Booking',
        resourceId: target.bookingCode,
        summary: `Updated booking ${target.bookingCode} status to ${target.status}.`,
      });
      return NextResponse.json({ success: true, data: target, error: null });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'INVALID_ID', message: 'Invalid booking ID format' },
        },
        { status: 400 },
      );
    }

    await connectToDatabase();

    const updateFields: Record<string, unknown> = {};
    if (status) {
      updateFields.status = status;
      if (status === 'confirmed') {
        updateFields.confirmedBy = auth.session.userId;
      }
    }
    if (notes !== undefined) {
      updateFields.notes = notes;
    }

    const updatedBooking = await BookingModel.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, runValidators: true },
    )
      .populate('customerId', 'fullName phone')
      .populate('vehicleId', 'registrationNumber make model');

    if (!updatedBooking) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: `Booking with ID ${id} not found` },
        },
        { status: 404 },
      );
    }

    await recordAuditLog({
      actor: auth.session,
      action: 'BOOKING_UPDATED',
      resourceType: 'Booking',
      resourceId: id,
      summary: `Updated booking ${updatedBooking.bookingCode} status to ${updatedBooking.status}.`,
    });

    return NextResponse.json({
      success: true,
      data: updatedBooking,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to update booking');
  }
}

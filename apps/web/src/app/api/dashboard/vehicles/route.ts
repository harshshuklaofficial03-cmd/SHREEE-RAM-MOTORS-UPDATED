import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopVehicleDto } from '@/lib/domain-types';
import {
  createDashboardVehicle,
  listDashboardVehicles,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

const ALLOWED_FUELS = new Set<WorkshopVehicleDto['fuelType']>([
  'PETROL',
  'DIESEL',
  'CNG',
  'ELECTRIC',
  'HYBRID',
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.VEHICLES_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    const q = searchParams.get('q') || '';
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardVehicles(q, { page, limit });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load vehicles');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.VEHICLES_MANAGE);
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

  const registrationNumber =
    typeof body.registrationNumber === 'string' ? body.registrationNumber.trim().toUpperCase() : '';
  const make = typeof body.make === 'string' ? body.make.trim() : '';
  const model = typeof body.model === 'string' ? body.model.trim() : '';
  const year = Number(body.year) || new Date().getFullYear();
  const fuelType =
    typeof body.fuelType === 'string' &&
    ALLOWED_FUELS.has(body.fuelType.toUpperCase() as WorkshopVehicleDto['fuelType'])
      ? (body.fuelType.toUpperCase() as WorkshopVehicleDto['fuelType'])
      : 'PETROL';
  const color = typeof body.color === 'string' && body.color.trim() ? body.color.trim() : 'Standard';
  const odometerKm = Number(body.odometerKm) || 0;
  const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim() : '';
  const ownerPhone = typeof body.ownerPhone === 'string' ? body.ownerPhone.trim() : '';

  if (!registrationNumber || !make || !model || !ownerName) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Registration number, make, model, and owner name are required',
        },
      },
      { status: 400 },
    );
  }

  try {
    const created = await createDashboardVehicle(
      {
        registrationNumber,
        make,
        model,
        year,
        fuelType,
        color,
        odometerKm,
        ownerName,
        ownerPhone,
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
    return toApiErrorResponse(err, 'Failed to register vehicle');
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopVehicleDto } from '@/lib/domain-types';
import {
  apiValidationError,
  collectFieldError,
  validateIndianMobile,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';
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

  const regRes = validateVehicleRegistration(body.registrationNumber, { required: true });
  const makeRes = validateMeaningfulName(body.make, {
    labelEn: 'Make',
    minLen: 2,
    maxLen: 50,
    minLetters: 2,
  });
  const modelRes = validateMeaningfulText(body.model, {
    labelEn: 'Model',
    minLen: 1,
    maxLen: 60,
    minLetters: 1,
  });
  const currentYear = new Date().getFullYear();
  const yearRes = validateIntegerInput(body.year === undefined || body.year === '' ? currentYear : body.year, {
    labelEn: 'Year',
    min: 1950,
    max: currentYear + 1,
    required: true,
  });
  const odoRes = validateIntegerInput(
    body.odometerKm === undefined || body.odometerKm === '' ? 0 : body.odometerKm,
    { labelEn: 'Odometer (km)', min: 0, max: 2000000, required: false },
  );
  const ownerRes = validateMeaningfulName(body.ownerName, {
    labelEn: 'Owner name',
    minLen: 2,
    maxLen: 100,
  });
  const ownerPhoneRes = validateIndianMobile(body.ownerPhone, {
    required: false,
    labelEn: 'owner phone number',
  });

  const fuelRaw = typeof body.fuelType === 'string' ? body.fuelType.trim().toUpperCase() : 'PETROL';
  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'registrationNumber', regRes);
  collectFieldError(fieldErrors, 'make', makeRes);
  collectFieldError(fieldErrors, 'model', modelRes);
  collectFieldError(fieldErrors, 'year', yearRes);
  collectFieldError(fieldErrors, 'odometerKm', odoRes);
  collectFieldError(fieldErrors, 'ownerName', ownerRes);
  collectFieldError(fieldErrors, 'ownerPhone', ownerPhoneRes);
  if (!ALLOWED_FUELS.has(fuelRaw as WorkshopVehicleDto['fuelType'])) {
    fieldErrors.fuelType = 'Select a valid fuel type (PETROL, DIESEL, CNG, ELECTRIC, HYBRID).';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const fuelType = fuelRaw as WorkshopVehicleDto['fuelType'];
  const color = typeof body.color === 'string' && body.color.trim() ? body.color.trim() : 'Standard';

  try {
    const created = await createDashboardVehicle(
      {
        registrationNumber: regRes.value,
        make: makeRes.value,
        model: modelRes.value,
        year: yearRes.value,
        fuelType,
        color,
        odometerKm: odoRes.value,
        ownerName: ownerRes.value,
        ownerPhone: ownerPhoneRes.value,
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

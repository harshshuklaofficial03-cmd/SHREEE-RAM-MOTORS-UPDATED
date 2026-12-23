import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import {
  apiValidationError,
  collectFieldError,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';
import {
  connectToDatabase,
  requireStorageMode,
  toApiErrorResponse,
} from '@/lib/db/mongodb';
import { VehicleModel, FuelType } from '@/lib/db/models/vehicle.model';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { getDemoStore } from '@/lib/services/workshop-store';
import { escapeRegex } from '@/lib/utils';

const ALLOWED_FUEL_TYPES = new Set<FuelType>(['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID']);

export async function GET(request: NextRequest) {
  // Protect vehicle list — requires OWNER or SUPERVISOR with VEHICLES_MANAGE permission
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.VEHICLES_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const items = getDemoStore().vehicles;
      return NextResponse.json({
        success: true,
        data: { items, total: items.length, isPersisted: false },
        error: null,
      });
    }

    await connectToDatabase();
    const url = new URL(request.url);
    const limit = Math.max(1, Math.min(Number(url.searchParams.get('limit')) || 20, 100));
    const page = Math.max(Number(url.searchParams.get('page')) || 1, 1);
    const skip = (page - 1) * limit;
    const query = url.searchParams.get('q')?.trim();
    const customerId = url.searchParams.get('customerId')?.trim();

    const filter: Record<string, unknown> = {};
    if (customerId) {
      if (!mongoose.Types.ObjectId.isValid(customerId)) {
        return NextResponse.json(
          {
            success: false,
            data: null,
            error: { code: 'INVALID_ID', message: 'Invalid customerId format' },
          },
          { status: 400 },
        );
      }
      filter.customerId = customerId;
    }
    if (query) {
      const safeQuery = escapeRegex(query);
      filter.$or = [
        { registrationNumber: { $regex: safeQuery, $options: 'i' } },
        { model: { $regex: safeQuery, $options: 'i' } },
        { make: { $regex: safeQuery, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      VehicleModel.find(filter)
        .populate('customerId', 'fullName phone city')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      VehicleModel.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        items,
        total,
        page,
        limit,
        isPersisted: true,
      },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to retrieve vehicles');
  }
}

export async function POST(request: NextRequest) {
  // Protect vehicle creation — requires OWNER or SUPERVISOR with VEHICLES_MANAGE permission
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.VEHICLES_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return apiValidationError({}, 'Request body must be valid JSON.');
    }
    const {
      customerId,
      registrationNumber,
      make,
      model,
      year,
      fuelType,
      color,
      odometerKm,
    } = body as Record<string, unknown>;

    const regRes = validateVehicleRegistration(registrationNumber, { required: true });
    const makeRes = validateMeaningfulName(make, {
      labelEn: 'Make',
      minLen: 2,
      maxLen: 50,
      minLetters: 2,
    });
    const modelRes = validateMeaningfulText(model, {
      labelEn: 'Model',
      minLen: 1,
      maxLen: 60,
      minLetters: 1,
    });
    const currentYear = new Date().getFullYear();
    const yearRes = validateIntegerInput(year === undefined || year === '' ? currentYear : year, {
      labelEn: 'Year',
      min: 1950,
      max: currentYear + 1,
      required: true,
    });
    const odoRes = validateIntegerInput(odometerKm === undefined || odometerKm === '' ? 0 : odometerKm, {
      labelEn: 'Odometer (km)',
      min: 0,
      max: 2000000,
      required: false,
    });

    const fieldErrors: Record<string, string> = {};
    collectFieldError(fieldErrors, 'registrationNumber', regRes);
    collectFieldError(fieldErrors, 'make', makeRes);
    collectFieldError(fieldErrors, 'model', modelRes);
    collectFieldError(fieldErrors, 'year', yearRes);
    collectFieldError(fieldErrors, 'odometerKm', odoRes);
    if (Object.keys(fieldErrors).length > 0) {
      return apiValidationError(fieldErrors);
    }

    const normalizedFuelRaw =
      typeof fuelType === 'string' && fuelType.trim() ? fuelType.trim().toUpperCase() : 'PETROL';
    if (!ALLOWED_FUEL_TYPES.has(normalizedFuelRaw as FuelType)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Invalid fuelType. Allowed: PETROL, DIESEL, CNG, ELECTRIC, HYBRID',
          },
        },
        { status: 400 },
      );
    }
    const normalizedFuel = normalizedFuelRaw as FuelType;

    const cleanReg = regRes.value;
    const mode = await requireStorageMode();

    if (mode === 'demo') {
      const created = {
        id: `veh-demo-${Date.now()}`,
        registrationNumber: cleanReg,
        make: makeRes.value,
        model: modelRes.value,
        year: yearRes.value,
        fuelType: normalizedFuel,
        color: typeof color === 'string' && color.trim() ? color.trim() : 'Standard',
        odometerKm: odoRes.value,
        ownerName: 'Demo Customer',
        ownerPhone: 'On File',
        lastServiceDate: new Date().toISOString().slice(0, 10),
      };
      getDemoStore().vehicles.unshift(created);
      return NextResponse.json({ success: true, data: created, error: null }, { status: 201 });
    }

    if (!customerId || typeof customerId !== 'string' || !mongoose.Types.ObjectId.isValid(customerId)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'VALIDATION_FAILED', message: 'Valid customerId is required' },
        },
        { status: 400 },
      );
    }

    await connectToDatabase();

    // Check duplicate registration
    const existing = await VehicleModel.findOne({ registrationNumber: cleanReg });
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'DUPLICATE_REGISTRATION',
            message: `Vehicle ${cleanReg} is already registered in the system`,
          },
        },
        { status: 409 },
      );
    }

    // Verify customer exists
    const customerExists = await CustomerModel.findById(customerId);
    if (!customerExists) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'CUSTOMER_NOT_FOUND', message: 'Referenced customer does not exist' },
        },
        { status: 404 },
      );
    }

    const vehicle = await VehicleModel.create({
      customerId,
      registrationNumber: cleanReg,
      make: makeRes.value,
      model: modelRes.value,
      year: yearRes.value,
      fuelType: normalizedFuel,
      color: color ? String(color).trim() : undefined,
      odometerKm: Number(odometerKm) > 0 ? Number(odometerKm) : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        data: vehicle,
        error: null,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to create vehicle');
  }
}

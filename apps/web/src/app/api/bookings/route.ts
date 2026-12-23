import crypto from 'crypto';
import { parseArrival } from '@/lib/intake';
import {
  collectFieldError,
  validateBookingDate,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
  validateOptionalNotes,
  validateVehicleRegistration,
} from '@/lib/validation';
import { NextRequest, NextResponse } from 'next/server';
import {
  connectToDatabase,
  DB_QUERY_TIMEOUT_MS,
  requireStorageMode,
  toApiErrorResponse,
} from '@/lib/db/mongodb';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { BookingModel } from '@/lib/db/models/booking.model';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { VehicleModel, FuelType } from '@/lib/db/models/vehicle.model';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { getDemoStore } from '@/lib/services/workshop-store';

const ALLOWED_FUEL_TYPES = new Set<FuelType>(['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID']);

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit({
    key: `public:bookings:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60 * 1000,
  });
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      'Too many booking submissions from this device. Please wait a few minutes or call the workshop directly.',
    );
  }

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
    const {
      customerName,
      customerPhone,
      registrationNumber,
      carModel,
      fuelType,
      serviceCategory,
      preferredDate,
      preferredTimeSlot,
      notes,
      idempotencyKey,
    } = body;

    const arrival = parseArrival(body);
    if (!arrival) return NextResponse.json({ success: false, error: { code: 'INVALID_ARRIVAL', message: 'Choose a valid arrival method and provide a pickup address of up to 500 characters for home pickup.' } }, { status: 400 });

    const rawIdempotencyKey =
      request.headers.get('idempotency-key') ||
      (typeof idempotencyKey === 'string' ? idempotencyKey : '');
    const cleanIdempotencyKey = rawIdempotencyKey.trim();
    const validIdempotencyKey =
      cleanIdempotencyKey.length >= 8 && cleanIdempotencyKey.length <= 128
        ? cleanIdempotencyKey
        : undefined;

    const nameRes = validateMeaningfulName(customerName, {
      labelEn: 'Full name',
      minLen: 2,
      maxLen: 100,
    });
    const phoneRes = validateIndianMobile(customerPhone, { required: true });
    const regRes = validateVehicleRegistration(registrationNumber, { required: true });
    const modelRes = validateMeaningfulText(carModel, {
      labelEn: 'Car brand & model',
      minLen: 2,
      maxLen: 80,
      minLetters: 1,
    });
    const dateRes = validateBookingDate(preferredDate, {
      allowPast: false,
      rejectFriday: true,
      maxFutureDays: 180,
    });
    const cleanSlot = typeof preferredTimeSlot === 'string' ? preferredTimeSlot.trim() : '';
    const notesRes = validateOptionalNotes(notes, { labelEn: 'Notes', maxLen: 500 });

    const fieldErrors: Record<string, string> = {};
    collectFieldError(fieldErrors, 'customerName', nameRes);
    collectFieldError(fieldErrors, 'customerPhone', phoneRes);
    collectFieldError(fieldErrors, 'registrationNumber', regRes);
    collectFieldError(fieldErrors, 'carModel', modelRes);
    collectFieldError(fieldErrors, 'preferredDate', dateRes);
    if (!cleanSlot || cleanSlot.length > 40) {
      fieldErrors.preferredTimeSlot = 'Please select an arrival time slot.';
    }
    collectFieldError(fieldErrors, 'notes', notesRes);

    if (Object.keys(fieldErrors).length > 0) {
      const isFridayError =
        Object.keys(fieldErrors).length === 1 &&
        Boolean(fieldErrors.preferredDate?.toLowerCase().includes('friday'));
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: isFridayError ? 'WORKSHOP_CLOSED_FRIDAY' : 'VALIDATION_FAILED',
            message: Object.values(fieldErrors).find(Boolean) || 'Please verify all required booking details.',
            fields: fieldErrors,
          },
        },
        { status: 400 },
      );
    }

    const cleanName = nameRes.value;
    const cleanPhone = phoneRes.value;
    const cleanReg = regRes.value;
    const cleanCarModel = modelRes.value;
    const cleanDate = dateRes.value;
    const cleanService =
      typeof serviceCategory === 'string' && serviceCategory.trim()
        ? serviceCategory.trim().slice(0, 100)
        : 'General Service';
    const cleanNotes = notesRes.value || undefined;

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

    const mode = await requireStorageMode();
    let bookingCode = `SRM-BK-${crypto.randomInt(100000, 999999)}`;

    if (mode === 'demo') {
      // Explicit development demo mode only (ALLOW_DEMO_MODE=true)
      const store = getDemoStore();
      const duplicateDemo = store.bookings.find(
        (b) =>
          b.registrationNumber === cleanReg &&
          b.preferredDate === cleanDate &&
          b.preferredTimeSlot === cleanSlot &&
          (b.status === 'PENDING' || b.status === 'CONFIRMED'),
      );
      if (duplicateDemo) {
        return NextResponse.json(
          {
            success: false,
            data: { existingBookingCode: duplicateDemo.bookingCode },
            error: {
              code: 'DUPLICATE_BOOKING',
              message: `An active booking (${duplicateDemo.bookingCode}) already exists for ${cleanReg} on ${cleanDate} (${cleanSlot}).`,
            },
          },
          { status: 409 },
        );
      }

      store.bookings.unshift({
        ...arrival,
        id: `bk-${Date.now()}`,
        bookingCode,
        customerName: cleanName,
        customerPhone: `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}`,
        registrationNumber: cleanReg,
        carModel: `${cleanCarModel} (${normalizedFuel})`,
        serviceCategory: cleanService,
        preferredDate: cleanDate,
        preferredTimeSlot: cleanSlot,
        notes: cleanNotes || '',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        data: {
          bookingCode,
          customerName: cleanName,
          registrationNumber: cleanReg,
          preferredDate: cleanDate,
          preferredTimeSlot: cleanSlot,
          status: 'pending',
          isPersisted: false,
          note: 'Booking recorded in development demo mode.',
        },
        error: null,
      });
    }

    await connectToDatabase();

    if (validIdempotencyKey) {
      const replayed = await BookingModel.findOne({ idempotencyKey: validIdempotencyKey })
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean();
      if (replayed) {
        return NextResponse.json(
          {
            success: true,
            data: {
              id: replayed._id.toString(),
              bookingCode: replayed.bookingCode,
              status: replayed.status,
              customerName: replayed.customerName,
              registrationNumber: replayed.registrationNumber,
              preferredDate: replayed.preferredDate,
              preferredTimeSlot: replayed.preferredTimeSlot,
              isPersisted: true,
              idempotentReplay: true,
            },
            error: null,
          },
          { status: 200 },
        );
      }
    }

    const existingActive = await BookingModel.findOne({
      registrationNumber: cleanReg,
      preferredDate: cleanDate,
      preferredTimeSlot: cleanSlot,
      status: { $in: ['pending', 'confirmed'] },
    })
      .maxTimeMS(DB_QUERY_TIMEOUT_MS)
      .lean();

    if (existingActive) {
      return NextResponse.json(
        {
          success: false,
          data: { existingBookingCode: existingActive.bookingCode },
          error: {
            code: 'DUPLICATE_BOOKING',
            message: `An active booking (${existingActive.bookingCode}) already exists for ${cleanReg} on ${cleanDate} (${cleanSlot}).`,
          },
        },
        { status: 409 },
      );
    }

    // Ensure unique booking code
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await BookingModel.exists({ bookingCode });
      if (!exists) break;
      bookingCode = `SRM-BK-${crypto.randomInt(100000, 999999)}`;
    }

    // 1. Find or create Customer (normalized 10-digit phone)
    let customer = await CustomerModel.findOne({ phone: cleanPhone }).maxTimeMS(DB_QUERY_TIMEOUT_MS);
    if (!customer) {
      customer = await CustomerModel.create({
        fullName: cleanName,
        phone: cleanPhone,
      });
    }

    // 2. Find or create Vehicle
    let vehicle = await VehicleModel.findOne({ registrationNumber: cleanReg }).maxTimeMS(
      DB_QUERY_TIMEOUT_MS,
    );
    if (!vehicle) {
      vehicle = await VehicleModel.create({
        customerId: customer._id,
        registrationNumber: cleanReg,
        make: cleanCarModel.split(/\s+/)[0] || 'Unknown',
        model: cleanCarModel,
        year: new Date().getFullYear(),
        fuelType: normalizedFuel,
      });
    }

    // 3. Create Booking
    let booking;
    try {
      booking = await BookingModel.create({
        ...arrival,
        bookingCode,
        customerId: customer._id,
        vehicleId: vehicle._id,
        customerName: cleanName,
        customerPhone: cleanPhone,
        registrationNumber: cleanReg,
        carModel: cleanCarModel,
        fuelType: normalizedFuel,
        serviceCategory: cleanService,
        preferredDate: cleanDate,
        preferredTimeSlot: cleanSlot,
        notes: cleanNotes,
        ...(validIdempotencyKey ? { idempotencyKey: validIdempotencyKey } : {}),
        status: 'pending',
      });
    } catch (createErr: unknown) {
      const maybeDup = createErr as { code?: number };
      if (validIdempotencyKey && maybeDup?.code === 11000) {
        const replayed = await BookingModel.findOne({ idempotencyKey: validIdempotencyKey })
          .maxTimeMS(DB_QUERY_TIMEOUT_MS)
          .lean();
        if (replayed) {
          return NextResponse.json(
            {
              success: true,
              data: {
                id: replayed._id.toString(),
                bookingCode: replayed.bookingCode,
                status: replayed.status,
                customerName: replayed.customerName,
                registrationNumber: replayed.registrationNumber,
                preferredDate: replayed.preferredDate,
                preferredTimeSlot: replayed.preferredTimeSlot,
                isPersisted: true,
                idempotentReplay: true,
              },
              error: null,
            },
            { status: 200 },
          );
        }
      }
      throw createErr;
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          id: booking._id.toString(),
          bookingCode: booking.bookingCode,
          status: booking.status,
          customerName: booking.customerName,
          registrationNumber: booking.registrationNumber,
          preferredDate: booking.preferredDate,
          preferredTimeSlot: booking.preferredTimeSlot,
          isPersisted: true,
        },
        error: null,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to create booking');
  }
}

export async function GET(request: NextRequest) {
  // Protect GET endpoint — requires Owner or Manager with BOOKINGS_MANAGE permission
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.BOOKINGS_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const store = getDemoStore();
      return NextResponse.json({
        success: true,
        data: {
          items: store.bookings,
          total: store.bookings.length,
          isPersisted: false,
          note: 'Running in development demo mode.',
        },
        error: null,
      });
    }

    await connectToDatabase();
    const url = new URL(request.url);
    const limit = Math.max(1, Math.min(Number(url.searchParams.get('limit')) || 20, 100));
    const page = Math.max(Number(url.searchParams.get('page')) || 1, 1);
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      BookingModel.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('customerId')
        .populate('vehicleId')
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      BookingModel.countDocuments().maxTimeMS(DB_QUERY_TIMEOUT_MS),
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
    return toApiErrorResponse(err, 'Failed to fetch bookings');
  }
}

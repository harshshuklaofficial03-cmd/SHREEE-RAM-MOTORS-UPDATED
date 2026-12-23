import { NextRequest, NextResponse } from 'next/server';
import {
  apiValidationError,
  collectFieldError,
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
} from '@/lib/validation';
import {
  connectToDatabase,
  requireStorageMode,
  toApiErrorResponse,
} from '@/lib/db/mongodb';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { redactCustomerForRole } from '@/lib/auth/redaction';
import { getDemoStore } from '@/lib/services/workshop-store';
import { escapeRegex } from '@/lib/utils';

export async function GET(request: NextRequest) {
  // Protect customer list — requires OWNER or SUPERVISOR with CUSTOMERS_MANAGE permission
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.CUSTOMERS_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const items = getDemoStore().customers.map((c) =>
        redactCustomerForRole(c, auth.session.role),
      );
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

    const filter: Record<string, unknown> = {};
    if (query) {
      const safeQuery = escapeRegex(query);
      const digitsOnly = query.replace(/\D/g, '');
      const orClauses: Record<string, unknown>[] = [{ fullName: { $regex: safeQuery, $options: 'i' } }];
      if (digitsOnly) {
        orClauses.push({ phone: { $regex: escapeRegex(digitsOnly), $options: 'i' } });
      }
      filter.$or = orClauses;
    }

    const [items, total] = await Promise.all([
      CustomerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      CustomerModel.countDocuments(filter),
    ]);

    const sanitizedItems =
      auth.session.role === 'OWNER'
        ? items
        : items.map((item) => {
            const { totalSpentPaise: _omitted, ...rest } =
              item as unknown as Record<string, unknown>;
            return rest;
          });

    return NextResponse.json({
      success: true,
      data: {
        items: sanitizedItems,
        total,
        page,
        limit,
        isPersisted: true,
      },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to retrieve customers');
  }
}

export async function POST(request: NextRequest) {
  // Protect customer creation — requires OWNER or SUPERVISOR with CUSTOMERS_MANAGE permission
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.CUSTOMERS_MANAGE);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return apiValidationError({}, 'Request body must be valid JSON.');
    }
    const { fullName, phone, email, address, city, notes } = body as Record<string, unknown>;

    const nameRes = validateMeaningfulName(fullName, { labelEn: 'Full name', minLen: 2, maxLen: 100 });
    const phoneRes = validateIndianMobile(phone, { required: true });
    const emailRes = validateEmailAddress(email, { required: false });
    const fieldErrors: Record<string, string> = {};
    collectFieldError(fieldErrors, 'fullName', nameRes);
    collectFieldError(fieldErrors, 'phone', phoneRes);
    collectFieldError(fieldErrors, 'email', emailRes);
    if (Object.keys(fieldErrors).length > 0) {
      return apiValidationError(fieldErrors);
    }
    const cleanPhone = phoneRes.value;
    const cleanName = nameRes.value;
    const cleanEmail = emailRes.value;

    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const created = {
        id: `cust-demo-${Date.now()}`,
        name: cleanName,
        phone: `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}`,
        email: cleanEmail,
        vehiclesCount: 1,
        totalSpentPaise: 0,
        lastVisit: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE' as const,
      };
      getDemoStore().customers.unshift(created);
      return NextResponse.json(
        { success: true, data: redactCustomerForRole(created, auth.session.role), error: null },
        { status: 201 },
      );
    }

    await connectToDatabase();

    // Check duplicate phone
    const existing = await CustomerModel.findOne({ phone: cleanPhone });
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: 'DUPLICATE_PHONE',
            message: `A customer with phone number +91 ${cleanPhone} already exists (${existing.fullName})`,
          },
        },
        { status: 409 },
      );
    }

    const customer = await CustomerModel.create({
      fullName: cleanName,
      phone: cleanPhone,
      email: cleanEmail || undefined,
      address: typeof address === 'string' && address.trim() ? address.trim().slice(0, 300) : undefined,
      city: typeof city === 'string' && city.trim() ? city.trim().slice(0, 100) : 'Prayagraj',
      notes: typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 500) : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        data: customer,
        error: null,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to create customer');
  }
}

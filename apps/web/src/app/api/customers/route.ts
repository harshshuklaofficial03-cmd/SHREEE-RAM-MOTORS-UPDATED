import { NextRequest, NextResponse } from 'next/server';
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
    const body = await request.json();
    const { fullName, phone, email, address, city, notes } = body;

    if (!fullName || !fullName.trim()) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'VALIDATION_FAILED', message: 'Customer full name is required' },
        },
        { status: 400 },
      );
    }

    const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length < 10) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: 'VALIDATION_FAILED', message: 'Valid 10-digit phone number is required' },
        },
        { status: 400 },
      );
    }

    const mode = await requireStorageMode();
    if (mode === 'demo') {
      const created = {
        id: `cust-demo-${Date.now()}`,
        name: fullName.trim(),
        phone: `+91 ${cleanPhone.slice(0, 5)} ${cleanPhone.slice(5)}`,
        email: email ? String(email).trim() : '',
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
      fullName: fullName.trim(),
      phone: cleanPhone,
      email: email ? String(email).trim() : undefined,
      address: address ? String(address).trim() : undefined,
      city: city ? String(city).trim() : 'Prayagraj',
      notes: notes ? String(notes).trim() : undefined,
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

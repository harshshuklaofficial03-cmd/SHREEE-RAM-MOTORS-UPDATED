import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  apiValidationError,
  collectFieldError,
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
} from '@/lib/validation';
import {
  createDashboardCustomer,
  getDashboardCustomerProfile,
  listDashboardCustomers,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.CUSTOMERS_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    const customerId = searchParams.get('id')?.trim();
    const from = searchParams.get('from')?.trim() || undefined;
    const to = searchParams.get('to')?.trim() || undefined;

    if (customerId) {
      const profile = await getDashboardCustomerProfile(customerId, auth.session.role, { from, to });
      return NextResponse.json(
        { success: true, data: profile, error: null },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const q = searchParams.get('q') || '';
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardCustomers(q, auth.session.role, { page, limit, from, to });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    if (err instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    return toApiErrorResponse(err, 'Failed to load customers');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.CUSTOMERS_MANAGE);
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

  const nameRes = validateMeaningfulName(body.name, { labelEn: 'Full name', minLen: 2, maxLen: 100 });
  const phoneRes = validateIndianMobile(body.phone, { required: true });
  const emailRes = validateEmailAddress(body.email, { required: false });
  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'name', nameRes);
  collectFieldError(fieldErrors, 'phone', phoneRes);
  collectFieldError(fieldErrors, 'email', emailRes);
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  try {
    const created = await createDashboardCustomer(
      { name: nameRes.value, phoneRaw: phoneRes.value, email: emailRes.value },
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
    return toApiErrorResponse(err, 'Failed to create customer');
  }
}

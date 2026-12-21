import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS, hasPermission } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { getBusinessSettings } from '@/lib/services/workshop-store';
import { createCounterSale, returnCounterItem, WorkshopOperationError } from '@/lib/services/workshop-data';

function failure(error: unknown) {
  if (error instanceof WorkshopOperationError) {
    return NextResponse.json({ success: false, error: { code: error.code, message: error.message } }, { status: error.status });
  }
  return toApiErrorResponse(error, 'Counter sale request failed');
}

async function requireCounterStaff() {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth;
  const { role, permissions } = auth.session;
  if (![PERMISSIONS.INVENTORY_AVAILABILITY_READ, PERMISSIONS.INVENTORY_CONSUME, PERMISSIONS.PAYMENTS_COLLECT]
    .every(permission => hasPermission(role, permission, permissions))) {
    return { errorResponse: failure(new WorkshopOperationError(403, 'FORBIDDEN', 'Inventory and payment permissions are required for counter sales')) };
  }
  return auth;
}

export async function GET() {
  const auth = await requireCounterStaff();
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const settings = await getBusinessSettings();
    return NextResponse.json({ success: true, data: {
      gstRatePercent: settings.gstEnabled ? settings.gstRatePercent : 0,
    } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  const auth = await requireCounterStaff();
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return failure(new WorkshopOperationError(400, 'INVALID_CART', 'Invalid counter sale'));
  try {
    const data = await createCounterSale(body, auth.session);
    return NextResponse.json({ success: true, data }, { status: data.replayed ? 200 : 201 });
  } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return failure(new WorkshopOperationError(400, 'INVALID_RETURN', 'Invalid counter return'));
  try {
    const data = await returnCounterItem(body, auth.session);
    return NextResponse.json({ success: true, data });
  } catch (error) { return failure(error); }
}

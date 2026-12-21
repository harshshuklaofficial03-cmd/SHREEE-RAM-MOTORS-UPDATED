import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  consumeDashboardInventoryItem,
  createDashboardInventoryItem,
  listDashboardInventory,
  updateDashboardInventoryItem,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVENTORY_AVAILABILITY_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    const q = searchParams.get('q') || '';
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardInventory(q, auth.session.role, { page, limit });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load inventory');
  }
}

/** Adding new inventory SKUs with purchase cost pricing is strictly Admin (OWNER) only */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.INVENTORY_COST_READ);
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

  const barcode = typeof body.barcode === 'string' ? body.barcode.trim().slice(0, 100) : '';
  const partNumber = typeof body.partNumber === 'string' ? body.partNumber.trim().toUpperCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Filters';
  const quantityInStock = Math.max(0, Math.floor(Number(body.quantityInStock) || 0));
  const reorderLevel = Math.max(1, Math.floor(Number(body.reorderLevel) || 5));
  const unitPricePaise = Math.max(0, Math.round(Number(body.unitPricePaise) || 0));
  const costPricePaise = Math.max(0, Math.round(Number(body.costPricePaise) || 0));
  const supplier = typeof body.supplier === 'string' ? body.supplier.trim() : 'Primary Vendor';
  const shelfLocation = typeof body.shelfLocation === 'string' ? body.shelfLocation.trim() : 'Rack A-1';

  if (!partNumber || !name || unitPricePaise <= 0) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: { code: 'VALIDATION_FAILED', message: 'Part number, name, and selling price are required' },
      },
      { status: 400 },
    );
  }

  try {
    const created = await createDashboardInventoryItem(
      {
        barcode,
        partNumber,
        name,
        category,
        quantityInStock,
        reorderLevel,
        unitPricePaise,
        costPricePaise,
        supplier,
        shelfLocation,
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
    if ((err as { code?: number })?.code === 11000) {
      return NextResponse.json({ success: false, error: { message: 'SKU or barcode already exists' } }, { status: 409 });
    }
    return toApiErrorResponse(err, 'Failed to create SKU');
  }
}

export async function PATCH(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } },
      { status: 400 },
    );
  }

  const action = typeof body.action === 'string' ? body.action.toUpperCase() : 'CONSUME';
  const id = typeof body.id === 'string' ? body.id : '';

  try {
    if (action === 'CONSUME') {
      const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVENTORY_CONSUME);
      if ('errorResponse' in auth) return auth.errorResponse;

      const qty = Math.max(1, Math.floor(Number(body.quantity) || 1));
      const jobCardNumber =
        typeof body.jobCardNumber === 'string' && body.jobCardNumber.trim()
          ? body.jobCardNumber.trim()
          : 'Workshop Floor';

      const updated = await consumeDashboardInventoryItem(
        { id, quantity: qty, jobCardNumber },
        auth.session,
      );
      return NextResponse.json({ success: true, data: updated, error: null });
    }

    const auth = await requireAuth(['OWNER'], PERMISSIONS.INVENTORY_COST_READ);
    if ('errorResponse' in auth) return auth.errorResponse;
    if ('quantityInStock' in body || Number(body.addStock) > 0) {
      throw new WorkshopOperationError(409, 'RECEIPT_REQUIRED', 'Use a confirmed purchase receipt to add stock');
    }

    const updated = await updateDashboardInventoryItem(
      {
        id,
        costPricePaise:
          typeof body.costPricePaise === 'number' ? body.costPricePaise : undefined,
        unitPricePaise:
          typeof body.unitPricePaise === 'number' ? body.unitPricePaise : undefined,
      },
      auth.session,
    );
    return NextResponse.json({ success: true, data: updated, error: null });
  } catch (err: unknown) {
    if (err instanceof WorkshopOperationError) {
      return NextResponse.json(
        { success: false, data: null, error: { code: err.code, message: err.message } },
        { status: err.status },
      );
    }
    return toApiErrorResponse(err, 'Failed to update inventory');
  }
}

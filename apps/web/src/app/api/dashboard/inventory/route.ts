import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  apiValidationError,
  collectFieldError,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
} from '@/lib/validation';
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
  const nameRes = validateMeaningfulText(body.name, {
    labelEn: 'Part description',
    minLen: 2,
    maxLen: 120,
    minLetters: 1,
  });
  const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 60) : 'Filters';
  const qtyRes = validateIntegerInput(
    body.quantityInStock === undefined || body.quantityInStock === '' ? 0 : body.quantityInStock,
    { labelEn: 'Initial stock quantity', min: 0, max: 0, required: false },
  );
  const reorderRes = validateIntegerInput(
    body.reorderLevel === undefined || body.reorderLevel === '' ? 5 : body.reorderLevel,
    { labelEn: 'Reorder level', min: 1, max: 100000, required: false },
  );
  const rawSell = body.unitPricePaise;
  const rawCost = body.costPricePaise === undefined ? 0 : body.costPricePaise;
  const supplierRaw = typeof body.supplier === 'string' && body.supplier.trim() ? body.supplier : 'Primary Vendor';
  const supplierRes = validateMeaningfulName(supplierRaw, {
    labelEn: 'Supplier name',
    minLen: 2,
    maxLen: 120,
  });
  const shelfLocation = typeof body.shelfLocation === 'string' && body.shelfLocation.trim()
    ? body.shelfLocation.trim().slice(0, 60)
    : 'Rack A-1';

  const fieldErrors: Record<string, string> = {};
  if (!partNumber || partNumber.length > 60 || !/^[A-Z0-9._\-/]+$/.test(partNumber)) {
    fieldErrors.partNumber = 'Enter a valid alphanumeric part number / SKU (no spaces).';
  }
  collectFieldError(fieldErrors, 'name', nameRes);
  collectFieldError(fieldErrors, 'quantityInStock', qtyRes);
  collectFieldError(fieldErrors, 'reorderLevel', reorderRes);
  collectFieldError(fieldErrors, 'supplier', supplierRes);
  if (typeof rawSell !== 'number' || !Number.isSafeInteger(rawSell) || rawSell <= 0 || rawSell > 100000000) {
    fieldErrors.unitPricePaise = 'Customer selling price must be greater than ₹0.';
  }
  if (typeof rawCost !== 'number' || !Number.isSafeInteger(rawCost) || rawCost < 0 || rawCost > 100000000) {
    fieldErrors.costPricePaise = 'Purchase cost cannot be negative.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const quantityInStock = qtyRes.value;
  const reorderLevel = reorderRes.value;
  const unitPricePaise = rawSell as number;
  const costPricePaise = rawCost as number;
  const name = nameRes.value;
  const supplier = supplierRes.value;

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

      const qtyRes = validateIntegerInput(body.quantity, {
        labelEn: 'Consume quantity',
        min: 1,
        max: 10000,
        required: true,
      });
      if (!qtyRes.valid) {
        return apiValidationError({ quantity: qtyRes.error || 'Enter a valid quantity.' });
      }
      const qty = qtyRes.value;
      const jobCardNumber =
        typeof body.jobCardNumber === 'string' && body.jobCardNumber.trim()
          ? body.jobCardNumber.trim()
          : '';
      if (!jobCardNumber) {
        return apiValidationError({ jobCardNumber: 'Job card number is required to issue stock.' });
      }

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

    const patchErrors: Record<string, string> = {};
    if (body.costPricePaise !== undefined) {
      if (typeof body.costPricePaise !== 'number' || !Number.isSafeInteger(body.costPricePaise) || body.costPricePaise < 0 || body.costPricePaise > 100000000) {
        patchErrors.costPricePaise = 'Purchase cost cannot be negative.';
      }
    }
    if (body.unitPricePaise !== undefined) {
      if (typeof body.unitPricePaise !== 'number' || !Number.isSafeInteger(body.unitPricePaise) || body.unitPricePaise <= 0 || body.unitPricePaise > 100000000) {
        patchErrors.unitPricePaise = 'Customer selling price must be greater than ₹0.';
      }
    }
    if (Object.keys(patchErrors).length > 0) {
      return apiValidationError(patchErrors);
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

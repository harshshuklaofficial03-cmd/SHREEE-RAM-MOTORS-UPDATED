import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopExpenseDto } from '@/lib/domain-types';
import {
  createDashboardExpense,
  listDashboardExpenses,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

const ALLOWED_CATEGORIES = new Set<WorkshopExpenseDto['category']>([
  'Workshop Rent',
  'Electricity & Utilities',
  'Equipment Maintenance',
  'Consumables & Shop Supplies',
  'Supplier Payments',
  'Staff Salaries',
  'Vendor Invoices',
  'Staff Welfare',
]);

/**
 * Strictly Admin (OWNER) only — covers workshop expenses, supplier payments, and staff salaries.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FINANCE_PROFITABILITY_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    const categoryFilter = searchParams.get('category');
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardExpenses(categoryFilter, { page, limit });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load expenses');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FINANCE_PROFITABILITY_READ);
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

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const category =
    typeof body.category === 'string' &&
    ALLOWED_CATEGORIES.has(body.category as WorkshopExpenseDto['category'])
      ? (body.category as WorkshopExpenseDto['category'])
      : 'Consumables & Shop Supplies';
  const amountPaise = Math.max(0, Math.round(Number(body.amountPaise) || 0));
  const vendorOrRecipient =
    typeof body.vendorOrRecipient === 'string' ? body.vendorOrRecipient.trim() : '';
  const invoiceOrReceiptRef =
    typeof body.invoiceOrReceiptRef === 'string' && body.invoiceOrReceiptRef.trim()
      ? body.invoiceOrReceiptRef.trim()
      : `EXP-${Date.now().toString().slice(-6)}`;
  const date =
    typeof body.date === 'string' && body.date.trim()
      ? body.date.trim()
      : new Date().toISOString().slice(0, 10);

  if (!title || amountPaise <= 0 || !vendorOrRecipient) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Title, vendor/recipient, and positive amount are required',
        },
      },
      { status: 400 },
    );
  }

  try {
    const created = await createDashboardExpense(
      {
        title,
        category,
        amountPaise,
        vendorOrRecipient,
        invoiceOrReceiptRef,
        date,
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
    return toApiErrorResponse(err, 'Failed to record expense');
  }
}

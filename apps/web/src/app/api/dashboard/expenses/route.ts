import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopExpenseDto } from '@/lib/domain-types';
import {
  apiValidationError,
  collectFieldError,
  getTodayIstDate,
  validateIsoCalendarDate,
  validateMeaningfulName,
  validateMeaningfulText,
} from '@/lib/validation';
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

  const titleRes = validateMeaningfulText(body.title, {
    labelEn: 'Expense title',
    minLen: 2,
    maxLen: 120,
    minLetters: 2,
  });
  const vendorRes = validateMeaningfulName(body.vendorOrRecipient, {
    labelEn: 'Vendor or recipient',
    minLen: 2,
    maxLen: 120,
  });
  const rawCategory =
    typeof body.category === 'string' && body.category.trim()
      ? body.category.trim()
      : 'Consumables & Shop Supplies';
  const rawAmount = body.amountPaise;
  const rawDate =
    typeof body.date === 'string' && body.date.trim() ? body.date.trim() : getTodayIstDate();
  const dateRes = validateIsoCalendarDate(rawDate, { labelEn: 'Expense date', required: true });

  const fieldErrors: Record<string, string> = {};
  collectFieldError(fieldErrors, 'title', titleRes);
  collectFieldError(fieldErrors, 'vendorOrRecipient', vendorRes);
  collectFieldError(fieldErrors, 'date', dateRes);
  if (!ALLOWED_CATEGORIES.has(rawCategory as WorkshopExpenseDto['category'])) {
    fieldErrors.category = 'Select a valid expense category.';
  }
  if (typeof rawAmount !== 'number' || !Number.isSafeInteger(rawAmount) || rawAmount <= 0 || rawAmount > 100000000) {
    fieldErrors.amountPaise = 'Expense amount must be greater than ₹0.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return apiValidationError(fieldErrors);
  }

  const title = titleRes.value;
  const category = rawCategory as WorkshopExpenseDto['category'];
  const amountPaise = rawAmount as number;
  const vendorOrRecipient = vendorRes.value;
  const invoiceOrReceiptRef =
    typeof body.invoiceOrReceiptRef === 'string' && body.invoiceOrReceiptRef.trim()
      ? body.invoiceOrReceiptRef.trim().slice(0, 80)
      : `EXP-${Date.now().toString().slice(-6)}`;
  const date = dateRes.value;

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

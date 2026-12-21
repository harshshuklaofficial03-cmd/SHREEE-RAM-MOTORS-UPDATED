import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import type { WorkshopPaymentDto } from '@/lib/domain-types';
import {
  listDashboardPayments,
  recordDashboardPayment,
  WorkshopOperationError,
} from '@/lib/services/workshop-data';

const ALLOWED_METHODS = new Set<WorkshopPaymentDto['paymentMethod']>([
  'UPI',
  'CASH',
  'CARD',
  'NET_BANKING',
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.PAYMENTS_COLLECT);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const searchParams = new URL(request.url).searchParams;
    const page = Number(searchParams.get('page')) || undefined;
    const limit = Number(searchParams.get('limit')) || undefined;
    const data = await listDashboardPayments({ page, limit });
    return NextResponse.json({
      success: true,
      data,
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to load payments');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.PAYMENTS_COLLECT);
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

  const invoiceNumber =
    typeof body.invoiceNumber === 'string' ? body.invoiceNumber.trim().toUpperCase() : '';
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const amountPaise = Math.max(0, Math.round(Number(body.amountPaise) || 0));
  const methodRaw = typeof body.paymentMethod === 'string' ? body.paymentMethod.toUpperCase() : 'UPI';
  const paymentMethod = ALLOWED_METHODS.has(methodRaw as WorkshopPaymentDto['paymentMethod'])
    ? (methodRaw as WorkshopPaymentDto['paymentMethod'])
    : 'UPI';
  const transactionReference =
    typeof body.transactionReference === 'string' && body.transactionReference.trim()
      ? body.transactionReference.trim()
      : `${paymentMethod}-${Date.now().toString().slice(-6)}`;

  if (!invoiceNumber || !customerName || amountPaise <= 0) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Invoice number, customer name, and valid amount are required',
        },
      },
      { status: 400 },
    );
  }

  try {
    const created = await recordDashboardPayment(
      {
        invoiceNumber,
        customerName,
        amountPaise,
        paymentMethod,
        transactionReference,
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
    return toApiErrorResponse(err, 'Failed to record payment');
  }
}

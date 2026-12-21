import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { createDashboardInvoice, createInvoiceShare, getInvoiceDetail, listDashboardInvoices,
  listInvoiceJobCards, rejectPendingInvoiceDiscount, WorkshopOperationError } from '@/lib/services/workshop-data';

function failure(error: unknown) {
  return error instanceof WorkshopOperationError
    ? NextResponse.json({ success: false, error: { code: error.code, message: error.message } }, { status: error.status })
    : toApiErrorResponse(error, 'Invoice request failed');
}

function success(data: unknown, status = 200) {
  return NextResponse.json({ success: true, data, error: null }, {
    status, headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const params = request.nextUrl.searchParams;
    if (params.has('eligible')) return success(await listInvoiceJobCards());
    if (params.has('id')) return success(await getInvoiceDetail(params.get('id') || ''));
    return success(await listDashboardInvoices(params.get('status') || undefined, {
      page: Number(params.get('page')) || undefined, limit: Number(params.get('limit')) || undefined,
    }));
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const number = typeof body?.jobCardNumber === 'string' && body.jobCardNumber.trim();
  if (!number) return failure(new WorkshopOperationError(400, 'JOB_CARD_REQUIRED', 'Choose a job card'));
  try {
    return success(await createDashboardInvoice(number, auth.session), 201);
  } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.INVOICES_GENERATE);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (typeof body?.id !== 'string') return failure(new WorkshopOperationError(400, 'INVALID_ID', 'Invoice ID required'));
  try {
    if (body.action === 'SHARE') return success({ token: await createInvoiceShare(body.id) });
    if (body.action === 'REJECT_DISCOUNT' || body.action === 'APPROVE_DISCOUNT') {
      const admin = await requireAuth(['OWNER'], PERMISSIONS.DISCOUNT_APPROVE);
      if ('errorResponse' in admin) return admin.errorResponse;
      return success(body.action === 'REJECT_DISCOUNT'
        ? await rejectPendingInvoiceDiscount(body.id, admin.session)
        : (await createDashboardInvoice('', admin.session, body.id)).invoice);
    }
    if (body.action === 'ISSUE_DRAFT') return success(await createDashboardInvoice('', auth.session, body.id));
    return failure(new WorkshopOperationError(400, 'INVALID_ACTION', 'Unsupported invoice action'));
  } catch (error) { return failure(error); }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import {
  approveAndLockPayroll,
  calculatePayrollRun,
  getPayrollOverview,
  issueSalaryAdvance,
  PayrollError,
  recordPayrollPayment,
  saveSalaryProfile,
  updatePayrollEntry,
} from '@/lib/services/payroll';

function handleError(error: unknown) {
  if (error instanceof PayrollError) {
    return NextResponse.json(
      { success: false, data: null, error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  return toApiErrorResponse(error, 'Payroll request failed');
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.STAFF_SALARIES_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;
  try {
    const { searchParams } = new URL(request.url);
    const data = await getPayrollOverview(searchParams.get('month') || undefined);
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.STAFF_SALARIES_MANAGE);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return handleError(new PayrollError(400, 'INVALID_JSON', 'Invalid payroll payload'));
  }

  try {
    const action = body.action;
    if (action === 'saveProfile') {
      const data = await saveSalaryProfile(body, auth.session);
      return NextResponse.json({ success: true, data });
    }
    if (action === 'issueAdvance') {
      const data = await issueSalaryAdvance(body, auth.session);
      return NextResponse.json({ success: true, data });
    }
    if (action === 'calculate') {
      const data = await calculatePayrollRun(body.month, auth.session);
      return NextResponse.json({ success: true, data });
    }
    if (action === 'adjustEntry') {
      const data = await updatePayrollEntry(body.month, body.employeeId, body);
      return NextResponse.json({ success: true, data });
    }
    if (action === 'approve' || action === 'lock') {
      const data = await approveAndLockPayroll(body.month, action === 'lock', auth.session);
      return NextResponse.json({ success: true, data });
    }
    if (action === 'pay') {
      const data = await recordPayrollPayment(body.month, body.employeeId, body, auth.session);
      return NextResponse.json({ success: true, data });
    }
    return handleError(new PayrollError(400, 'UNKNOWN_ACTION', 'Unknown payroll action'));
  } catch (error) {
    return handleError(error);
  }
}

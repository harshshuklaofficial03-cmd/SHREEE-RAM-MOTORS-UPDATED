import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { getDashboardReportsData } from '@/lib/services/workshop-data';

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER', 'SUPERVISOR'], PERMISSIONS.REPORTS_DAILY_OPS_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  const url = new URL(request.url);
  const requestedScope = url.searchParams.get('scope');
  const exportFormat = url.searchParams.get('export');
  const { session } = auth;

  // Enforce strict server boundary: Managers CANNOT request financial/P&L scope or financial CSV exports
  if (
    session.role !== 'OWNER' &&
    (requestedScope === 'financial' ||
      requestedScope === 'profitability' ||
      requestedScope === 'full' ||
      exportFormat === 'financial_csv')
  ) {
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: {
          code: 'FORBIDDEN',
          message:
            'Financial profitability, salary, supplier payment, and margin exports are restricted to Admin (Owner).',
        },
      },
      { status: 403 },
    );
  }

  try {
    const preset = url.searchParams.get('preset') || undefined;
    const from = url.searchParams.get('from') || undefined;
    const to = url.searchParams.get('to') || undefined;
    const { dailyOps, financial, profitability } = await getDashboardReportsData(session.role, {
      preset,
      from,
      to,
    });

    if (session.role !== 'OWNER' || !financial) {
      return NextResponse.json({
        success: true,
        data: {
          roleScope: 'MANAGER',
          dailyOps,
        },
        error: null,
      });
    }

    if (exportFormat === 'financial_csv') {
      const csvRows = [
        ['Metric', 'Amount (INR)'],
        ['Total Invoiced Revenue', (financial.totalInvoicedPaise / 100).toFixed(2)],
        ['Collected Paid Revenue', (financial.paidRevenuePaise / 100).toFixed(2)],
        ['Total Operating Expenses', (financial.totalExpensesPaise / 100).toFixed(2)],
        ['Supplier Payments', (financial.supplierPaymentsPaise / 100).toFixed(2)],
        ['Staff Salaries & Payroll', (financial.salariesPaise / 100).toFixed(2)],
        ['Net Operating Profit', (financial.netOperatingProfitPaise / 100).toFixed(2)],
        ['Inventory Cost Value', (financial.inventoryCostValuePaise / 100).toFixed(2)],
        ['Inventory Retail Value', (financial.inventoryRetailValuePaise / 100).toFixed(2)],
      ]
        .map((r) => r.join(','))
        .join('\n');

      return new NextResponse(csvRows, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="shree-ram-motors-financial-report.csv"',
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        roleScope: 'ADMIN',
        dailyOps,
        financial,
        profitability,
      },
      error: null,
    });
  } catch (err: unknown) {
    return toApiErrorResponse(err, 'Failed to generate workshop report');
  }
}

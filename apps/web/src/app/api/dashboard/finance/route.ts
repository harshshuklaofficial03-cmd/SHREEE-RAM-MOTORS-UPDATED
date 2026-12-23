import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { toApiErrorResponse } from '@/lib/db/mongodb';
import { closeDailyCashbook, getFinanceOverview } from '@/lib/services/finance';

function csvCell(v: string | number) {
  const raw = String(v ?? '');
  const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsvResponse(rows: Array<Array<string | number>>, filename: string) {
  const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\n');
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FINANCE_PROFITABILITY_READ);
  if ('errorResponse' in auth) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || undefined;
    const month = searchParams.get('month') || undefined;
    const exp = searchParams.get('export');
    const data = await getFinanceOverview(date, month);

    if (exp === 'cashbook') {
      const rows = [
        ['Date', 'Type', 'Source', 'Method', 'Amount (INR)', 'Reference'],
        ...data.cashbook.entries.map((e) => [
          e.date,
          e.type,
          e.source,
          e.method,
          (e.amountPaise / 100).toFixed(2),
          e.reference,
        ]),
      ];
      return toCsvResponse(rows, `srm-cashbook-${data.date}.csv`);
    }
    if (exp === 'gst_sales') {
      const rows = [
        ['Invoice #', 'Date', 'Customer', 'Taxable (INR)', 'GST (INR)', 'Total (INR)'],
        ...data.gstSalesRegister.map((r) => [
          r.invoiceNumber,
          r.date,
          r.customerName,
          (r.taxablePaise / 100).toFixed(2),
          (r.gstPaise / 100).toFixed(2),
          (r.totalPaise / 100).toFixed(2),
        ]),
      ];
      return toCsvResponse(rows, `srm-gst-sales-${data.month}.csv`);
    }
    if (exp === 'gst_purchase') {
      const rows = [
        ['Purchase #', 'Supplier Inv #', 'Supplier', 'GSTIN', 'Date', 'Taxable (INR)', 'GST (INR)', 'Total (INR)'],
        ...data.gstPurchaseRegister.map((r) => [
          r.purchaseNumber,
          r.supplierInvoiceNumber,
          r.supplierName,
          r.supplierGstin,
          r.date,
          (r.taxablePaise / 100).toFixed(2),
          (r.gstPaise / 100).toFixed(2),
          (r.totalPaise / 100).toFixed(2),
        ]),
      ];
      return toCsvResponse(rows, `srm-gst-purchase-${data.month}.csv`);
    }
    if (exp === 'udhaar') {
      const rows = [
        ['Invoice #', 'Customer', 'Phone', 'Total (INR)', 'Paid (INR)', 'Balance Due (INR)'],
        ...data.udhaar.map((u) => [
          u.invoiceNumber,
          u.customerName,
          u.customerPhone,
          (u.totalPaise / 100).toFixed(2),
          (u.paidPaise / 100).toFixed(2),
          (u.balancePaise / 100).toFixed(2),
        ]),
      ];
      return toCsvResponse(rows, `srm-customer-udhaar.csv`);
    }
    if (exp === 'supplier_dues') {
      const rows = [
        ['Purchase #', 'Supplier', 'Supplier Inv #', 'Total (INR)', 'Paid (INR)', 'Balance Due (INR)'],
        ...data.supplierDues.map((s) => [
          s.purchaseNumber,
          s.supplierName,
          s.supplierInvoiceNumber,
          (s.totalPaise / 100).toFixed(2),
          (s.paidPaise / 100).toFixed(2),
          (s.balancePaise / 100).toFixed(2),
        ]),
      ];
      return toCsvResponse(rows, `srm-supplier-dues.csv`);
    }
    if (exp === 'pnl') {
      const p = data.pnl;
      const rows = [
        ['Month', 'Metric', 'Amount (INR)'],
        [p.month, 'Invoiced Revenue (Ex-GST)', (p.invoicedRevenueExGstPaise / 100).toFixed(2)],
        [p.month, 'Cost of Goods Sold (COGS)', (p.cogsPaise / 100).toFixed(2)],
        [p.month, 'Gross Profit', (p.grossProfitPaise / 100).toFixed(2)],
        [p.month, 'Remaining Inventory Valuation', (p.inventoryValuePaise / 100).toFixed(2)],
        [p.month, 'Collected Payments', (p.collectedPaymentsPaise / 100).toFixed(2)],
        [p.month, 'Operating Expenses (incl. Salaries)', (p.operatingExpensesPaise / 100).toFixed(2)],
        [p.month, 'Salaries Paid', (p.salariesPaidPaise / 100).toFixed(2)],
        [p.month, 'Supplier Purchases (Info Only — Not Deducted)', (p.purchasesTotalPaise / 100).toFixed(2)],
        [p.month, 'Net Profit', (p.netProfitPaise / 100).toFixed(2)],
      ];
      return toCsvResponse(rows, `srm-pnl-${p.month}.csv`);
    }

    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return toApiErrorResponse(err, 'Failed to load financial ledger');
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(['OWNER'], PERMISSIONS.FINANCE_PROFITABILITY_READ);
  if ('errorResponse' in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || !body.date) {
    return NextResponse.json(
      { success: false, data: null, error: { code: 'VALIDATION_FAILED', message: 'Valid closing payload required' } },
      { status: 400 },
    );
  }
  try {
    const data = await closeDailyCashbook(body, auth.session);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return toApiErrorResponse(err, 'Failed to close daily cashbook');
  }
}

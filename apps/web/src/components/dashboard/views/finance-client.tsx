'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface FinanceData {
  date: string;
  month: string;
  cashbook: {
    openingCashPaise: number;
    cashInPaise: number;
    cashOutPaise: number;
    expectedClosingCashPaise: number;
    bankUpiInPaise: number;
    bankUpiOutPaise: number;
    closed: {
      actualCountedCashPaise: number;
      variancePaise: number;
      notes: string;
      closedAt: string;
    } | null;
    entries: Array<{
      date: string;
      type: 'IN' | 'OUT';
      source: string;
      method: string;
      amountPaise: number;
      reference: string;
    }>;
  };
  udhaar: Array<{
    invoiceNumber: string;
    customerName: string;
    customerPhone: string;
    totalPaise: number;
    paidPaise: number;
    balancePaise: number;
  }>;
  supplierDues: Array<{
    purchaseNumber: string;
    supplierName: string;
    supplierInvoiceNumber: string;
    totalPaise: number;
    paidPaise: number;
    balancePaise: number;
  }>;
  pnl: {
    month: string;
    invoicedRevenueExGstPaise: number;
    cogsPaise: number;
    grossProfitPaise: number;
    inventoryValuePaise: number;
    collectedPaymentsPaise: number;
    operatingExpensesPaise: number;
    salariesPaidPaise: number;
    purchasesTotalPaise: number;
    netProfitPaise: number;
  };
  gstSalesRegister: Array<{
    invoiceNumber: string;
    date: string;
    customerName: string;
    taxablePaise: number;
    gstPaise: number;
    totalPaise: number;
  }>;
  gstPurchaseRegister: Array<{
    purchaseNumber: string;
    supplierInvoiceNumber: string;
    supplierName: string;
    supplierGstin: string;
    date: string;
    taxablePaise: number;
    gstPaise: number;
    totalPaise: number;
  }>;
}

const inr = (paise: number) => `₹${(paise / 100).toFixed(2)}`;

export function FinanceClient() {
  const [date, setDate] = useState('');
  const [month, setMonth] = useState('');
  const [data, setData] = useState<FinanceData | null>(null);
  const [countedCash, setCountedCash] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (d?: string, m?: string) => {
    const params = new URLSearchParams();
    if (d) params.set('date', d);
    if (m) params.set('month', m);
    const res = await fetch(`/api/dashboard/finance?${params.toString()}`, { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message || 'Failed to load financial ledgers');
      return;
    }
    setData(json.data);
    setDate(json.data.date);
    setMonth(json.data.month);
    setCountedCash(String((json.data.cashbook.expectedClosingCashPaise / 100).toFixed(2)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCloseCashbook() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          actualCountedCashPaise: Math.round(Number(countedCash || 0) * 100),
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Failed to close daily cashbook');
      setNotice('Daily cashbook closed and reconciled.');
      await load(date, month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close daily cashbook');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Financial Ledgers &amp; Daily Closing (Admin Only)</h1>
          <p className="text-sm text-slate-500">
            Digital cashbook, customer udhaar, supplier dues, monthly P&amp;L, GST registers, and Excel-compatible CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); load(e.target.value, e.target.value.slice(0, 7)); }} />
          <Input type="month" value={month} onChange={(e) => { setMonth(e.target.value); load(date, e.target.value); }} />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-slate-500">Opening Cash ({data.date})</p>
              <p className="text-lg font-bold">{inr(data.cashbook.openingCashPaise)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Cash In / Out</p>
              <p className="text-lg font-bold text-emerald-700">+{inr(data.cashbook.cashInPaise)}</p>
              <p className="text-xs text-red-600">-{inr(data.cashbook.cashOutPaise)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Expected Closing Cash</p>
              <p className="text-lg font-bold">{inr(data.cashbook.expectedClosingCashPaise)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Bank / UPI In &amp; Out</p>
              <p className="text-lg font-bold text-slate-900">+{inr(data.cashbook.bankUpiInPaise)}</p>
              <p className="text-xs text-slate-600">-{inr(data.cashbook.bankUpiOutPaise)}</p>
            </Card>
          </div>

          <Card className="flex flex-wrap items-end gap-3 p-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Actual Counted Cash (₹)</label>
              <Input type="number" step="0.01" value={countedCash} onChange={(e) => setCountedCash(e.target.value)} />
            </div>
            <div className="min-w-[200px] flex-1">
              <label className="block text-xs font-medium text-slate-700">Closing Notes</label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Drawer count verified" />
            </div>
            <Button variant="accent" disabled={busy} onClick={handleCloseCashbook}>
              {data.cashbook.closed ? 'Update Daily Closing' : 'Close Daily Cashbook'}
            </Button>
            {data.cashbook.closed && (
              <p className="w-full text-xs text-slate-600">
                Closed: Counted {inr(data.cashbook.closed.actualCountedCashPaise)} · Variance {inr(data.cashbook.closed.variancePaise)}
              </p>
            )}
          </Card>

          <Card className="space-y-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Accountant CSV / Excel Exports</h2>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=cashbook`}>Cashbook CSV</Button>
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=pnl`}>Monthly P&amp;L CSV</Button>
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=gst_sales`}>GST Sales CSV</Button>
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=gst_purchase`}>GST Purchase CSV</Button>
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=udhaar`}>Customer Udhaar CSV</Button>
                <Button variant="outline" href={`/api/dashboard/finance?date=${encodeURIComponent(date)}&month=${encodeURIComponent(month)}&export=supplier_dues`}>Supplier Dues CSV</Button>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="mb-2 font-semibold text-slate-900">Monthly P&amp;L ({data.pnl.month})</h2>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between"><dt>Invoiced Revenue (Ex-GST)</dt><dd className="font-medium">{inr(data.pnl.invoicedRevenueExGstPaise)}</dd></div>
                <div className="flex justify-between"><dt>Cost of Goods Sold (COGS)</dt><dd className="text-red-600">-{inr(data.pnl.cogsPaise)}</dd></div>
                <div className="flex justify-between font-medium"><dt>Gross Profit</dt><dd>{inr(data.pnl.grossProfitPaise)}</dd></div>
                <div className="flex justify-between"><dt>Operating Expenses (incl. Salaries)</dt><dd className="text-red-600">-{inr(data.pnl.operatingExpensesPaise)}</dd></div>
                <div className="flex justify-between border-t pt-1 font-bold"><dt>Net Profit</dt><dd>{inr(data.pnl.netProfitPaise)}</dd></div>
                <div className="flex justify-between text-xs text-slate-500 pt-1"><dt>Remaining Inventory Valuation</dt><dd>{inr(data.pnl.inventoryValuePaise)}</dd></div>
              </dl>
            </Card>

            <Card className="p-4">
              <h2 className="mb-2 font-semibold text-slate-900">Outstanding Ledgers</h2>
              <p className="text-sm">Customer Udhaar Invoices: <strong>{data.udhaar.length}</strong> ({inr(data.udhaar.reduce((s, u) => s + u.balancePaise, 0))})</p>
              <p className="text-sm">Supplier Due Bills: <strong>{data.supplierDues.length}</strong> ({inr(data.supplierDues.reduce((s, d) => s + d.balancePaise, 0))})</p>
              <p className="mt-2 text-xs text-slate-500">GST Sales Entries ({data.month}): {data.gstSalesRegister.length} · GST Purchase Entries: {data.gstPurchaseRegister.length}</p>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

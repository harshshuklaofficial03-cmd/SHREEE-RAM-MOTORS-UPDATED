'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Download, IndianRupee, TrendingUp, Wrench } from 'lucide-react';
import { DashboardPageHeader, KpiCard } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPaise } from '@/lib/utils';
import type {
  AdminFinancialReportDto,
  ManagerDailyOpsReportDto,
} from '@/lib/auth/redaction';

interface ReportsResponse {
  roleScope: 'ADMIN' | 'MANAGER';
  dailyOps: ManagerDailyOpsReportDto;
  financial?: AdminFinancialReportDto;
}

export function ReportsClient() {
  const { isAdmin } = useRole();
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/dashboard/reports', { cache: 'no-store' });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.success) {
          setError(json.error?.message || 'Unable to load reports');
        } else {
          setReport(json.data);
        }
      } catch {
        if (active) setError('Network error while loading reports');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-[#64748B]">Loading workshop reports...</div>
    );
  }

  if (error || !report) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
        {error || 'Report data unavailable.'}
      </div>
    );
  }

  const { dailyOps, financial } = report;

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title={isAdmin ? 'Business Reports, P&L & Exports' : 'Daily Operational Floor Report'}
        description={
          isAdmin
            ? 'Profitability statement, supplier & salary cost ratios, stock cost valuation, and operational throughput.'
            : 'Daily service bay throughput, job card stages, and spare parts stock status (financial profitability hidden).'
        }
        badge={
          <Badge variant={isAdmin ? 'orange' : 'info'}>
            {isAdmin ? 'Full Financial + Ops' : 'Daily Ops Only'}
          </Badge>
        }
        actions={
          isAdmin ? (
            <Button
              href="/api/dashboard/reports?export=financial_csv"
              external
              variant="accent"
              size="sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Export P&amp;L CSV
            </Button>
          ) : undefined
        }
      />

      {/* ADMIN CONFIDENTIAL FINANCIAL P&L SECTION */}
      {isAdmin && financial && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Total Invoiced Revenue"
              value={formatPaise(financial.totalInvoicedPaise)}
              hint={`Paid collections: ${formatPaise(financial.paidRevenuePaise)}`}
              icon={IndianRupee}
              tone="success"
            />
            <KpiCard
              label="Operating & Payroll Outflow"
              value={formatPaise(financial.totalExpensesPaise)}
              hint={`Suppliers: ${formatPaise(financial.supplierPaymentsPaise)}`}
              tone="warning"
            />
            <KpiCard
              label="Net Operating Profit"
              value={formatPaise(financial.netOperatingProfitPaise)}
              icon={TrendingUp}
              tone={financial.netOperatingProfitPaise >= 0 ? 'accent' : 'danger'}
            />
            <KpiCard
              label="Inventory Stock Cost Value"
              value={formatPaise(financial.inventoryCostValuePaise)}
              hint={`Retail value: ${formatPaise(financial.inventoryRetailValuePaise)}`}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Outflow &amp; Expense Breakdown</CardTitle>
                <CardDescription>Share across supplier payments, staff salaries, and overhead</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {financial.expenseByCategory.map((row) => (
                  <div key={row.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#1E293B]">{row.category}</span>
                      <span className="font-semibold tabular-nums text-[#0F172A]">
                        {formatPaise(row.amountPaise)} ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full bg-[#EA580C] rounded-full"
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Invoice Status Ledger</CardTitle>
                <CardDescription>Breakdown of billing statuses across all job cards</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-[#E2E8F0]">
                {financial.invoiceStatusSummary.map((st) => (
                  <div key={st.status} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Badge variant={st.status === 'PAID' ? 'success' : 'outline'}>
                        {st.status}
                      </Badge>
                      <span className="text-[#64748B]">{st.count} invoices</span>
                    </div>
                    <span className="font-bold tabular-nums text-[#0F172A]">
                      {formatPaise(st.totalPaise)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* DAILY OPERATIONAL METRICS (VISIBLE TO MANAGER + ADMIN) */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Bookings on Schedule"
            value={dailyOps.todaysBookingsCount}
            hint={`${dailyOps.pendingBookingsCount} awaiting confirmation`}
            icon={BarChart3}
          />
          <KpiCard
            label="Active Floor Jobs"
            value={dailyOps.activeJobCardsCount}
            hint={`${dailyOps.qualityCheckCount} QC • ${dailyOps.readyForDeliveryCount} Delivery`}
            icon={Wrench}
          />
          <KpiCard
            label="Parts Needing Reorder"
            value={dailyOps.lowStockPartsCount + dailyOps.outOfStockPartsCount}
            hint={`${dailyOps.outOfStockPartsCount} out of stock`}
            tone={dailyOps.outOfStockPartsCount > 0 ? 'warning' : 'success'}
          />
          <KpiCard
            label="Payments Settled Count"
            value={dailyOps.paymentsCollectedTodayCount}
            hint="Successful counter receipts logged"
            tone="success"
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Job Cards by Workshop Stage</CardTitle>
            <CardDescription>Snapshot date: {dailyOps.date}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {dailyOps.jobCardsByStatus.map((row) => (
              <div key={row.status} className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1E293B]">{row.status.replace(/_/g, ' ')}</span>
                <Badge variant="outline">{row.count} vehicles</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

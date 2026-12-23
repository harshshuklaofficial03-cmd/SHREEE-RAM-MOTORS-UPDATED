'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, IndianRupee, TrendingUp, Wrench } from 'lucide-react';
import { DashboardPageHeader, KpiCard } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatPaise } from '@/lib/utils';
import type {
  AdminFinancialReportDto,
  ManagerDailyOpsReportDto,
} from '@/lib/auth/redaction';
import type {
  AdminProfitabilityReportDto,
  InvoiceProfitRowDto,
} from '@/lib/domain-types';

interface ReportsResponse {
  roleScope: 'ADMIN' | 'MANAGER';
  dailyOps: ManagerDailyOpsReportDto;
  financial?: AdminFinancialReportDto;
  profitability?: AdminProfitabilityReportDto;
}

export function ReportsClient() {
  const { isAdmin } = useRole();
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preset, setPreset] = useState<'daily' | 'yesterday' | 'weekly' | 'monthly' | 'all' | 'custom'>('monthly');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedInvoiceRow, setSelectedInvoiceRow] = useState<InvoiceProfitRowDto | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (isAdmin) {
        params.set('preset', preset);
        if (preset === 'custom') {
          if (customFrom) params.set('from', customFrom);
          if (customTo) params.set('to', customTo);
        }
      }
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/dashboard/reports${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || 'Unable to load reports');
      } else {
        setReport(json.data);
      }
    } catch {
      setError('Network error while loading reports');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, preset, customFrom, customTo]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (loading && !report) {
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

  const { dailyOps, financial, profitability } = report;
  const visibleInvoiceRows = profitability
    ? selectedDate
      ? profitability.invoiceProfits.filter((r) => r.issueDate === selectedDate)
      : profitability.invoiceProfits
    : [];

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title={isAdmin ? 'Business Reports, P&L & Exports' : 'Daily Operational Floor Report'}
        description={
          isAdmin
            ? 'Job card-wise profitability, historical purchase cost snapshots, date-wise P&L, and operational throughput.'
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

      {/* ADMIN-ONLY JOB CARD & DATE-WISE PROFITABILITY ANALYTICS */}
      {isAdmin && profitability && (
        <section aria-label="Job card profitability analytics" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Job Card-Wise &amp; Date-Wise Profitability (Excl. GST)
              </h2>
              <p className="text-xs text-[#64748B]">
                Uses historical purchase cost snapshots, accounts for returns, and excludes cancelled/draft invoices.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['daily', 'Daily'],
                  ['yesterday', 'Yesterday'],
                  ['weekly', 'Weekly'],
                  ['monthly', 'Monthly'],
                  ['all', 'All Time'],
                  ['custom', 'Custom'],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={preset === key ? 'accent' : 'outline'}
                  onClick={() => {
                    setSelectedDate('');
                    setPreset(key);
                  }}
                >
                  {label}
                </Button>
              ))}
              {preset === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input
                    type="date"
                    aria-label="Profit report from date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                  <Input
                    type="date"
                    aria-label="Profit report to date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <KpiCard
              label="Parts Purchase Cost"
              value={formatPaise(profitability.totals.partsCostPaise)}
              hint={`${profitability.totals.incompleteCount} incomplete cost record(s)`}
            />
            <KpiCard
              label="Parts Selling (Excl. GST)"
              value={formatPaise(profitability.totals.partsSellingPaise)}
              hint="Net of returned quantities"
            />
            <KpiCard
              label="Labour Revenue"
              value={formatPaise(profitability.totals.labourRevenuePaise)}
              hint="Service & manual labour"
            />
            <KpiCard
              label="Discounts Given"
              value={formatPaise(profitability.totals.discountPaise)}
              hint={`Net rev: ${formatPaise(profitability.totals.netRevenueExclGstPaise)}`}
              tone="warning"
            />
            <KpiCard
              label="Confirmed Gross Profit"
              value={formatPaise(profitability.totals.confirmedGrossProfitPaise)}
              hint={
                profitability.totals.incompleteCount > 0
                  ? `Excludes ${profitability.totals.incompleteCount} incomplete-cost invoice(s)`
                  : `Across ${profitability.totals.invoicesCount} invoice(s)`
              }
              tone={profitability.totals.confirmedGrossProfitPaise >= 0 ? 'success' : 'danger'}
            />
          </div>

          {profitability.dateSummary.length > 0 && (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="text-sm">Date-Wise Profit Summary</CardTitle>
                  <CardDescription>Click a date row to filter invoices below</CardDescription>
                </div>
                {selectedDate && (
                  <Button size="sm" variant="outline" onClick={() => setSelectedDate('')}>
                    Show All Dates
                  </Button>
                )}
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Invoices</TableHead>
                    <TableHead className="text-right">Parts Cost</TableHead>
                    <TableHead className="text-right">Parts Selling</TableHead>
                    <TableHead className="text-right">Labour</TableHead>
                    <TableHead className="text-right">Discounts</TableHead>
                    <TableHead className="text-right">Gross Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {profitability.dateSummary.map((d) => (
                    <TableRow
                      key={d.date}
                      className={`cursor-pointer hover:bg-[#F8FAFC] ${selectedDate === d.date ? 'bg-[#FFF7ED]' : ''}`}
                      onClick={() => setSelectedDate((cur) => (cur === d.date ? '' : d.date))}
                    >
                      <TableCell className="font-mono text-xs font-semibold">{d.date}</TableCell>
                      <TableCell className="text-right tabular-nums">{d.invoicesCount}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPaise(d.partsCostPaise)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPaise(d.partsSellingPaise)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPaise(d.labourRevenuePaise)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPaise(d.discountPaise)}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatPaise(d.confirmedGrossProfitPaise)}
                        {d.incompleteCount > 0 && (
                          <Badge variant="warning" className="ml-1.5">
                            {d.incompleteCount} incomplete
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Job Card &amp; Invoice Profitability Breakdown
                {selectedDate ? ` (${selectedDate})` : ''}
              </CardTitle>
              <CardDescription>Click any invoice row to view line-level cost &amp; margin details</CardDescription>
            </CardHeader>
            {visibleInvoiceRows.length === 0 ? (
              <CardContent className="text-xs text-[#64748B]">
                No issued invoices found in this date range.
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice / Job Card</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer / Vehicle</TableHead>
                    <TableHead className="text-right">Parts Cost</TableHead>
                    <TableHead className="text-right">Parts Selling</TableHead>
                    <TableHead className="text-right">Labour</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Gross Profit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleInvoiceRows.map((row) => (
                    <TableRow
                      key={row.invoiceId}
                      className="cursor-pointer hover:bg-[#F8FAFC]"
                      onClick={() => setSelectedInvoiceRow(row)}
                    >
                      <TableCell>
                        <div className="font-mono text-xs font-bold text-[#0F172A]">{row.invoiceNumber}</div>
                        <div className="text-[11px] text-[#64748B]">{row.jobCardNumber}</div>
                      </TableCell>
                      <TableCell className="text-xs">{row.issueDate}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-[#0F172A]">{row.customerName}</div>
                        <div className="text-[11px] text-[#64748B]">{row.registrationNumber}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {formatPaise(row.partsCostPaise)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {formatPaise(row.partsSellingPaise)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {formatPaise(row.labourRevenuePaise)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-xs">
                        {formatPaise(row.discountPaise)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-bold tabular-nums">
                        {row.hasIncompleteCost || row.grossProfitPaise === null ? (
                          <Badge variant="warning">Incomplete Cost</Badge>
                        ) : (
                          <span className={row.grossProfitPaise >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                            {formatPaise(row.grossProfitPaise)}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </section>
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

      {/* CLICKABLE LINE-ITEM PROFITABILITY BREAKDOWN MODAL */}
      {isAdmin && selectedInvoiceRow && (
        <Modal
          isOpen
          onClose={() => setSelectedInvoiceRow(null)}
          title={`Profitability Breakdown — ${selectedInvoiceRow.invoiceNumber}`}
          description={`${selectedInvoiceRow.jobCardNumber} · ${selectedInvoiceRow.customerName} (${selectedInvoiceRow.registrationNumber})`}
          maxWidth="2xl"
        >
          <div className="space-y-4 text-xs">
            {selectedInvoiceRow.hasIncompleteCost && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                <strong>Incomplete Cost Flag:</strong> {selectedInvoiceRow.missingCostItemsCount} part line(s) lack historical purchase cost snapshots. Missing costs are never treated as ₹0.
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Net Qty</TableHead>
                  <TableHead className="text-right">Selling (Excl. GST)</TableHead>
                  <TableHead className="text-right">Purchase Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedInvoiceRow.items.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      {item.description}
                      {item.returnedQuantity > 0 && (
                        <span className="ml-1 text-[11px] text-amber-700">
                          ({item.returnedQuantity} returned)
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.isLabor ? 'Labour' : item.customerSupplied ? 'Cust. Supplied' : 'Spare Part'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{item.netQuantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPaise(item.sellingTotalPaise)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.hasMissingCost || item.costTotalPaise === null ? (
                        <Badge variant="warning">Missing Cost</Badge>
                      ) : (
                        formatPaise(item.costTotalPaise)
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div>
                <span className="text-[#64748B] block">Net Revenue (Excl. GST)</span>
                <strong className="text-[#0F172A] tabular-nums">{formatPaise(selectedInvoiceRow.netRevenueExclGstPaise)}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Parts Purchase Cost</span>
                <strong className="text-[#0F172A] tabular-nums">{formatPaise(selectedInvoiceRow.partsCostPaise)}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Discount</span>
                <strong className="text-[#0F172A] tabular-nums">{formatPaise(selectedInvoiceRow.discountPaise)}</strong>
              </div>
              <div>
                <span className="text-[#64748B] block">Gross Profit</span>
                {selectedInvoiceRow.hasIncompleteCost || selectedInvoiceRow.grossProfitPaise === null ? (
                  <Badge variant="warning">Incomplete Cost</Badge>
                ) : (
                  <strong className={selectedInvoiceRow.grossProfitPaise >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                    {formatPaise(selectedInvoiceRow.grossProfitPaise)}
                  </strong>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

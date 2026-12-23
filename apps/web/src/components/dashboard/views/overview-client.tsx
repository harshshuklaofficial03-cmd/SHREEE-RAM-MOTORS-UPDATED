'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  IndianRupee,
  Package,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
  XCircle,
} from 'lucide-react';
import { DashboardPageHeader, KpiCard } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useRole } from '@/components/dashboard/role-context';
import { formatPaise } from '@/lib/utils';
import type {
  MockBooking,
  MockInvoice,
  MockJobCard,
  InternalMechanic,
} from '@/lib/mock-data';
import type { InventoryItemDto } from '@/lib/auth/redaction';
import type { AuditLogEntry } from '@/lib/services/workshop-store';

interface OverviewResponse {
  roleScope: 'ADMIN' | 'MANAGER';
  operations: {
    todaysBookingsCount: number;
    pendingBookingsCount: number;
    confirmedBookingsCount: number;
    activeJobCardsCount: number;
    qualityCheckCount: number;
    readyForDeliveryCount: number;
    pendingEstimatesCount: number;
    lowStockPartsCount: number;
    activeMechanicsCount: number;
    totalCustomersCount: number;
    totalVehiclesCount: number;
  };
  financial?: {
    totalInvoicedPaise: number;
    paidRevenuePaise: number;
    totalExpensesPaise: number;
    supplierPaymentsPaise: number;
    salariesPaise: number;
    netOperatingProfitPaise: number;
    inventoryCostValuePaise: number;
    inventoryRetailValuePaise: number;
    pendingPaymentsCount: number;
    pendingDiscountApprovalsCount: number;
  };
  periodStats?: {
    preset: string;
    fromDate: string;
    toDate: string;
    salesPaise: number;
    salesCount: number;
    collectionsPaise: number;
    collectionsCount: number;
    purchasesPaise: number;
    purchasesCount: number;
    expensesPaise: number;
    expensesCount: number;
    customerOutstandingPaise: number;
    unpaidInvoicesCount: number;
    supplierDuesPaise: number;
    supplierDues: Array<{ supplier: string; outstandingPaise: number }>;
  };
  pendingDiscountApprovals?: MockInvoice[];
  recentBookings?: MockBooking[];
  todaysBookings?: MockBooking[];
  activeJobCards: MockJobCard[];
  lowStockItems: InventoryItemDto[];
  mechanics: InternalMechanic[];
  recentAuditLogs?: AuditLogEntry[];
  discountPolicy: {
    managerMaxDiscountPercent: number;
    managerMaxDiscountPaise: number;
  };
}

export function OverviewClient() {
  const { isAdmin } = useRole();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [preset, setPreset] = useState<'today' | 'yesterday' | 'week' | 'month' | 'custom'>('today');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ preset });
      if (preset === 'custom') {
        if (customFrom) params.set('from', customFrom);
        if (customTo) params.set('to', customTo);
      }
      const res = await fetch(`/api/dashboard/overview?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error?.message || 'Unable to load workshop overview');
      } else {
        setData(json.data);
      }
    } catch {
      setError('Network error while loading dashboard overview');
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleDiscountDecision = async (
    invoiceId: string,
    action: 'APPROVE_DISCOUNT' | 'REJECT_DISCOUNT',
  ) => {
    setActionMsg('');
    const res = await fetch('/api/dashboard/invoices', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: invoiceId, action }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setActionMsg(
        action === 'APPROVE_DISCOUNT'
          ? `Approved requested discount on ${json.data.invoiceNumber}.`
          : `Rejected requested discount on ${json.data.invoiceNumber}.`,
      );
      loadOverview();
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const { operations, financial } = data;
  const bookingsList = data.recentBookings || data.todaysBookings || [];

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title={isAdmin ? 'Admin Business Overview' : 'Manager Daily Workshop Desk'}
        description={
          isAdmin
            ? 'Complete business profitability, cashflow governance, approvals, and live floor operations.'
            : 'Today’s bookings, walk-ins, digital job cards, technician bay assignments, and vehicle deliveries.'
        }
        badge={
          <Badge variant={isAdmin ? 'orange' : 'info'}>
            {isAdmin ? 'Owner Controls' : 'Daily Operations Only'}
          </Badge>
        }
        actions={
          isAdmin ? (
            <>
              <Button href="/dashboard/expenses" variant="outline" size="sm">
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                Expenses &amp; Payroll
              </Button>
              <Button href="/dashboard/team" variant="outline" size="sm">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Permissions
              </Button>
              <Button href="/dashboard/job-cards" variant="accent" size="sm">
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                Job Cards
              </Button>
            </>
          ) : (
            <>
              <Button href="/dashboard/bookings" variant="outline" size="sm">
                <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                Walk-In / Booking
              </Button>
              <Button href="/dashboard/payments" variant="outline" size="sm">
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                Collect Payment
              </Button>
              <Button href="/dashboard/job-cards" variant="accent" size="sm">
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                Open Job Card
              </Button>
            </>
          )
        }
      />

      {actionMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          {actionMsg}
        </div>
      )}

      {/* ADMIN-ONLY PERIODIC SALES, COLLECTIONS, PURCHASES, EXPENSES & OUTSTANDING */}
      {isAdmin && data.periodStats && (
        <section aria-label="Period business activity" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Period Summary ({data.periodStats.fromDate === data.periodStats.toDate
                  ? data.periodStats.fromDate
                  : `${data.periodStats.fromDate} to ${data.periodStats.toDate}`})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['today', 'Today'],
                  ['yesterday', 'Yesterday'],
                  ['week', 'This Week'],
                  ['month', 'This Month'],
                  ['custom', 'Custom'],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={preset === key ? 'accent' : 'outline'}
                  onClick={() => setPreset(key)}
                >
                  {label}
                </Button>
              ))}
              {preset === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5 ml-1">
                  <Input
                    type="date"
                    aria-label="From date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                  <Input
                    type="date"
                    aria-label="To date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-8 text-xs w-36"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Link href="/dashboard/invoices" className="block rounded-lg transition-shadow hover:shadow-md">
              <KpiCard
                label="Sales (Net)"
                value={formatPaise(data.periodStats.salesPaise)}
                hint={`${data.periodStats.salesCount} issued invoices`}
                icon={IndianRupee}
                tone="default"
              />
            </Link>
            <Link href="/dashboard/payments" className="block rounded-lg transition-shadow hover:shadow-md">
              <KpiCard
                label="Collections"
                value={formatPaise(data.periodStats.collectionsPaise)}
                hint={`${data.periodStats.collectionsCount} payments received`}
                icon={CreditCard}
                tone="success"
              />
            </Link>
            <Link href="/dashboard/inventory/purchases" className="block rounded-lg transition-shadow hover:shadow-md">
              <KpiCard
                label="Purchases"
                value={formatPaise(data.periodStats.purchasesPaise)}
                hint={`${data.periodStats.purchasesCount} stock receipts`}
                icon={Package}
                tone="default"
              />
            </Link>
            <Link href="/dashboard/expenses" className="block rounded-lg transition-shadow hover:shadow-md">
              <KpiCard
                label="Expenses"
                value={formatPaise(data.periodStats.expensesPaise)}
                hint={`${data.periodStats.expensesCount} entries (excl. supplier)`}
                icon={Wallet}
                tone="warning"
              />
            </Link>
            <Link href="/dashboard/invoices" className="block rounded-lg transition-shadow hover:shadow-md">
              <KpiCard
                label="Customer Outstanding"
                value={formatPaise(data.periodStats.customerOutstandingPaise)}
                hint={`${data.periodStats.unpaidInvoicesCount} unpaid invoices · Supplier dues ${formatPaise(data.periodStats.supplierDuesPaise)}`}
                icon={ShieldAlert}
                tone={data.periodStats.customerOutstandingPaise > 0 ? 'danger' : 'success'}
              />
            </Link>
          </div>
        </section>
      )}

      {/* ADMIN-ONLY FINANCIAL & P&L EXECUTIVE STRIP */}
      {isAdmin && financial && (
        <section aria-label="Business financials overview" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Financial Health &amp; Profitability (Admin Confidential)
            </h2>
            <Link
              href="/dashboard/reports"
              className="text-xs font-semibold text-[#EA580C] hover:underline inline-flex items-center gap-1"
            >
              Full P&amp;L &amp; Exports
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Collected Revenue"
              value={formatPaise(financial.paidRevenuePaise)}
              hint={`Invoiced total: ${formatPaise(financial.totalInvoicedPaise)}`}
              icon={IndianRupee}
              tone="success"
            />
            <KpiCard
              label="Total Expenses & Payroll"
              value={formatPaise(financial.totalExpensesPaise)}
              hint={`Suppliers ${formatPaise(financial.supplierPaymentsPaise)} • Payroll ${formatPaise(financial.salariesPaise)}`}
              icon={Wallet}
              tone="warning"
            />
            <KpiCard
              label="Net Operating Profit"
              value={formatPaise(financial.netOperatingProfitPaise)}
              hint={
                financial.netOperatingProfitPaise >= 0
                  ? 'Paid revenue minus operating expenses'
                  : 'Operating expenses exceed collected cash'
              }
              icon={TrendingUp}
              tone={financial.netOperatingProfitPaise >= 0 ? 'accent' : 'danger'}
            />
            <KpiCard
              label="Inventory Cost / Retail Value"
              value={formatPaise(financial.inventoryCostValuePaise)}
              hint={`Retail value: ${formatPaise(financial.inventoryRetailValuePaise)}`}
              icon={Package}
            />
          </div>
        </section>
      )}

      {/* SHARED WORKSHOP FLOOR KPIs (No financials in Manager scope) */}
      <section aria-label="Daily workshop operations" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Live Workshop Floor Metrics
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/dashboard/job-cards" className="block rounded-lg transition-shadow hover:shadow-md">
            <KpiCard
              label="Active Job Cards"
              value={operations.activeJobCardsCount}
              hint={`${operations.qualityCheckCount} in quality check • ${operations.todaysBookingsCount} active bookings`}
              icon={Wrench}
            />
          </Link>
          <Link href="/dashboard/job-cards" className="block rounded-lg transition-shadow hover:shadow-md">
            <KpiCard
              label="Pending Estimates"
              value={operations.pendingEstimatesCount}
              hint="Awaiting customer estimate approval"
              icon={ClipboardCheck}
              tone={operations.pendingEstimatesCount > 0 ? 'warning' : 'default'}
            />
          </Link>
          <Link href="/dashboard/job-cards?status=READY_FOR_DELIVERY" className="block rounded-lg transition-shadow hover:shadow-md">
            <KpiCard
              label="Delivery-Ready Vehicles"
              value={operations.readyForDeliveryCount}
              hint={`${operations.pendingBookingsCount} bookings pending confirmation`}
              icon={CheckCircle2}
              tone={operations.readyForDeliveryCount > 0 ? 'success' : 'default'}
            />
          </Link>
          <Link href="/dashboard/inventory" className="block rounded-lg transition-shadow hover:shadow-md">
            <KpiCard
              label="Low / Out of Stock Parts"
              value={operations.lowStockPartsCount}
              hint={
                isAdmin
                  ? `${financial?.pendingDiscountApprovalsCount || 0} discount approvals pending`
                  : `Max counter discount cap: ${data.discountPolicy.managerMaxDiscountPercent}% / ₹${Math.round(
                      data.discountPolicy.managerMaxDiscountPaise / 100,
                    )}`
              }
              icon={Package}
              tone={operations.lowStockPartsCount > 0 ? 'warning' : 'success'}
            />
          </Link>
        </div>
      </section>

      {/* ADMIN-ONLY DISCOUNT APPROVALS QUEUE */}
      {isAdmin && data.pendingDiscountApprovals && data.pendingDiscountApprovals.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-[#0F172A]">
              <ShieldAlert className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              Pending Manager Discount Approvals
            </CardTitle>
            <CardDescription>
              Discounts exceeding your Manager threshold require Owner approval before final GST billing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.pendingDiscountApprovals.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-amber-200 bg-white px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-bold text-[#0F172A]">{inv.invoiceNumber}</span>
                  <span className="text-[#64748B]">
                    {' '}
                    • {inv.customerName} ({inv.registrationNumber})
                  </span>
                  <div className="mt-0.5 text-[#334155]">
                    Subtotal: {formatPaise(inv.subtotalPaise)} • Requested Discount:{' '}
                    <strong className="text-[#EA580C]">
                      {formatPaise(inv.requestedDiscountPaise || 0)}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => handleDiscountDecision(inv.id, 'APPROVE_DISCOUNT')}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Approve Discount
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDiscountDecision(inv.id, 'REJECT_DISCOUNT')}
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* MAIN TWO-COLUMN FLOOR BOARD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Active Floor Job Cards</CardTitle>
              <CardDescription>Bay status, technician assignment &amp; estimates</CardDescription>
            </div>
            <Button href="/dashboard/job-cards" variant="outline" size="sm">
              Manage Floor
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-[#E2E8F0]">
            {data.activeJobCards.map((jc) => (
              <div
                key={jc.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F172A]">
                      {jc.cardNumber}
                    </span>
                    <Badge variant="outline">{jc.registrationNumber}</Badge>
                    <span className="text-xs font-medium text-[#334155] truncate">
                      {jc.carModel}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    {jc.bayNumber} • Tech:{' '}
                    <strong className="text-[#1E293B]">
                      {jc.assignedMechanicName || 'Unassigned'}
                    </strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={
                      jc.status === 'READY_FOR_DELIVERY'
                        ? 'success'
                        : jc.status === 'QUALITY_CHECK'
                          ? 'orange'
                          : 'info'
                    }
                  >
                    {jc.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle>Upcoming &amp; Walk-In Bookings</CardTitle>
                <CardDescription>Confirm slots or convert to job cards</CardDescription>
              </div>
              <Button href="/dashboard/bookings" variant="outline" size="sm">
                View All
              </Button>
            </CardHeader>
            <CardContent className="divide-y divide-[#E2E8F0]">
              {bookingsList.slice(0, 4).map((bk) => (
                <div key={bk.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F172A] truncate">
                      {bk.customerName} — {bk.registrationNumber}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {bk.serviceCategory} ({bk.preferredTimeSlot})
                    </p>
                  </div>
                  <Badge variant={bk.status === 'PENDING' ? 'warning' : 'success'}>
                    {bk.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {isAdmin ? (
            <>
              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                      Low-Stock Alerts &amp; Supplier Dues
                    </CardTitle>
                    <CardDescription>Parts below reorder level &amp; unpaid supplier bills</CardDescription>
                  </div>
                  <Button href="/dashboard/inventory/purchases" variant="outline" size="sm">
                    Purchases
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {data.lowStockItems.length === 0 ? (
                    <p className="text-[#64748B]">All inventory items are adequately stocked.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {data.lowStockItems.slice(0, 4).map((item) => (
                        <div key={item.id} className="py-2 first:pt-0 flex items-center justify-between gap-2">
                          <span className="font-medium text-[#0F172A] truncate">
                            {item.partNumber} · {item.name}
                          </span>
                          <Badge variant={item.quantityInStock === 0 ? 'error' : 'warning'}>
                            {item.quantityInStock} left
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                  {data.periodStats && data.periodStats.supplierDues.length > 0 && (
                    <div className="border-t border-[#E2E8F0] pt-2.5 space-y-1.5">
                      <p className="font-semibold text-[#0F172A]">Supplier Dues</p>
                      {data.periodStats.supplierDues.map((due) => (
                        <div key={due.supplier} className="flex items-center justify-between text-[#334155]">
                          <span className="truncate">{due.supplier}</span>
                          <strong className="text-[#B91C1C] tabular-nums">{formatPaise(due.outstandingPaise)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle className="flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                      Recent Workshop Activities
                    </CardTitle>
                    <CardDescription>Server-recorded audit trail</CardDescription>
                  </div>
                  <Button href="/dashboard/audit-logs" variant="outline" size="sm">
                    Audit Logs
                  </Button>
                </CardHeader>
                <CardContent className="divide-y divide-[#E2E8F0]">
                  {(data.recentAuditLogs || []).slice(0, 4).map((log) => (
                    <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{log.actorName}</span>
                        <Badge variant="outline">{log.action}</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">{log.summary}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle>Floor Technicians &amp; Stock Alerts</CardTitle>
                  <CardDescription>Internal mechanics and spare parts needing reorder</CardDescription>
                </div>
                <Button href="/dashboard/inventory" variant="outline" size="sm">
                  Parts Stock
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="divide-y divide-[#E2E8F0]">
                  {data.mechanics.map((m) => (
                    <div key={m.id} className="py-2 first:pt-0 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#0F172A]">{m.fullName}</p>
                        <p className="text-[11px] text-[#64748B]">{m.specialization}</p>
                      </div>
                      <Badge variant="default">
                        {m.assignedBay.split('(')[0]?.trim() || m.assignedBay}
                      </Badge>
                    </div>
                  ))}
                </div>
                {data.lowStockItems.length > 0 && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                    <strong>{data.lowStockItems.length} parts</strong> are at or below reorder threshold.
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

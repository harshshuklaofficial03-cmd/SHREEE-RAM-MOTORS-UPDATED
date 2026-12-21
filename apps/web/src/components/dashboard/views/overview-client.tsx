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

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/dashboard/overview', { cache: 'no-store' });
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
  }, []);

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
          <KpiCard
            label="Active Bookings Queue"
            value={operations.todaysBookingsCount}
            hint={`${operations.pendingBookingsCount} awaiting confirmation`}
            icon={CalendarCheck2}
            tone={operations.pendingBookingsCount > 0 ? 'accent' : 'default'}
          />
          <KpiCard
            label="Active Digital Job Cards"
            value={operations.activeJobCardsCount}
            hint={`${operations.qualityCheckCount} in quality check • ${operations.readyForDeliveryCount} ready`}
            icon={Wrench}
          />
          <KpiCard
            label="Internal Technicians Active"
            value={operations.activeMechanicsCount}
            hint="Assigned internally (no mechanic login)"
            icon={ClipboardCheck}
          />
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
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    Recent Manager &amp; Staff Activity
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

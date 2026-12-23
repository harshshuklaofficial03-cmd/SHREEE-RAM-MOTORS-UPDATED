'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Car, ChevronLeft, ChevronRight, FileText, Plus, Printer, Search, Users } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { EstimateDocument } from '@/components/documents/estimate-document';
import { JobCardDocument } from '@/components/documents/job-card-document';
import { InvoiceDocument } from '@/components/invoice-document';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate, formatPaise } from '@/lib/utils';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
} from '@/lib/validation';
import type { CustomerDto } from '@/lib/auth/redaction';
import type {
  CustomerProfileDto,
  CustomerVisitRecordDto,
  WorkshopInvoiceDto,
  WorkshopJobCardDto,
} from '@/lib/domain-types';

const PAGE_LIMIT = 20;

function paymentBadgeVariant(status: CustomerVisitRecordDto['paymentStatus']) {
  if (status === 'PAID') return 'success';
  if (status === 'PARTIAL') return 'warning';
  if (status === 'UNPAID') return 'error';
  return 'default';
}

export function CustomersClient() {
  const { isAdmin } = useRole();
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState('');

  const [form, setForm] = useState({ name: '', phone: '', email: '' });

  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profile, setProfile] = useState<CustomerProfileDto | null>(null);

  const [printJobCard, setPrintJobCard] = useState<WorkshopJobCardDto | null>(null);
  const [printEstimate, setPrintEstimate] = useState<{ card: WorkshopJobCardDto; estimate: NonNullable<CustomerVisitRecordDto['estimate']> } | null>(null);
  const [printInvoice, setPrintInvoice] = useState<WorkshopInvoiceDto | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(PAGE_LIMIT));
      if (search.trim()) params.set('q', search.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/dashboard/customers?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setCustomers(json.data.items);
        setTotal(json.data.total ?? json.data.items.length);
        setHasMore(Boolean(json.data.hasMore));
      }
    } finally {
      setLoading(false);
    }
  }, [search, fromDate, toDate, page]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 150);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  const openCustomerProfile = async (customerId: string) => {
    setProfileOpen(true);
    setProfileLoading(true);
    setProfileError('');
    setProfile(null);
    try {
      const params = new URLSearchParams({ id: customerId });
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/dashboard/customers?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setProfileError(json.error?.message || 'Could not load customer profile.');
      } else {
        setProfile(json.data);
      }
    } catch {
      setProfileError('Could not load customer profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const nextErrors: Record<string, string> = {};
    const nameRes = validateMeaningfulName(form.name, { labelEn: 'Full name' });
    const phoneRes = validateIndianMobile(form.phone, { required: true });
    const emailRes = validateEmailAddress(form.email, { required: false });
    collectFieldError(nextErrors, 'name', nameRes);
    collectFieldError(nextErrors, 'phone', phoneRes);
    collectFieldError(nextErrors, 'email', emailRes);
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        name: 'cust-name',
        phone: 'cust-phone',
        email: 'cust-email',
      });
      return;
    }

    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameRes.value,
          phone: phoneRes.value,
          email: emailRes.value,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.error?.fields) setFormErrors(json.error.fields);
        setModalError(json.error?.message || 'Unable to register customer');
      } else {
        setFeedback(`Customer ${json.data.name} added to directory.`);
        setModalOpen(false);
        setFormErrors({});
        setModalError('');
        setForm({ name: '', phone: '', email: '' });
        loadCustomers();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderVisitCard = (visit: CustomerVisitRecordDto) => {
    const { jobCard, estimate, invoice, paymentStatus } = visit;
    return (
      <div
        key={jobCard.id}
        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-[#0F172A]">{jobCard.cardNumber}</span>
            <Badge variant={jobCard.status === 'COMPLETED' ? 'success' : 'default'}>
              {jobCard.status}
            </Badge>
            <Badge variant={paymentBadgeVariant(paymentStatus)}>
              {paymentStatus === 'NO_INVOICE' ? 'NO INVOICE' : paymentStatus}
            </Badge>
          </div>
          <span className="text-[#64748B]">
            Visit: <strong className="text-[#0F172A]">{formatDate(jobCard.createdAt)}</strong> ·
            Odometer: <strong className="text-[#0F172A]">{jobCard.odometerIn} km</strong>
            {jobCard.odometerOut !== null ? ` → ${jobCard.odometerOut} km` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#334155]">
          <div>
            <span className="font-semibold text-[#0F172A]">Complaint:</span>{' '}
            {jobCard.complaintNotes || '—'}
          </div>
          <div>
            <span className="font-semibold text-[#0F172A]">Diagnosis:</span>{' '}
            {jobCard.diagnosisNotes || '—'}
          </div>
          {jobCard.workPerformed && (
            <div className="sm:col-span-2">
              <span className="font-semibold text-[#0F172A]">Work Performed:</span>{' '}
              {jobCard.workPerformed}
            </div>
          )}
        </div>

        {(jobCard.partsUsed.length > 0 || jobCard.laborItems.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-2">
            <div>
              <p className="font-semibold text-[#0F172A] mb-1">Parts</p>
              {jobCard.partsUsed.length === 0 ? (
                <p className="text-[#64748B]">No parts issued</p>
              ) : (
                <ul className="space-y-0.5 text-[#334155]">
                  {jobCard.partsUsed.map((p, idx) => (
                    <li key={idx}>
                      {p.quantity}× {p.name} — {formatPaise(p.unitPricePaise * p.quantity)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="font-semibold text-[#0F172A] mb-1">Labour Charges</p>
              {jobCard.laborItems.length === 0 ? (
                <p className="text-[#64748B]">No labour entries</p>
              ) : (
                <ul className="space-y-0.5 text-[#334155]">
                  {jobCard.laborItems.map((l, idx) => (
                    <li key={l.id || idx}>
                      {l.description}
                      {l.hours ? ` (${l.hours}h)` : ''} — {formatPaise(l.amountPaise)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2">
          <div className="flex flex-wrap items-center gap-3 text-[#475569]">
            <span>
              Estimate:{' '}
              <strong className="text-[#0F172A]">
                {estimate
                  ? `${estimate.estimateNumber} (${estimate.status.toUpperCase()} · ${formatPaise(estimate.totalAmountPaise)})`
                  : (jobCard.estimateStatus || 'none').toUpperCase()}
              </strong>
            </span>
            {invoice && (
              <span>
                Invoice:{' '}
                <strong className="text-[#0F172A]">
                  {invoice.invoiceNumber} ({formatPaise(invoice.totalAmountPaise)})
                </strong>
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setPrintJobCard(jobCard)}>
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              View / Print Job Card
            </Button>
            {estimate && (
              <Button size="sm" variant="outline" onClick={() => setPrintEstimate({ card: jobCard, estimate })}>
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                View / Print Estimate
              </Button>
            )}
            {invoice && (
              <Button size="sm" variant="outline" onClick={() => setPrintInvoice(invoice)}>
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                View / Print Invoice
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Customer Directory"
        description={
          isAdmin
            ? 'Click any customer to view linked vehicles, service history, invoices, and Admin-only financial summaries.'
            : 'Click any customer to view linked vehicles, service history, job cards, and invoices (business summaries restricted to Admin).'
        }
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Customer
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <FilterBar>
        <div className="sm:col-span-5 relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            placeholder="Search by customer name, mobile, or vehicle reg..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-3">
          <Input
            type="date"
            aria-label="Filter from date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
          />
        </div>
        <div className="sm:col-span-3">
          <Input
            type="date"
            aria-label="Filter to date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
          />
        </div>
        <div className="sm:col-span-1 flex items-center justify-end">
          {(search || fromDate || toDate) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setPage(1);
                setSearch('');
                setFromDate('');
                setToDate('');
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading customer records...</div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Register a walk-in customer or adjust your search / date filters."
            actionLabel="Add Customer"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Vehicles</TableHead>
                  <TableHead>Last Visit</TableHead>
                  {isAdmin && <TableHead className="text-right">Lifetime Spend (Admin)</TableHead>}
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Profile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow
                    key={c.id}
                    className="cursor-pointer hover:bg-[#F8FAFC]"
                    onClick={() => void openCustomerProfile(c.id)}
                  >
                    <TableCell className="font-semibold text-[#0F172A]">{c.name}</TableCell>
                    <TableCell>
                      <div>{c.phone}</div>
                      {c.email && <div className="text-[11px] text-[#64748B]">{c.email}</div>}
                    </TableCell>
                    <TableCell className="tabular-nums">{c.vehiclesCount}</TableCell>
                    <TableCell>{formatDate(c.lastVisit)}</TableCell>
                    {isAdmin && (
                      <TableCell className="text-right font-semibold tabular-nums">
                        {typeof c.totalSpentPaise === 'number' ? formatPaise(c.totalSpentPaise) : '—'}
                      </TableCell>
                    )}
                    <TableCell>
                      <Badge variant={c.status === 'ACTIVE' ? 'success' : 'default'}>
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          void openCustomerProfile(c.id);
                        }}
                      >
                        View Profile
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
              <span>
                Page {page} · Showing {customers.length} of {total} customers
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Customer Profile & Vehicle-wise History Modal */}
      <Modal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        title={profile ? `${profile.customer.name} — Customer Profile` : 'Customer Profile'}
        description={profile ? `${profile.customer.phone}${profile.customer.email ? ` · ${profile.customer.email}` : ''}` : undefined}
        maxWidth="2xl"
      >
        {profileLoading ? (
          <div className="py-8 text-center text-xs text-[#64748B]">Loading customer history...</div>
        ) : profileError ? (
          <p role="alert" className="text-xs text-red-700">{profileError}</p>
        ) : profile ? (
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
            {isAdmin && profile.adminSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Lifetime Spend</p>
                  <p className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {formatPaise(profile.adminSummary.lifetimeSpendPaise)}
                  </p>
                </div>
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Outstanding Balance</p>
                  <p className="text-sm font-bold text-[#B91C1C] tabular-nums mt-0.5">
                    {formatPaise(profile.adminSummary.outstandingBalancePaise)}
                  </p>
                </div>
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Total Billed</p>
                  <p className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {formatPaise(profile.adminSummary.totalBilledPaise)}
                  </p>
                </div>
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-medium text-[#64748B]">Visits / Invoices</p>
                  <p className="text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                    {profile.adminSummary.totalVisits} visits · {profile.adminSummary.paidInvoicesCount} paid / {profile.adminSummary.unpaidInvoicesCount} due
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Linked Vehicles ({profile.vehicles.length})
              </h3>
              {profile.vehicles.length === 0 ? (
                <p className="text-xs text-[#64748B]">No vehicles linked to this customer yet.</p>
              ) : (
                profile.vehicles.map(({ vehicle, visits }) => (
                  <div key={vehicle.id} className="rounded-lg border border-[#CBD5E1] bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                      <div className="flex items-center gap-2">
                        <Car className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                        <span className="font-mono text-sm font-bold text-[#0F172A]">
                          {vehicle.registrationNumber}
                        </span>
                        <span className="text-xs font-medium text-[#475569]">
                          {vehicle.make} {vehicle.model} ({vehicle.year}) · {vehicle.fuelType}
                        </span>
                      </div>
                      <span className="text-xs text-[#64748B]">
                        Odometer: <strong>{vehicle.odometerKm} km</strong> · Visits: <strong>{visits.length}</strong>
                      </span>
                    </div>
                    {visits.length === 0 ? (
                      <p className="text-xs text-[#64748B]">No job cards recorded for this vehicle in the selected range.</p>
                    ) : (
                      <div className="space-y-2.5">{visits.map(renderVisitCard)}</div>
                    )}
                  </div>
                ))
              )}

              {profile.unlinkedVisits.length > 0 && (
                <div className="rounded-lg border border-[#CBD5E1] bg-white p-4 space-y-3">
                  <h4 className="text-xs font-bold text-[#0F172A]">Other Service Visits</h4>
                  <div className="space-y-2.5">{profile.unlinkedVisits.map(renderVisitCard)}</div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Printable Previous Job Card Modal */}
      {printJobCard && (
        <Modal
          isOpen
          onClose={() => setPrintJobCard(null)}
          title={`Job Card ${printJobCard.cardNumber}`}
          maxWidth="2xl"
        >
          <JobCardDocument card={printJobCard} />
        </Modal>
      )}

      {/* Printable Previous Estimate Modal */}
      {printEstimate && (
        <Modal
          isOpen
          onClose={() => setPrintEstimate(null)}
          title={`Estimate ${printEstimate.estimate.estimateNumber} (Rev ${printEstimate.estimate.revision})`}
          maxWidth="2xl"
        >
          <EstimateDocument card={printEstimate.card} estimate={printEstimate.estimate} />
        </Modal>
      )}

      {/* Printable Previous Invoice Modal (Reusing InvoiceDocument) */}
      {printInvoice && (
        <Modal
          isOpen
          onClose={() => setPrintInvoice(null)}
          title={`Invoice ${printInvoice.invoiceNumber}`}
          maxWidth="2xl"
        >
          <InvoiceDocument invoice={printInvoice} />
        </Modal>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setFormErrors({}); setModalError(''); }}
        title="Register Customer"
        description="Adds a verified customer record to the workshop CRM."
      >
        <form onSubmit={handleCreateCustomer} noValidate className="space-y-3">
          {modalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {modalError}
            </p>
          )}
          <div>
            <Label htmlFor="cust-name">Full Name *</Label>
            <Input
              id="cust-name"
              required
              value={form.name}
              error={formErrors.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
              }}
            />
          </div>
          <div>
            <Label htmlFor="cust-phone">10-Digit Mobile Number *</Label>
            <Input
              id="cust-phone"
              type="tel"
              required
              value={form.phone}
              error={formErrors.phone}
              onChange={(e) => {
                setForm({ ...form, phone: e.target.value });
                if (formErrors.phone) setFormErrors({ ...formErrors, phone: '' });
              }}
            />
          </div>
          <div>
            <Label htmlFor="cust-email">Email Address (Optional)</Label>
            <Input
              id="cust-email"
              type="email"
              value={form.email}
              error={formErrors.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                if (formErrors.email) setFormErrors({ ...formErrors, email: '' });
              }}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" isLoading={submitting}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

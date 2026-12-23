'use client';

import { ReturningCustomerLookup } from '@/components/dashboard/returning-customer-lookup';
import { useRole } from '@/components/dashboard/role-context';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { ArrivalFields } from '@/components/arrival-fields';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Plus, Search } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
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
import { SERVICE_CATALOG_DEFAULTS, type WorkshopBookingDto } from '@/lib/domain-types';

export function BookingsClient() {
  const { can } = useRole();
  const canAssign = can(PERMISSIONS.MECHANICS_ASSIGN);
  const [people, setPeople] = useState<{ id: string; fullName: string; isActive: boolean }[]>([]);
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    if (!canAssign) return;
    fetch('/api/dashboard/mechanics').then(async res => {
      if (!res.ok) throw new Error();
      setPeople((await res.json()).data.items);
    }).catch(() => setFeedback('Pickup personnel could not be loaded.'));
  }, [canAssign]);

  async function assignPickup(id: string, pickupPersonId: string) {
    try {
      const res = await fetch('/api/dashboard/bookings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, pickupPersonId }) });
      const json = await res.json();
      if (!res.ok) { setFeedback(json.error?.message || 'Assignment failed'); return; }
      setFeedback('Pickup assignment saved.');
      await loadBookings();
    } catch { setFeedback('Unable to save pickup assignment. Refresh to check its status.'); }
  }
  const [bookings, setBookings] = useState<WorkshopBookingDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    registrationNumber: '',
    carModel: '',
    serviceCategory: SERVICE_CATALOG_DEFAULTS[0]?.name ?? 'General Periodic Maintenance',
    preferredTimeSlot: 'Walk-in Desk',
    arrivalMode: 'SELF_DROP_OFF',
    pickupAddress: '',
    notes: '',
  });

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await fetch(`/api/dashboard/bookings?${params.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setBookings(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleStatusChange = async (id: string, status: WorkshopBookingDto['status']) => {
    const res = await fetch('/api/dashboard/bookings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setFeedback(`Updated booking ${json.data.bookingCode} to ${status}.`);
      loadBookings();
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const nextErrors: Record<string, string> = {};
    const nameRes = validateMeaningfulName(form.customerName, { labelEn: 'Customer name' });
    const phoneRes = validateIndianMobile(form.customerPhone, { required: true });
    const regRes = validateVehicleRegistration(form.registrationNumber, { required: true });
    const modelRes = validateMeaningfulText(form.carModel, { labelEn: 'Car model', minLen: 2, maxLen: 80, minLetters: 1 });
    collectFieldError(nextErrors, 'customerName', nameRes);
    collectFieldError(nextErrors, 'customerPhone', phoneRes);
    collectFieldError(nextErrors, 'registrationNumber', regRes);
    collectFieldError(nextErrors, 'carModel', modelRes);
    if (form.arrivalMode === 'HOME_PICKUP') {
      collectFieldError(
        nextErrors,
        'pickupAddress',
        validateMeaningfulText(form.pickupAddress, { labelEn: 'Pickup address', minLen: 5, maxLen: 500, minLetters: 2 }),
      );
    }
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        pickupAddress: 'pickup-address',
        customerName: 'wi-name',
        customerPhone: 'wi-phone',
        registrationNumber: 'wi-reg',
        carModel: 'wi-model',
      });
      return;
    }

    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          customerName: nameRes.value,
          customerPhone: phoneRes.value,
          registrationNumber: regRes.value,
          carModel: modelRes.value,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.error?.fields) setFormErrors(json.error.fields);
        setModalError(json.error?.message || 'Unable to register walk-in booking');
      } else {
        setFeedback(`Registered walk-in appointment ${json.data.bookingCode}.`);
        setModalOpen(false);
        setFormErrors({});
        setModalError('');
        setForm({
          customerName: '',
          customerPhone: '',
          registrationNumber: '',
          carModel: '',
          serviceCategory: SERVICE_CATALOG_DEFAULTS[0]?.name ?? 'General Periodic Maintenance',
          preferredTimeSlot: 'Walk-in Desk',
          arrivalMode: 'SELF_DROP_OFF',
          pickupAddress: '',
          notes: '',
        });
        loadBookings();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Bookings & Walk-In Intake"
        description="Manage online service reservations and register walk-in customers arriving at the workshop gate."
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Register Walk-In
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <FilterBar>
        <div className="sm:col-span-6 relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            placeholder="Search by customer, booking code, vehicle..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-3">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>
        </div>
        <div className="sm:col-span-3 flex items-center justify-end text-xs text-[#64748B]">
          Showing {bookings.length} appointments
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading bookings...</div>
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No matching bookings"
            description="Adjust filters or register a new walk-in customer."
            actionLabel="Register Walk-In"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code &amp; Slot</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Arrival</TableHead>
                <TableHead>Service Requested</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <div className="font-mono font-bold text-[#0F172A]">{b.bookingCode}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {b.preferredDate} • {b.preferredTimeSlot}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">{b.customerName}</div>
                    <div className="text-[11px] text-[#64748B]">{b.customerPhone}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono font-semibold text-[#0F172A]">
                      {b.registrationNumber}
                    </div>
                    <div className="text-[11px] text-[#64748B]">{b.carModel}</div>
                  </TableCell>
                  <TableCell>
                    {b.arrivalMode === 'HOME_PICKUP' ? <div className="space-y-1 min-w-36">
                      <strong>Home pickup</strong><p>{b.pickupAddress}</p>
                      {canAssign && ['PENDING', 'CONFIRMED'].includes(b.status) ?
                        <Select aria-label={'Pickup personnel for ' + b.bookingCode} value={b.pickupPersonId || ''}
                          onChange={e => assignPickup(b.id, e.target.value)}>
                          <option value="">Unassigned</option>
                          {b.pickupPersonId && !people.some(p => p.id === b.pickupPersonId && p.isActive) &&
                            <option value={b.pickupPersonId}>{b.pickupPersonName}</option>}
                          {people.filter(p => p.isActive).map(p => <option key={p.id} value={p.id}>{p.fullName}</option>)}
                        </Select> : <p>{b.pickupPersonName || 'Unassigned'}</p>}
                    </div> : 'Self drop-off'}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-[#1E293B]">{b.serviceCategory}</div>
                    {b.notes && (
                      <div className="text-[11px] text-[#64748B] max-w-xs truncate">
                        {b.notes}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        b.status === 'COMPLETED'
                          ? 'success'
                          : b.status === 'PENDING'
                            ? 'warning'
                            : b.status === 'CANCELLED'
                              ? 'error'
                              : 'info'
                      }
                    >
                      {b.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Select
                      aria-label={`Update status for ${b.bookingCode}`}
                      value={b.status}
                      onChange={(e) =>
                        handleStatusChange(b.id, e.target.value as WorkshopBookingDto['status'])
                      }
                      className="min-h-[34px] text-xs w-36 ml-auto"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setFormErrors({}); setModalError(''); }}
        title="Register Walk-In Customer & Vehicle"
        description="Creates a confirmed booking entry and adds customer/vehicle records if new."
      >
        <form onSubmit={handleWalkInSubmit} noValidate className="space-y-3">
          {modalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {modalError}
            </p>
          )}
          <ReturningCustomerLookup onSelect={(customer, vehicle) => {
            setForm(current => ({
              ...current, customerName: customer.name, customerPhone: customer.phone,
              registrationNumber: vehicle?.registrationNumber || '', carModel: vehicle?.carModel || '',
            }));
            setFormErrors({});
          }} />
          <ArrivalFields
            mode={form.arrivalMode}
            address={form.pickupAddress}
            error={formErrors.pickupAddress}
            onChange={(arrivalMode, pickupAddress) => {
              setForm({ ...form, arrivalMode, pickupAddress });
              if (formErrors.pickupAddress) setFormErrors({ ...formErrors, pickupAddress: '' });
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="wi-name">Customer Name *</Label>
              <Input
                id="wi-name"
                required
                value={form.customerName}
                error={formErrors.customerName}
                onChange={(e) => {
                  setForm({ ...form, customerName: e.target.value });
                  if (formErrors.customerName) setFormErrors({ ...formErrors, customerName: '' });
                }}
                placeholder="e.g. Manoj Tiwari"
              />
            </div>
            <div>
              <Label htmlFor="wi-phone">10-Digit Mobile *</Label>
              <Input
                id="wi-phone"
                type="tel"
                required
                value={form.customerPhone}
                error={formErrors.customerPhone}
                onChange={(e) => {
                  setForm({ ...form, customerPhone: e.target.value });
                  if (formErrors.customerPhone) setFormErrors({ ...formErrors, customerPhone: '' });
                }}
                placeholder="e.g. 9839011223"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="wi-reg">Vehicle Registration *</Label>
              <Input
                id="wi-reg"
                required
                value={form.registrationNumber}
                error={formErrors.registrationNumber}
                onChange={(e) => {
                  setForm({ ...form, registrationNumber: e.target.value.toUpperCase() });
                  if (formErrors.registrationNumber) setFormErrors({ ...formErrors, registrationNumber: '' });
                }}
                placeholder="UP 70 AB 1234 or 22 BH 1234 AA"
              />
            </div>
            <div>
              <Label htmlFor="wi-model">Car Model *</Label>
              <Input
                id="wi-model"
                required
                value={form.carModel}
                error={formErrors.carModel}
                onChange={(e) => {
                  setForm({ ...form, carModel: e.target.value });
                  if (formErrors.carModel) setFormErrors({ ...formErrors, carModel: '' });
                }}
                placeholder="Maruti Swift VXi (2021)"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="wi-srv">Service Package</Label>
            <Select
              id="wi-srv"
              value={form.serviceCategory}
              onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}
            >
              {SERVICE_CATALOG_DEFAULTS.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="wi-notes">Customer Complaint / Intake Notes</Label>
            <Textarea
              id="wi-notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Abnormal front suspension noise over speed breakers..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" isLoading={submitting}>
              Save Walk-In Booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Wrench } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { ReturningCustomerLookup } from '@/components/dashboard/returning-customer-lookup';
import { JobCardDocument } from '@/components/documents/job-card-document';
import { JobCardEstimate } from './job-card-estimate';
import { JobCardPartsPlanner } from './job-card-parts-planner';
import type { WorkshopBookingDto, WorkshopJobCardDto } from '@/lib/domain-types';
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
import { formatPaise } from '@/lib/utils';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateIndianMobile,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';
import type { InternalMechanic, MockJobCard } from '@/lib/mock-data';

const JOB_STATUSES: MockJobCard['status'][] = [
  'DRAFT',
  'INSPECTION',
  'IN_PROGRESS',
  'WAITING_PARTS',
  'QUALITY_CHECK',
  'READY_FOR_DELIVERY',
  'COMPLETED',
];

export function JobCardsClient() {
  const { can } = useRole();
  const [jobCards, setJobCards] = useState<WorkshopJobCardDto[]>([]);
  const [mechanics, setMechanics] = useState<InternalMechanic[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const [availableBookings, setAvailableBookings] = useState<WorkshopBookingDto[]>([]);
  const [bookingMessage, setBookingMessage] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<WorkshopJobCardDto | null>(null);
  const [printCardOpen, setPrintCardOpen] = useState(false);
  const [feedbackShareUrl, setFeedbackShareUrl] = useState('');
  const [feedbackShareError, setFeedbackShareError] = useState('');
  const [feedbackShareBusy, setFeedbackShareBusy] = useState(false);
  const [linkPhone, setLinkPhone] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [createErrorMsg, setCreateErrorMsg] = useState('');

  const [newCard, setNewCard] = useState({
    bookingId: '',
    diagnosisNotes: '',
    registrationNumber: '',
    carModel: '',
    customerName: '',
    customerPhone: '',
    odometerIn: '',
    bayNumber: 'Bay 1 (Mechanical Lift)',
    assignedMechanicName: '',
    complaintNotes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await fetch(`/api/dashboard/job-cards${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setJobCards(json.data.items);
        setMechanics(json.data.mechanics);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (jobCards.length === 0) return;
    const cardParam = new URLSearchParams(window.location.search).get('jobCard');
    if (!cardParam) return;
    const found = jobCards.find((j) => j.cardNumber.toUpperCase() === cardParam.toUpperCase());
    if (found) setSelectedCard(found);
  }, [jobCards]);

  useEffect(() => {
    if (!createOpen || !can(PERMISSIONS.BOOKINGS_MANAGE)) return;
    let active = true;
    setBookingMessage('');
    Promise.all(['PENDING', 'CONFIRMED'].map(async status => {
      const res = await fetch('/api/dashboard/bookings?limit=100&status=' + status);
      if (!res.ok) throw new Error('Booking list failed');
      return (await res.json()).data.items as WorkshopBookingDto[];
    })).then(groups => {
      if (active) setAvailableBookings(groups.flat().filter(b => b.bookingCode.startsWith('SRM-BK-')));
    }).catch(() => {
      if (active) setBookingMessage('Could not load online bookings.');
    });
    return () => { active = false; };
  }, [createOpen, can]);

  const handleCreateJobCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErrorMsg('');
    const nextErrors: Record<string, string> = {};
    const odoRes = validateIntegerInput(newCard.odometerIn === '' ? 0 : newCard.odometerIn, {
      labelEn: 'Odometer in (km)',
      min: 0,
      max: 2000000,
      required: false,
    });
    collectFieldError(nextErrors, 'odometerIn', odoRes);

    let regVal = newCard.registrationNumber;
    let modelVal = newCard.carModel;
    let nameVal = newCard.customerName;
    let phoneVal = newCard.customerPhone;

    if (!newCard.bookingId) {
      const regRes = validateVehicleRegistration(newCard.registrationNumber, { required: true });
      const modelRes = validateMeaningfulText(newCard.carModel, { labelEn: 'Car model', minLen: 2, maxLen: 80, minLetters: 1 });
      const nameRes = validateMeaningfulName(newCard.customerName, { labelEn: 'Customer name' });
      const phoneRes = validateIndianMobile(newCard.customerPhone, { required: true });
      collectFieldError(nextErrors, 'registrationNumber', regRes);
      collectFieldError(nextErrors, 'carModel', modelRes);
      collectFieldError(nextErrors, 'customerName', nameRes);
      collectFieldError(nextErrors, 'customerPhone', phoneRes);
      regVal = regRes.value;
      modelVal = modelRes.value;
      nameVal = nameRes.value;
      phoneVal = phoneRes.value;
    }

    setCreateErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        customerPhone: 'jc-phone',
        registrationNumber: 'jc-reg',
        carModel: 'jc-model',
        customerName: 'jc-cust',
        odometerIn: 'jc-odo',
      });
      return;
    }

    setFeedback('');
    const res = await fetch('/api/dashboard/job-cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newCard,
        registrationNumber: regVal,
        carModel: modelVal,
        customerName: nameVal,
        customerPhone: phoneVal,
        odometerIn: odoRes.value,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      if (json.error?.fields) setCreateErrors(json.error.fields);
      setCreateErrorMsg(json.error?.message || 'Unable to create job card');
    } else {
      setFeedback(`Opened digital job card ${json.data.cardNumber}.`);
      setCreateOpen(false);
      setCreateErrors({});
      setCreateErrorMsg('');
      setNewCard({
        bookingId: '',
        diagnosisNotes: '',
        registrationNumber: '',
        carModel: '',
        customerName: '',
        customerPhone: '',
        odometerIn: '',
        bayNumber: 'Bay 1 (Mechanical Lift)',
        assignedMechanicName: '',
        complaintNotes: '',
      });
      loadData();
    }
  };

  const patchJobCard = async (payload: Record<string, unknown>, message: string) => {
    setFeedback('');
    const res = await fetch('/api/dashboard/job-cards', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Failed to update job card');
    } else {
      setFeedback(message);
      setSelectedCard(json.data);
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Digital Job Cards & Workshop Floor"
        description="Manage vehicle inspection, internal mechanic assignment, repair estimates, parts consumption, QC checks, and final vehicle delivery."
        actions={
          <Button variant="accent" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Job Card
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <FilterBar>
        <div className="sm:col-span-4">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Job Card Stages</option>
            {JOB_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st.replace(/_/g, ' ')}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:col-span-8 flex items-center justify-end text-xs text-[#64748B]">
          Mechanics work internally under Manager &amp; Admin assignment (no mechanic portal login).
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading job cards...</div>
        ) : jobCards.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No job cards in this stage"
            description="Create a new digital job card or clear the stage filter."
            actionLabel="New Job Card"
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job Card</TableHead>
                <TableHead>Vehicle &amp; Customer</TableHead>
                <TableHead>Internal Technician</TableHead>
                <TableHead>Estimate</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead className="text-right">Floor Control</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobCards.map((jc) => (
                <TableRow key={jc.id}>
                  <TableCell>
                    <div className="font-mono font-bold text-[#0F172A]">{jc.cardNumber}</div>
                    <div className="text-[11px] text-[#64748B]">{jc.bayNumber}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">
                      {jc.registrationNumber} — {jc.carModel}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {jc.customerName} ({jc.odometerIn.toLocaleString('en-IN')} km in)
                    </div>
                  </TableCell>
                  <TableCell>
                    {jc.assignedMechanicName ? (
                      <Badge variant="default">{jc.assignedMechanicName}</Badge>
                    ) : (
                      <span className="text-xs text-amber-700 font-medium">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        jc.estimateStatus === 'approved'
                          ? 'success'
                          : jc.estimateStatus === 'sent'
                            ? 'warning'
                            : jc.estimateStatus === 'rejected'
                              ? 'error'
                              : 'outline'
                      }
                    >
                      {(jc.estimateStatus || 'none').toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        jc.status === 'COMPLETED' || jc.status === 'READY_FOR_DELIVERY'
                          ? 'success'
                          : jc.status === 'QUALITY_CHECK'
                            ? 'orange'
                            : 'info'
                      }
                    >
                      {jc.status.replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedCard(jc)}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Create Job Card Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => { setCreateOpen(false); setCreateErrors({}); setCreateErrorMsg(''); }}
        title="Create Digital Job Card"
        description="Starts vehicle inspection and allocates workshop bay & internal mechanic."
      >
        <form onSubmit={handleCreateJobCard} noValidate className="space-y-3">
          {createErrorMsg && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {createErrorMsg}
            </p>
          )}
          {can(PERMISSIONS.BOOKINGS_MANAGE) && <>
            <div>
              <Label htmlFor="jc-booking">Booking source</Label>
              <Select id="jc-booking" value={newCard.bookingId} onChange={e => {
                const booking = availableBookings.find(b => b.id === e.target.value);
                setNewCard(current => ({
                  ...current, bookingId: booking?.id || '', registrationNumber: booking?.registrationNumber || '',
                  carModel: booking?.carModel || '', customerName: booking?.customerName || '',
                  customerPhone: booking?.customerPhone || '', complaintNotes: booking?.notes || '',
                }));
                setCreateErrors({});
              }}>
                <option value="">Walk-in</option>
                {availableBookings.map(b => <option key={b.id} value={b.id}>{b.bookingCode} · {b.registrationNumber} · {b.customerName}</option>)}
              </Select>
              {bookingMessage && <p role="status">{bookingMessage}</p>}
            </div>
            {!newCard.bookingId && <ReturningCustomerLookup onSelect={(customer, vehicle) => {
              setNewCard(current => ({
                ...current, customerName: customer.name, customerPhone: customer.phone,
                registrationNumber: vehicle?.registrationNumber || '', carModel: vehicle?.carModel || '',
              }));
              setCreateErrors({});
            }} />}
          </>}
          <div>
            <Label htmlFor="jc-phone">Customer Phone *</Label>
            <Input
              id="jc-phone"
              type="tel"
              required={!newCard.bookingId}
              placeholder="9839012345"
              value={newCard.customerPhone}
              error={createErrors.customerPhone}
              readOnly={!!newCard.bookingId}
              onChange={e => {
                setNewCard({ ...newCard, customerPhone: e.target.value });
                if (createErrors.customerPhone) setCreateErrors({ ...createErrors, customerPhone: '' });
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="jc-reg">Vehicle Registration *</Label>
              <Input
                id="jc-reg"
                readOnly={!!newCard.bookingId}
                required
                value={newCard.registrationNumber}
                error={createErrors.registrationNumber}
                onChange={(e) => {
                  setNewCard({ ...newCard, registrationNumber: e.target.value.toUpperCase() });
                  if (createErrors.registrationNumber) setCreateErrors({ ...createErrors, registrationNumber: '' });
                }}
                placeholder="UP 70 EF 4412 or 22 BH 1234 AA"
              />
            </div>
            <div>
              <Label htmlFor="jc-model">Car Model *</Label>
              <Input
                id="jc-model"
                readOnly={!!newCard.bookingId}
                required
                value={newCard.carModel}
                error={createErrors.carModel}
                onChange={(e) => {
                  setNewCard({ ...newCard, carModel: e.target.value });
                  if (createErrors.carModel) setCreateErrors({ ...createErrors, carModel: '' });
                }}
                placeholder="Honda City ZX (2022)"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="jc-cust">Customer Name *</Label>
              <Input
                id="jc-cust"
                readOnly={!!newCard.bookingId}
                required
                value={newCard.customerName}
                error={createErrors.customerName}
                onChange={(e) => {
                  setNewCard({ ...newCard, customerName: e.target.value });
                  if (createErrors.customerName) setCreateErrors({ ...createErrors, customerName: '' });
                }}
              />
            </div>
            <div>
              <Label htmlFor="jc-odo">Odometer In (km)</Label>
              <Input
                id="jc-odo"
                type="number"
                min={0}
                value={newCard.odometerIn}
                error={createErrors.odometerIn}
                onChange={(e) => {
                  setNewCard({ ...newCard, odometerIn: e.target.value });
                  if (createErrors.odometerIn) setCreateErrors({ ...createErrors, odometerIn: '' });
                }}
                placeholder="42100"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="jc-bay">Bay Assignment</Label>
              <Select
                id="jc-bay"
                value={newCard.bayNumber}
                onChange={(e) => setNewCard({ ...newCard, bayNumber: e.target.value })}
              >
                <option value="Bay 1 (Mechanical Lift)">Bay 1 (Mechanical Lift)</option>
                <option value="Bay 2 (Electrical / Diag)">Bay 2 (Electrical / Diag)</option>
                <option value="Bay 3 (Quick Service)">Bay 3 (Quick Service)</option>
                <option value="Bay 4 (Final Detailing)">Bay 4 (Final Detailing)</option>
              </Select>
            </div>
            {can(PERMISSIONS.MECHANICS_ASSIGN) && (
              <div>
                <Label htmlFor="jc-mech">Assign Internal Technician</Label>
                <Select
                  id="jc-mech"
                  value={newCard.assignedMechanicName}
                  onChange={(e) => setNewCard({ ...newCard, assignedMechanicName: e.target.value })}
                >
                  <option value="">Assign later</option>
                  {mechanics.filter(m => m.isActive).map((m) => (
                    <option key={m.id} value={`${m.fullName} (${m.specialization.split(' ')[0]})`}>
                      {m.fullName} — {m.specialization}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="jc-comp">Customer Complaint</Label>
            <Textarea
              id="jc-comp"
              value={newCard.complaintNotes}
              onChange={(e) => setNewCard({ ...newCard, complaintNotes: e.target.value })}
              placeholder="AC cooling weak during afternoon traffic..."
            />
          </div>
          <div>
            <Label htmlFor="jc-inspection">Vehicle inspection findings</Label>
            <Textarea id="jc-inspection" value={newCard.diagnosisNotes}
              onChange={e => setNewCard({ ...newCard, diagnosisNotes: e.target.value })} />
          </div>
          {feedback && <p role="alert">{feedback}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Open Job Card
            </Button>
          </div>
        </form>
      </Modal>

      {/* Job Card Floor Workflow & Inspection Modal */}
      {selectedCard && (
        <Modal
          isOpen={Boolean(selectedCard)}
          onClose={() => {
            setSelectedCard(null);
            setFeedbackShareUrl('');
            setFeedbackShareError('');
          }}
          maxWidth="2xl"
          title={`${selectedCard.cardNumber} — ${selectedCard.registrationNumber}`}
          description={`${selectedCard.carModel} • Customer: ${selectedCard.customerName}`}
        >
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>{selectedCard.registrationNumber} ? {selectedCard.customerPhone} ? {selectedCard.odometerIn} km</p>
              <div className="flex flex-wrap gap-2">
                {can(PERMISSIONS.INVOICES_GENERATE) && selectedCard.estimateStatus === 'approved' &&
                  ['READY_FOR_DELIVERY', 'COMPLETED'].includes(selectedCard.status) &&
                  <Button variant="outline" size="sm" href={'/dashboard/invoices?jobCard=' + encodeURIComponent(selectedCard.cardNumber)}>Generate invoice</Button>}
                {selectedCard.status === 'COMPLETED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={feedbackShareBusy}
                    onClick={async () => {
                      setFeedbackShareBusy(true);
                      setFeedbackShareError('');
                      try {
                        const res = await fetch('/api/dashboard/feedback/link', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ jobCardId: selectedCard.id }),
                        });
                        const json = await res.json();
                        if (!res.ok || !json.success) {
                          setFeedbackShareError(json.error?.message || 'Unable to generate feedback link');
                        } else {
                          const site = process.env.NEXT_PUBLIC_SITE_URL;
                          const url = new URL('/feedback', site?.startsWith('https://') ? site : window.location.origin);
                          url.hash = json.data.token;
                          setFeedbackShareUrl(url.toString());
                        }
                      } finally {
                        setFeedbackShareBusy(false);
                      }
                    }}
                  >
                    Share Feedback Link
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setPrintCardOpen(true)}>View / PDF / Print</Button>
              </div>
            </div>
            {feedbackShareError && (
              <p className="text-xs font-medium text-red-700" role="alert">{feedbackShareError}</p>
            )}
            {feedbackShareUrl && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-emerald-900 font-medium">Feedback link ready (expires in 14 days):</span>
                <a
                  className="font-semibold text-emerald-800 underline"
                  rel="noopener noreferrer"
                  target="_blank"
                  href={
                    'https://wa.me/' +
                    (/[6-9]\d{9}$/.test(selectedCard.customerPhone.replace(/\D/g, ''))
                      ? '91' + selectedCard.customerPhone.replace(/\D/g, '').slice(-10)
                      : '') +
                    '?text=' +
                    encodeURIComponent(
                      `Namaste ${selectedCard.customerName}, thank you for visiting Shree Ram Motors (${selectedCard.registrationNumber}). Please share your 1-minute service feedback here: ${feedbackShareUrl}`,
                    )
                  }
                >
                  Send via WhatsApp
                </a>
              </div>
            )}
            <p><strong>Customer complaint </strong>{selectedCard.complaintNotes}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="upd-stage">Workflow Stage</Label>
                <Select
                  id="upd-stage"
                  value={selectedCard.status}
                  onChange={(e) =>
                    patchJobCard(
                      { id: selectedCard.id, status: e.target.value },
                      `Moved ${selectedCard.cardNumber} to ${e.target.value}.`,
                    )
                  }
                >
                  {JOB_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
              </div>

              {can(PERMISSIONS.MECHANICS_ASSIGN) && (
                <div>
                  <Label htmlFor="upd-mech">Internal Mechanic</Label>
                  <Select
                    id="upd-mech"
                    value={selectedCard.assignedMechanicName || ''}
                    onChange={(e) =>
                      patchJobCard(
                        { id: selectedCard.id, assignedMechanicName: e.target.value },
                        `Assigned ${e.target.value || 'none'} to ${selectedCard.cardNumber}.`,
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {mechanics.map((m) => (
                      <option
                        key={m.id}
                        value={`${m.fullName} (${m.specialization.split(' ')[0]})`}
                      >
                        {m.fullName}
                      </option>
                    ))}
                  </Select>
                </div>
              )}


            </div>

            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="font-semibold text-[#0F172A]">Inspection &amp; Diagnosis</p>
              <p className="text-[#475569] mt-1">{selectedCard.diagnosisNotes}</p>
            </div>

            {(selectedCard.hasCustomerLink === false || selectedCard.hasVehicleLink === false) && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 space-y-2">
                <p className="font-semibold text-amber-900 text-xs">
                  Customer or vehicle record is not linked yet. Link them before publishing an estimate.
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[180px]">
                    <Label htmlFor="jc-link-phone">Customer 10-digit Phone *</Label>
                    <Input
                      id="jc-link-phone"
                      type="tel"
                      placeholder="9839012345"
                      value={linkPhone}
                      onChange={(e) => setLinkPhone(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={linkBusy}
                    onClick={async () => {
                      setLinkBusy(true);
                      try {
                        await patchJobCard(
                          {
                            id: selectedCard.id,
                            action: 'linkCustomerVehicle',
                            customerPhone: linkPhone.trim() || (selectedCard.customerPhone !== 'On File' ? selectedCard.customerPhone : ''),
                            customerName: selectedCard.customerName,
                            registrationNumber: selectedCard.registrationNumber,
                            carModel: selectedCard.carModel,
                          },
                          `Linked customer & vehicle on ${selectedCard.cardNumber}.`,
                        );
                        setLinkPhone('');
                      } finally {
                        setLinkBusy(false);
                      }
                    }}
                  >
                    Link Customer &amp; Vehicle
                  </Button>
                </div>
              </div>
            )}

            <JobCardPartsPlanner card={selectedCard} canManageStock={can(PERMISSIONS.INVENTORY_CONSUME)}
              onUpdated={card => {
                setSelectedCard(card);
                setJobCards(cards => cards.map(current => current.id === card.id ? card : current));
              }} />

            <JobCardEstimate key={selectedCard.id} card={selectedCard} canManage={can(PERMISSIONS.ESTIMATES_MANAGE)}
              onStatus={estimateStatus => {
                setSelectedCard(current => current && { ...current, estimateStatus });
                setJobCards(cards => cards.map(card => card.id === selectedCard.id ? { ...card, estimateStatus } : card));
              }} />

            <div>
              <p className="font-semibold text-[#0F172A] mb-1.5">Parts &amp; Labor Summary</p>
              <div className="rounded-md border border-[#E2E8F0] divide-y divide-[#E2E8F0]">
                {selectedCard.partsUsed.map((p, idx) => (
                  <div key={idx} className="px-3 py-2 flex justify-between">
                    <span>
                      {p.quantity}x {p.name} ({p.customerSupplied ? 'Customer supplied' : p.partNumber})
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatPaise(p.unitPricePaise * p.quantity)}
                    </span>
                  </div>
                ))}
                {selectedCard.laborItems.map((l, idx) => (
                  <div key={l.id || idx} className="px-3 py-2 flex justify-between bg-[#F8FAFC]">
                    <span>
                      Labor: {l.description}
                      {l.hours ? ` (${l.hours}h)` : ''}
                    </span>
                    <span className="font-semibold tabular-nums">{formatPaise(l.amountPaise)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {selectedCard && printCardOpen && (
        <Modal
          isOpen
          onClose={() => setPrintCardOpen(false)}
          title={`Job Card ${selectedCard.cardNumber}`}
          maxWidth="2xl"
        >
          <JobCardDocument card={selectedCard} />
        </Modal>
      )}
    </div>
  );
}

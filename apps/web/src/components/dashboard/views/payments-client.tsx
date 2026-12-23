'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import { DashboardPageHeader, KpiCard } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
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
  validateMeaningfulName,
  validateMoneyRupees,
} from '@/lib/validation';
import type { WorkshopPaymentDto } from '@/lib/domain-types';

export function PaymentsClient() {
  const [payments, setPayments] = useState<WorkshopPaymentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState('');

  const [form, setForm] = useState({
    invoiceNumber: 'INV-2026-088',
    customerName: 'Rajesh Sharma',
    amountRupees: '9357',
    paymentMethod: 'UPI',
    transactionReference: '',
  });

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard/payments', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setPayments(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const nextErrors: Record<string, string> = {};
    const inv = form.invoiceNumber.trim().toUpperCase();
    if (!inv || inv.length > 60) nextErrors.invoiceNumber = 'Invoice number is required.';
    const custRes = validateMeaningfulName(form.customerName, { labelEn: 'Customer name' });
    const amtRes = validateMoneyRupees(form.amountRupees, { labelEn: 'Collected amount (₹)', allowZero: false });
    collectFieldError(nextErrors, 'customerName', custRes);
    collectFieldError(nextErrors, 'amountPaise', amtRes);
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        invoiceNumber: 'pmt-inv',
        customerName: 'pmt-cust',
        amountPaise: 'pmt-amt',
      });
      return;
    }

    setFeedback('');
    const res = await fetch('/api/dashboard/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceNumber: inv,
        customerName: custRes.value,
        amountPaise: amtRes.value,
        paymentMethod: form.paymentMethod,
        transactionReference: form.transactionReference.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      if (json.error?.fields) setFormErrors(json.error.fields);
      setModalError(json.error?.message || 'Unable to record payment');
    } else {
      setFeedback(
        `Collected ${formatPaise(json.data.amountPaise)} for ${json.data.invoiceNumber} (${json.data.paymentMethod}).`,
      );
      setModalOpen(false);
      setFormErrors({});
      setModalError('');
      loadPayments();
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Counter Payment Collection"
        description="Record UPI, cash, card, and NEFT settlements from customers and automatically mark invoices as paid."
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Collect Payment
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label="Recorded Settlements" value={payments.length} icon={CreditCard} />
        <KpiCard
          label="UPI Counter Collections"
          value={payments.filter((p) => p.status === 'SUCCESS' && p.paymentMethod === 'UPI').length}
          tone="success"
        />
        <KpiCard
          label="Cash / Card Settlements"
          value={payments.filter((p) => p.status === 'SUCCESS' && p.paymentMethod !== 'UPI').length}
        />
      </div>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading payments...</div>
        ) : payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payment settlements yet"
            description="Record customer invoice settlements as vehicles are handed over."
            actionLabel="Collect Payment"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment ID</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Mode &amp; Reference</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-bold text-[#0F172A]">
                    {p.paymentId}
                  </TableCell>
                  <TableCell className="font-mono font-semibold">{p.invoiceNumber}</TableCell>
                  <TableCell className="font-medium text-[#0F172A]">{p.customerName}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{p.paymentMethod}</Badge>
                    <div className="text-[11px] text-[#64748B] mt-0.5 font-mono">
                      {p.transactionReference}
                    </div>
                  </TableCell>
                  <TableCell className="font-bold text-[#0F172A] tabular-nums">
                    {p.status === 'REFUNDED' ? '?' : ''}{formatPaise(p.amountPaise)}
                  </TableCell>
                  <TableCell>{formatDate(p.paidAt)}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === 'REFUNDED' ? 'warning' : 'success'}>{p.status}</Badge>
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
        title="Collect Counter Payment"
      >
        <form onSubmit={handleRecordPayment} noValidate className="space-y-3">
          {modalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {modalError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pmt-inv">Invoice Number *</Label>
              <Input
                id="pmt-inv"
                required
                value={form.invoiceNumber}
                error={formErrors.invoiceNumber}
                onChange={(e) => {
                  setForm({ ...form, invoiceNumber: e.target.value.toUpperCase() });
                  if (formErrors.invoiceNumber) setFormErrors({ ...formErrors, invoiceNumber: '' });
                }}
              />
            </div>
            <div>
              <Label htmlFor="pmt-cust">Customer Name *</Label>
              <Input
                id="pmt-cust"
                required
                value={form.customerName}
                error={formErrors.customerName}
                onChange={(e) => {
                  setForm({ ...form, customerName: e.target.value });
                  if (formErrors.customerName) setFormErrors({ ...formErrors, customerName: '' });
                }}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pmt-amt">Amount Collected (₹) *</Label>
              <Input
                id="pmt-amt"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.amountRupees}
                error={formErrors.amountPaise}
                onChange={(e) => {
                  setForm({ ...form, amountRupees: e.target.value });
                  if (formErrors.amountPaise) setFormErrors({ ...formErrors, amountPaise: '' });
                }}
              />
            </div>
            <div>
              <Label htmlFor="pmt-mode">Payment Method</Label>
              <Select
                id="pmt-mode"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="UPI">UPI</option>
                <option value="CASH">CASH</option>
                <option value="CARD">CARD</option>
                <option value="NET_BANKING">NET BANKING</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="pmt-ref">Transaction / Receipt Reference</Label>
            <Input
              id="pmt-ref"
              value={form.transactionReference}
              onChange={(e) => setForm({ ...form, transactionReference: e.target.value })}
              placeholder="Optional UPI / POS slip ref"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Record Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

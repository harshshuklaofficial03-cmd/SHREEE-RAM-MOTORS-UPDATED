'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Receipt } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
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
  getDefaultGstPricingMode,
  validateGstPricingInput,
  type GstPricingMode,
  type InvoiceType,
} from '@/lib/gst-pricing';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';
import { invoiceBalance } from '@/lib/invoice-balance';
import { CounterReturnForm } from './counter-return-form';
import { InvoiceDocument } from '@/components/invoice-document';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { validateMoneyRupees } from '@/lib/validation';

interface DiscountPolicyInfo {
  managerMaxDiscountPercent: number;
  managerMaxDiscountPaise: number;
  gstEnabled: boolean;
  gstRatePercent: number;
}

export function InvoicesClient() {
  const { can, isAdmin } = useRole();
  const [invoices, setInvoices] = useState<WorkshopInvoiceDto[]>([]);
  const [policy, setPolicy] = useState<DiscountPolicyInfo>();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [jobCardNumber, setJobCardNumber] = useState('');
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('REGULAR');
  const [gstPricingMode, setGstPricingMode] = useState<GstPricingMode>(getDefaultGstPricingMode('REGULAR'));
  const [gstExemptionReason, setGstExemptionReason] = useState('');
  const [eligible, setEligible] = useState<{ jobCardNumber: string; customerName: string; registrationNumber: string }[]>([]);
  const [view, setView] = useState<{ invoice: WorkshopInvoiceDto; customerUdhaarPaise: number }>();
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState('');
  const [method, setMethod] = useState('CASH');
  const [reference, setReference] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [feedbackShareUrl, setFeedbackShareUrl] = useState('');
  const [createInvErrors, setCreateInvErrors] = useState<{ jobCardNumber?: string; exemptReason?: string }>({});
  const [payError, setPayError] = useState('');
  const paymentRef = React.useRef('');
  const balance = view ? invoiceBalance(view.invoice) : 0;
  const canSell = can(PERMISSIONS.INVENTORY_AVAILABILITY_READ) && can(PERMISSIONS.INVENTORY_CONSUME) && can(PERMISSIONS.PAYMENTS_COLLECT);

  useEffect(() => {
    const fromJobCard = new URLSearchParams(window.location.search).get('jobCard');
    if (fromJobCard) { setJobCardNumber(fromJobCard); setModalOpen(true); }
    const invoiceId = new URLSearchParams(window.location.search).get('invoice');
    if (invoiceId) void openInvoice(invoiceId).catch(() => setFeedback('Could not open the invoice.'));

  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    fetch('/api/dashboard/invoices?eligible=1').then(async response => {
      if (response.ok) setEligible((await response.json()).data);
    }).catch(() => setFeedback('Could not load eligible job cards. You can enter a job card number directly.'));
  }, [modalOpen]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
      const res = await fetch(`/api/dashboard/invoices${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setInvoices(json.data.items);
        if (json.data.discountPolicy) setPolicy(json.data.discountPolicy);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  async function send(url: string, method: 'POST' | 'PATCH', body: object) {
    const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error?.message || 'Invoice request failed');
    return json.data;
  }

  async function openInvoice(id: string) {
    const response = await fetch('/api/dashboard/invoices?id=' + encodeURIComponent(id), { cache: 'no-store' });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error?.message || 'Could not load the invoice');
    setFeedbackShareUrl('');
    setShareUrl('');
    setView(json.data);
  }

  const perform = async (task: () => Promise<void>) => {
    setBusy(true); setFeedback('');
    try { await task(); }
    catch (error) { setFeedback(error instanceof Error ? error.message : 'Invoice request failed'); }
    finally { setBusy(false); }
  };

  const handleCreateInvoice = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrs: { jobCardNumber?: string; exemptReason?: string } = {};
    if (!jobCardNumber.trim()) nextErrs.jobCardNumber = 'Choose or enter a job card number.';
    const gstErr = validateGstPricingInput(gstPricingMode, gstExemptionReason);
    if (gstErr) nextErrs.exemptReason = gstErr;
    setCreateInvErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) {
      if (nextErrs.jobCardNumber) document.getElementById('inv-jc')?.focus();
      else document.getElementById('inv-gst-exempt-reason')?.focus();
      return;
    }
    void perform(async () => {
      const data = await send('/api/dashboard/invoices', 'POST', {
        jobCardNumber: jobCardNumber.trim().toUpperCase(),
        invoiceType,
        gstPricingMode,
        gstExemptionReason: gstPricingMode === 'EXEMPT' ? gstExemptionReason.trim() : undefined,
      });
      setModalOpen(false);
      setJobCardNumber('');
      setGstExemptionReason('');
      setCreateInvErrors({});
      await openInvoice(data.invoice.id);
      await loadInvoices();
      if (data.gstinRequired) setFeedback('Draft saved. Configure a valid GSTIN before issuing the tax invoice.');
    });
  };

  const requestShare = () => view && perform(async () => {
    const { token } = await send('/api/dashboard/invoices', 'PATCH', { id: view.invoice.id, action: 'SHARE' });
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    const url = new URL('/invoice-view', site?.startsWith('https://') ? site : window.location.origin);
    url.hash = token;
    setShareUrl(url.toString());
  });

  const requestFeedbackShare = () => view?.invoice.jobCardId && perform(async () => {
    const data = await send('/api/dashboard/feedback/link', 'POST', { jobCardId: view.invoice.jobCardId });
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    const url = new URL('/feedback', site?.startsWith('https://') ? site : window.location.origin);
    url.hash = data.token;
    setFeedbackShareUrl(url.toString());
  });

  function collectPayment(event: React.FormEvent) {
    event.preventDefault();
    if (!view) return;
    const payRes = validateMoneyRupees(payment, {
      labelEn: 'Payment amount (₹)',
      minRupees: 0.01,
      maxRupees: balance / 100,
      allowZero: false,
    });
    if (!payRes.valid) {
      setPayError(payRes.error || 'Enter a valid payment amount up to the open balance.');
      document.getElementById('invoice-payment')?.focus();
      return;
    }
    setPayError('');
    void perform(async () => {
      paymentRef.current ||= 'INVOICE-' + crypto.randomUUID();
      await send('/api/dashboard/payments', 'POST', {
        invoiceNumber: view.invoice.invoiceNumber, customerName: view.invoice.customerName,
        amountPaise: payRes.value, paymentMethod: method,
        transactionReference: reference.trim() || paymentRef.current,
      });
      paymentRef.current = '';
      setPayment('');
      setReference('');
      setPayError('');
      await openInvoice(view.invoice.id);
      await loadInvoices();
    });
  }

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Billing & GST Invoices"
        description="Generate invoices from approved job cards after quality check and track customer balances."
        actions={<div className="flex flex-wrap gap-2">
          {canSell && <Button variant="outline" size="sm" href="/dashboard/invoices/counter">Counter sale</Button>}
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Generate Invoice
          </Button>
        </div>}
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <FilterBar>
        <div className="sm:col-span-4">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Invoices</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent / Awaiting Payment</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
          </Select>
        </div>
        <div className="sm:col-span-8 flex items-center justify-end text-xs text-[#64748B]">
          {policy && (policy.gstEnabled ? "Configured GST " + policy.gstRatePercent + "%" : "GST disabled")}
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No matching invoices"
            description="Generate an itemized invoice for a quality-checked job card."
            actionLabel="Generate Invoice"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice &amp; Job Card</TableHead>
                <TableHead>Customer &amp; Vehicle</TableHead>
                <TableHead>Subtotal &amp; GST</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Grand Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Balance due</TableHead>
                <TableHead className="text-right">Invoice</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <div className="font-mono font-bold text-[#0F172A]">{inv.invoiceNumber}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {inv.saleSource === 'counter' ? 'Counter sale' : inv.jobCardNumber} • {formatDate(inv.issueDate)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">{inv.customerName}</div>
                    <div className="text-[11px] text-[#64748B]">
                      {inv.registrationNumber} • {inv.carModel}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <div>{formatPaise(inv.subtotalPaise)}</div>
                    <div className="text-[11px] text-[#64748B]">
                      + {formatPaise(inv.gstPaise)} GST
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <div>{formatPaise(inv.discountPaise)}</div>
                    {inv.discountApprovalStatus === 'pending' && (
                      <Badge variant="warning" className="mt-1">
                        Req: {formatPaise(inv.requestedDiscountPaise || 0)}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-bold text-[#0F172A] tabular-nums">
                    {formatPaise(inv.totalAmountPaise)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        inv.status === 'PAID'
                          ? 'success'
                          : inv.status === 'OVERDUE'
                            ? 'error'
                            : inv.status === 'SENT'
                              ? 'info'
                              : 'outline'
                      }
                    >
                      {inv.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{inv.status === 'DRAFT' ? '?' : formatPaise(invoiceBalance(inv))}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => perform(async () => {
                      setShareUrl(''); setPayment(''); setReference(''); paymentRef.current = '';
                      await openInvoice(inv.id);
                    })}>View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal isOpen={modalOpen} onClose={() => { setModalOpen(false); setCreateInvErrors({}); }} title="Generate invoice"
        description="Actual parts, labour, approved discount and GST come from the job card and its approved estimate.">
        <form noValidate onSubmit={handleCreateInvoice} className="space-y-3">
          <Label htmlFor="inv-jc">Job card number</Label>
          <Input id="inv-jc" list="eligible-invoice-cards" required value={jobCardNumber} error={createInvErrors.jobCardNumber}
            onChange={event => { setJobCardNumber(event.target.value); if (createInvErrors.jobCardNumber) setCreateInvErrors({ ...createInvErrors, jobCardNumber: '' }); }} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="inv-type">Billing type</Label>
              <Select id="inv-type" value={invoiceType} onChange={event => {
                const nextType = event.target.value as InvoiceType;
                setInvoiceType(nextType);
                setGstPricingMode(getDefaultGstPricingMode(nextType));
              }}>
                <option value="REGULAR">Regular Service (Default: Inclusive)</option>
                <option value="INSURANCE">Insurance Claim (Default: Exclusive)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="inv-gst-mode">GST pricing mode</Label>
              <Select id="inv-gst-mode" value={gstPricingMode} onChange={event => setGstPricingMode(event.target.value as GstPricingMode)}>
                <option value="INCLUSIVE">GST Inclusive</option>
                <option value="EXCLUSIVE">GST Exclusive</option>
                <option value="EXEMPT">Legally Exempt</option>
              </Select>
            </div>
            {gstPricingMode === 'EXEMPT' && (
              <div className="sm:col-span-2">
                <Label htmlFor="inv-gst-exempt-reason">Legal exemption reason</Label>
                <Input id="inv-gst-exempt-reason" required maxLength={200} value={gstExemptionReason} error={createInvErrors.exemptReason}
                  placeholder="Enter statutory exemption reference or reason"
                  onChange={event => { setGstExemptionReason(event.target.value); if (createInvErrors.exemptReason) setCreateInvErrors({ ...createInvErrors, exemptReason: '' }); }} />
              </div>
            )}
          </div>
          <datalist id="eligible-invoice-cards">
            {eligible.map(card => <option key={card.jobCardNumber} value={card.jobCardNumber}>
              {card.customerName} ? {card.registrationNumber}
            </option>)}
          </datalist>
          {feedback && <p role="alert">{feedback}</p>}
          <Button type="submit" variant="accent" disabled={busy}>Generate invoice</Button>
        </form>
      </Modal>

      {view && <Modal isOpen onClose={() => { setView(undefined); setShareUrl(''); setFeedback(''); }}
        title={'Invoice ' + view.invoice.invoiceNumber} maxWidth="2xl">
        <div className="space-y-4">
          <InvoiceDocument invoice={view.invoice} />
          {feedback && <p role="status">{feedback}</p>}
          {view.invoice.discountApprovalStatus === 'pending' && can(PERMISSIONS.DISCOUNT_APPROVE) &&
            <Button variant="outline" disabled={busy} onClick={() => perform(async () => {
              await send('/api/dashboard/invoices', 'PATCH', { id: view.invoice.id, action: 'REJECT_DISCOUNT' });
              await openInvoice(view.invoice.id);
              await loadInvoices();
            })}>Reject requested discount</Button>}
          {view.invoice.status === 'DRAFT' ? <Button variant="accent" disabled={busy} onClick={() => perform(async () => {
            await send('/api/dashboard/invoices', 'PATCH', { id: view.invoice.id, action: 'ISSUE_DRAFT' });
            await openInvoice(view.invoice.id);
            await loadInvoices();
          })}>Issue invoice</Button> : <>
            {isAdmin && view.invoice.saleSource === 'counter' && <CounterReturnForm key={view.invoice.id} invoice={view.invoice}
              onUpdated={invoice => {
                setView(current => current && ({ ...current, invoice }));
                void openInvoice(invoice.id).catch(() => setFeedback('Return saved. Reopen the invoice to refresh the customer balance.'));
                void loadInvoices();
              }} />}
            <p>Customer udhaar across open invoices <strong>{formatPaise(view.customerUdhaarPaise)}</strong></p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" disabled={busy} onClick={requestShare}>Prepare WhatsApp link</Button>
              {view.invoice.jobCardId && view.invoice.jobCardStatus === 'delivered' && (
                view.invoice.feedbackSubmitted ? (
                  <Badge variant="success">Feedback Submitted</Badge>
                ) : (
                  <Button variant="outline" disabled={busy} onClick={requestFeedbackShare}>
                    Prepare Feedback WhatsApp link
                  </Button>
                )
              )}
            </div>
            {shareUrl && <div className="space-y-2">
              {shareUrl.startsWith('http:') && <p>Configure a customer-accessible HTTPS URL before sharing outside this computer.</p>}
              <a className="font-semibold text-green-800 underline" rel="noopener noreferrer" target="_blank"
                href={'https://wa.me/' + (/[6-9]\d{9}$/.test(view.invoice.customerPhone.replace(/\D/g, ''))
                  ? '91' + view.invoice.customerPhone.replace(/\D/g, '').slice(-10) : '') +
                  '?text=' + encodeURIComponent('Shree Ram Motors invoice ' + view.invoice.invoiceNumber + ' ' + shareUrl)}>
                Share on WhatsApp
              </a>
            </div>}
            {feedbackShareUrl && <div className="space-y-1">
              <a className="font-semibold text-emerald-700 underline" rel="noopener noreferrer" target="_blank"
                href={'https://wa.me/' + (/[6-9]\d{9}$/.test(view.invoice.customerPhone.replace(/\D/g, ''))
                  ? '91' + view.invoice.customerPhone.replace(/\D/g, '').slice(-10) : '') +
                  '?text=' + encodeURIComponent(
                    `Namaste ${view.invoice.customerName}, thank you for visiting Shree Ram Motors (${view.invoice.registrationNumber}). Please share your 1-minute service feedback here: ${feedbackShareUrl}`
                  )}>
                Share Feedback on WhatsApp
              </a>
            </div>}
            {balance > 0 && can(PERMISSIONS.PAYMENTS_COLLECT) && <form noValidate onSubmit={collectPayment} className="space-y-2 border-t pt-3">
              <h3 className="font-semibold">Record payment</h3>
              <Label htmlFor="invoice-payment">Amount (₹)</Label>
              <div className="flex gap-2 items-start">
                <Input id="invoice-payment" type="number" step="0.01" min="0.01" max={balance / 100} required value={payment} error={payError}
                  onChange={event => { setPayment(event.target.value); if (payError) setPayError(''); }} />
                <Button variant="outline" size="sm" onClick={() => { setPayment((balance / 100).toFixed(2)); setPayError(''); }}>Use full balance</Button>
              </div>
              <Label htmlFor="invoice-method">Payment method</Label>
              <Select id="invoice-method" value={method} onChange={event => setMethod(event.target.value)}>
                <option value="CASH">Cash</option><option value="UPI">UPI</option>
                <option value="CARD">Card</option><option value="NET_BANKING">Net banking</option>
              </Select>
              <Label htmlFor="invoice-ref">Payment reference</Label>
              <Input id="invoice-ref" value={reference} onChange={event => setReference(event.target.value)} />
              <Button type="submit" disabled={busy}>Record payment</Button>
            </form>}
          </>}
        </div>
      </Modal>}
    </div>
  );
}

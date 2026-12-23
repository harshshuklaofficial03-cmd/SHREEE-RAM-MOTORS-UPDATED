'use client';

import { useEffect, useState } from 'react';
import { EstimateDocument } from '@/components/documents/estimate-document';
import { RepairEstimateSummary } from '@/components/repair-estimate-summary';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { buildEstimateApprovalUrl } from '@/lib/document-utils';
import { validateDiscountPaise, validateMoneyRupees } from '@/lib/validation';
import type { RepairEstimate, WorkshopJobCardDto } from '@/lib/domain-types';

const endpoint = '/api/dashboard/job-cards/estimate';

export function JobCardEstimate({ card, canManage, onStatus }: {
  card: WorkshopJobCardDto;
  canManage: boolean;
  onStatus: (status: WorkshopJobCardDto['estimateStatus']) => void;
}) {
  const [estimate, setEstimate] = useState<RepairEstimate | null>(null);
  const [discount, setDiscount] = useState('0');
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [feedback, setFeedback] = useState('');
  const [discountError, setDiscountError] = useState('');
  const [noteError, setNoteError] = useState('');
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const closed = ['READY_FOR_DELIVERY', 'COMPLETED'].includes(card.status);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '?id=' + encodeURIComponent(card.id), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        setEstimate(data);
        if (data) {
          setDiscount(String(data.discountPaise / 100));
          const syncedStatus = data.status === 'draft' ? 'none' : data.status;
          if (syncedStatus !== (card.estimateStatus || 'none')) {
            onStatus(syncedStatus);
          }
        }
        if (data?.status !== 'sent') setLink('');
      })
      .catch(() => { if (!controller.signal.aborted) setFeedback('Could not load the estimate.'); });
    return () => controller.abort();
  }, [card.id, card.estimateStatus]);

  const plannedSubtotalPaise =
    card.laborItems.reduce((sum, i) => sum + (i.amountPaise || 0), 0) +
    (card.reservations || []).reduce((sum, r) => sum + (r.unitPricePaise || 0) * (r.quantity || 0), 0);

  async function submit(action: 'publish' | 'approved' | 'rejected') {
    setFeedback('');
    setDiscountError('');
    setNoteError('');

    let discountPaise = 0;
    if (action === 'publish') {
      const moneyRes = validateMoneyRupees(discount, { labelEn: 'Discount (₹)', allowZero: true });
      if (!moneyRes.valid) {
        setDiscountError(moneyRes.error || 'Enter a valid non-negative discount.');
        document.getElementById('repair-discount')?.focus();
        return;
      }
      if (plannedSubtotalPaise > 0) {
        const capRes = validateDiscountPaise(moneyRes.value, plannedSubtotalPaise);
        if (!capRes.valid) {
          setDiscountError(capRes.error || 'Discount exceeds estimate subtotal.');
          document.getElementById('repair-discount')?.focus();
          return;
        }
      }
      discountPaise = moneyRes.value;
    } else {
      if (note.trim().length < 2) {
        setNoteError('Enter a brief note explaining the in-person decision (at least 2 characters).');
        document.getElementById('repair-decision-note')?.focus();
        return;
      }
    }

    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: card.id, action, revision: estimate?.revision, note: note.trim(),
          discountPaise }),
      });
      const json = await response.json();
      if (!response.ok) { setFeedback(json.error?.message || 'Estimate update failed.'); return; }
      const updated: RepairEstimate = json.data.estimate;
      setEstimate(updated);
      onStatus(updated.status === 'draft' ? 'none' : updated.status);
      setNote('');
      if (json.data.token) {
        setLink(buildEstimateApprovalUrl(json.data.token));
      } else {
        setLink('');
      }
    } catch {
      setFeedback('Unable to confirm the estimate update. Reopen the job card to check it.');
    } finally { setBusy(false); }
  }

  const phone = card.customerPhone.replace(/\D/g, '').slice(-10);
  const message = 'Please review repair estimate ' + estimate?.estimateNumber + ' for revision ' + estimate?.revision + ': ' + link;
  return <section className="space-y-3 rounded-md border border-[#E2E8F0] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Repair estimate</h3>
      {estimate && (
        <Button type="button" size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>
          View / PDF / Print Estimate
        </Button>
      )}
    </div>
    {estimate && <RepairEstimateSummary estimate={estimate} />}
    {estimate?.status === 'draft' && <p>The plan changed. Publish a new revision and obtain fresh approval before issuing parts.</p>}
    {canManage && !closed && <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); void submit('publish'); }}>
      <div><Label htmlFor="repair-discount">Discount (₹)</Label>
        <Input id="repair-discount" type="number" min={0} step={0.01} required value={discount}
          error={discountError}
          onChange={event => {
            setDiscount(event.target.value);
            if (discountError) setDiscountError('');
          }} />
      </div>
      <Button type="submit" size="sm" disabled={busy}>{estimate ? 'Publish new revision' : 'Publish estimate'}</Button>
    </form>}
    {link && estimate?.status === 'sent' && <div className="space-y-2">
      <Label htmlFor="repair-approval-link">Customer approval link</Label>
      <Input id="repair-approval-link" value={link} readOnly onFocus={event => event.target.select()} />
      {/^http:/.test(link) && <p>This link uses the local site. Configure a customer-accessible HTTPS site URL before sharing externally.</p>}
      <a className="font-semibold text-green-800 underline" rel="noopener noreferrer" target="_blank"
        href={'https://wa.me/' + (/^[6-9]\d{9}$/.test(phone) ? '91' + phone : '') + '?text=' + encodeURIComponent(message)}>
        Share on WhatsApp
      </a>
    </div>}
    {canManage && !closed && estimate?.status === 'sent' && <div className="space-y-2">
      <Label htmlFor="repair-decision-note">In-person decision note</Label>
      <Input id="repair-decision-note" maxLength={500} value={note} error={noteError}
        onChange={event => {
          setNote(event.target.value);
          if (noteError) setNoteError('');
        }} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => submit('approved')}>Record in-person approval</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => submit('rejected')}>Record in-person rejection</Button>
      </div>
    </div>}
    {feedback && <p role="alert">{feedback}</p>}
    {previewOpen && estimate && (
      <Modal
        isOpen
        onClose={() => setPreviewOpen(false)}
        title={`Estimate ${estimate.estimateNumber} (Rev ${estimate.revision})`}
        maxWidth="2xl"
      >
        <EstimateDocument card={card} estimate={estimate} approvalUrl={link || undefined} />
      </Modal>
    )}
  </section>;
}

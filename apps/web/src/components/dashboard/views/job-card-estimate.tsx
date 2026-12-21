'use client';

import { useEffect, useState } from 'react';
import { RepairEstimateSummary } from '@/components/repair-estimate-summary';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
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
  const [busy, setBusy] = useState(false);
  const closed = ['READY_FOR_DELIVERY', 'COMPLETED'].includes(card.status);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + '?id=' + encodeURIComponent(card.id), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        setEstimate(data);
        if (data) setDiscount(String(data.discountPaise / 100));
        if (data?.status !== 'sent') setLink('');
      })
      .catch(() => { if (!controller.signal.aborted) setFeedback('Could not load the estimate.'); });
    return () => controller.abort();
  }, [card.id, card.estimateStatus]);

  async function submit(action: 'publish' | 'approved' | 'rejected') {
    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: card.id, action, revision: estimate?.revision, note,
          discountPaise: Math.round(Number(discount) * 100) }),
      });
      const json = await response.json();
      if (!response.ok) { setFeedback(json.error?.message || 'Estimate update failed.'); return; }
      const updated: RepairEstimate = json.data.estimate;
      setEstimate(updated);
      onStatus(updated.status === 'draft' ? 'none' : updated.status);
      setNote('');
      if (json.data.token) {
        const configured = process.env.NEXT_PUBLIC_SITE_URL;
        const origin = configured && /^https:\/\//i.test(configured) ? configured : window.location.origin;
        const url = new URL('/estimate-approval', origin);
        url.hash = json.data.token;
        setLink(url.toString());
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
    <h3 className="font-semibold">Repair estimate</h3>
    {estimate && <RepairEstimateSummary estimate={estimate} />}
    {estimate?.status === 'draft' && <p>The plan changed. Publish a new revision and obtain fresh approval before issuing parts.</p>}
    {canManage && !closed && <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); void submit('publish'); }}>
      <div><Label htmlFor="repair-discount">Discount (₹)</Label>
        <Input id="repair-discount" type="number" min={0} step={0.01} required value={discount}
          onChange={event => setDiscount(event.target.value)} />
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
      <Input id="repair-decision-note" maxLength={500} value={note} onChange={event => setNote(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || !note.trim()} onClick={() => submit('approved')}>Record in-person approval</Button>
        <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={() => submit('rejected')}>Record in-person rejection</Button>
      </div>
    </div>}
    {feedback && <p role="alert">{feedback}</p>}
  </section>;
}

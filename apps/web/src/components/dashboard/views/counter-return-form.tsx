'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';
import { counterReturnAmounts, netInvoiceAmount } from '@/lib/invoice-balance';
import { formatPaise } from '@/lib/utils';
import { collectFieldError, validateIntegerInput, validateMeaningfulText } from '@/lib/validation';

export function CounterReturnForm({ invoice, onUpdated }: {
  invoice: WorkshopInvoiceDto;
  onUpdated: (invoice: WorkshopInvoiceDto) => void;
}) {
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(false);
  const [method, setMethod] = useState('CASH');
  const [reference, setReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const requestKey = useRef('');
  const items = invoice.items?.filter(line => line.id && (line.returnedQuantity || 0) < line.quantity) || [];
  const line = items.find(item => item.id === itemId) || items[0];
  if (!line) return null;
  const count = Number(quantity);
  const remaining = line.quantity - (line.returnedQuantity || 0);
  const validCount = Number.isSafeInteger(count) && count > 0 && count <= remaining;
  const { creditPaise, gstPaise } = validCount ? counterReturnAmounts(line, count) : { creditPaise: 0, gstPaise: 0 };
  const refundPaise = Math.max(0, (invoice.paidAmountPaise || 0) - (netInvoiceAmount(invoice) - creditPaise));

  async function save(event: FormEvent) {
    event.preventDefault();
    const errs: Record<string, string> = {};
    const qtyRes = validateIntegerInput(quantity, { labelEn: 'Return quantity', min: 1, max: Math.max(1, remaining) });
    const reasonRes = validateMeaningfulText(reason, { labelEn: 'Return reason', minLen: 2, maxLen: 300, minLetters: 1 });
    collectFieldError(errs, 'quantity', qtyRes);
    collectFieldError(errs, 'reason', reasonRes);
    if (refundPaise > 0 && method === 'UPI' && !reference.trim()) {
      errs.reference = 'Enter the UPI refund reference.';
    }
    if (refundPaise > 0 && !confirmed) {
      errs.confirmed = 'Confirm that the stated refund was already paid.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    requestKey.current ||= crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/dashboard/invoices/counter', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestKey: requestKey.current, id: invoice.id, itemId: line?.id, quantity: qtyRes.value,
          reason: reasonRes.value, restock, expectedRefundPaise: refundPaise, refundMethod: method, refundReference: reference.trim(), refundConfirmed: confirmed }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error?.message || 'Could not record the return.');
      requestKey.current = '';
      setOpen(false);
      setReason('');
      setReference('');
      setQuantity('1');
      setConfirmed(false);
      setRestock(false);
      onUpdated(json.data.invoice);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to confirm the return.'); }
    finally { setBusy(false); }
  }

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Record counter return</Button>;
  return <form noValidate onSubmit={save} className="grid gap-3 rounded border p-3 sm:grid-cols-2">
    <div><Label htmlFor="counter-return-item">Sold item</Label>
      <Select id="counter-return-item" value={line.id} onChange={event => { setItemId(event.target.value); setConfirmed(false); }}>
        {items.map(item => <option key={item.id} value={item.id}>{item.sku} · {item.description}</option>)}
      </Select>
    </div>
    <div><Label htmlFor="counter-return-quantity">Return quantity</Label>
      <Input id="counter-return-quantity" type="number" value={quantity} error={fieldErrors.quantity} min={1} max={remaining} required
        onChange={event => { setQuantity(event.target.value); setConfirmed(false); if (fieldErrors.quantity) setFieldErrors({ ...fieldErrors, quantity: '' }); }} />
    </div>
    <div><Label htmlFor="counter-return-reason">Reason</Label>
      <Input id="counter-return-reason" value={reason} error={fieldErrors.reason} maxLength={300} required
        onChange={event => { setReason(event.target.value); if (fieldErrors.reason) setFieldErrors({ ...fieldErrors, reason: '' }); }} />
    </div>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={restock} onChange={event => setRestock(event.target.checked)} />
      Return resellable goods to stock
    </label>
    <p className="sm:col-span-2">Return credit {formatPaise(creditPaise)} including GST {formatPaise(gstPaise)}. Refund due {formatPaise(refundPaise)}.</p>
    {refundPaise > 0 && <>
      <div><Label htmlFor="counter-refund-method">Refund method</Label>
        <Select id="counter-refund-method" value={method} onChange={event => { setMethod(event.target.value); setConfirmed(false); }}>
          <option value="CASH">Cash</option><option value="UPI">UPI</option>
        </Select>
      </div>
      <div><Label htmlFor="counter-refund-reference">Refund reference</Label>
        <Input id="counter-refund-reference" value={reference} error={fieldErrors.reference} required={method === 'UPI'} maxLength={100}
          onChange={event => { setReference(event.target.value); setConfirmed(false); if (fieldErrors.reference) setFieldErrors({ ...fieldErrors, reference: '' }); }} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" checked={confirmed} onChange={event => { setConfirmed(event.target.checked); if (fieldErrors.confirmed) setFieldErrors({ ...fieldErrors, confirmed: '' }); }} />
        Confirm the stated refund was already paid to the customer
      </label>
      {fieldErrors.confirmed && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{fieldErrors.confirmed}</p>}
    </>}
    {error && <p role="alert" className="sm:col-span-2">{error}</p>}
    <Button type="submit" variant="accent" disabled={busy}>Confirm return</Button>
    <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
  </form>;
}

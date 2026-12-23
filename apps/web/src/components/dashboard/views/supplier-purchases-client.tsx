'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-ui';
import { BarcodeCamera } from '@/components/dashboard/barcode-camera';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { InventoryItemDto } from '@/lib/auth/redaction';
import { MAX_PURCHASE_ATTACHMENT_BYTES, type PurchaseDto, type SupplierBalanceDto } from '@/lib/purchase-types';
import { formatPaise } from '@/lib/utils';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateIntegerInput,
  validateIsoCalendarDate,
  validateMeaningfulName,
  validateMoneyRupees,
} from '@/lib/validation';

const endpoint = '/api/dashboard/inventory/purchases';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Purchase request failed');
  return result.data;
}

type FormLine = { product: InventoryItemDto; quantity: string; rate: string; gst: string };

function PurchaseForm({ suppliers, onSaved }: { suppliers: SupplierBalanceDto[]; onSaved: (purchase: PurchaseDto) => void }) {
  const [supplier, setSupplier] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format());
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<InventoryItemDto[]>([]);
  const [selected, setSelected] = useState('');
  const [lines, setLines] = useState<FormLine[]>([]);
  const [attachment, setAttachment] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [searchError, setSearchError] = useState('');
  const product = catalog.find(item => item.id === selected) || catalog[0];

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request<{ items: InventoryItemDto[] }>('/api/dashboard/inventory?' + new URLSearchParams({ q: query, limit: '30' }),
        { signal: controller.signal }).then(data => {
          if (controller.signal.aborted) return;
          const needle = query.trim().toUpperCase();
          const exact = data.items.find(item => item.barcode === needle || item.partNumber === needle);
          setCatalog(exact ? [exact, ...data.items.filter(item => item.id !== exact.id)] : data.items);
          setSearchError('');
        }).catch(() => { if (!controller.signal.aborted) setSearchError('Could not load products.'); });
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  function search(value: string) {
    if (value === query) return;
    setCatalog([]);
    setSelected('');
    setQuery(value);
  }

  function updateLine(id: string, values: Partial<FormLine>) {
    setLines(current => current.map(line => line.product.id === id ? { ...line, ...values } : line));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const nextErrors: Record<string, string> = {};
    const supRes = validateMeaningfulName(supplier, { labelEn: 'Supplier name', minLen: 2, maxLen: 120 });
    const invNo = invoiceNumber.trim().toUpperCase();
    const dateRes = validateIsoCalendarDate(invoiceDate, { labelEn: 'Invoice date', required: true });
    collectFieldError(nextErrors, 'supplier', supRes);
    if (!invNo || invNo.length > 80) nextErrors.invoiceNumber = 'Supplier invoice number is required.';
    collectFieldError(nextErrors, 'invoiceDate', dateRes);

    const parsedLines: Array<{ inventoryId: string; quantity: number; ratePaise: number; gstPercent: number }> = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const qRes = validateIntegerInput(line.quantity, { labelEn: 'Quantity', min: 1, max: 100000 });
      const rRes = validateMoneyRupees(line.rate, { labelEn: 'Purchase rate (₹)', allowZero: true });
      const gstNum = Number(line.gst);
      if (!qRes.valid) nextErrors[`qty_${i}`] = qRes.error || 'Invalid quantity.';
      if (!rRes.valid) nextErrors[`rate_${i}`] = rRes.error || 'Invalid rate.';
      if (!Number.isFinite(gstNum) || gstNum < 0 || gstNum > 100) nextErrors[`gst_${i}`] = 'GST % must be 0–100.';
      if (qRes.valid && rRes.valid && Number.isFinite(gstNum) && gstNum >= 0 && gstNum <= 100) {
        parsedLines.push({
          inventoryId: line.product.id,
          quantity: qRes.value,
          ratePaise: rRes.value,
          gstPercent: gstNum,
        });
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        supplier: 'purchase-supplier',
        invoiceNumber: 'purchase-number',
        invoiceDate: 'purchase-date',
      });
      return;
    }

    setBusy(true);
    try {
      if (attachment && attachment.size > MAX_PURCHASE_ATTACHMENT_BYTES) {
        throw new Error('Upload a file up to 4 MB.');
      }
      const body = new FormData();
      body.set('purchase', JSON.stringify({
        supplier: supRes.value, invoiceNumber: invNo, invoiceDate: dateRes.value, lines: parsedLines,
      }));
      if (attachment) body.set('attachment', attachment);
      onSaved(await request<PurchaseDto>(endpoint, { method: 'POST', body }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the purchase.');
    } finally { setBusy(false); }
  }

  return <form noValidate onSubmit={submit} className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      <div><Label htmlFor="purchase-supplier">Supplier name</Label>
        <Input id="purchase-supplier" required maxLength={120} list="purchase-suppliers" value={supplier} error={fieldErrors.supplier}
          onChange={e => { setSupplier(e.target.value); if (fieldErrors.supplier) setFieldErrors({ ...fieldErrors, supplier: '' }); }} />
        <datalist id="purchase-suppliers">{suppliers.map(s => <option key={s.supplier} value={s.supplier} />)}</datalist>
      </div>
      <div><Label htmlFor="purchase-number">Supplier invoice number</Label>
        <Input id="purchase-number" required maxLength={80} value={invoiceNumber} error={fieldErrors.invoiceNumber}
          onChange={e => { setInvoiceNumber(e.target.value); if (fieldErrors.invoiceNumber) setFieldErrors({ ...fieldErrors, invoiceNumber: '' }); }} />
      </div>
      <div><Label htmlFor="purchase-date">Invoice date</Label>
        <Input id="purchase-date" type="date" required value={invoiceDate} error={fieldErrors.invoiceDate}
          onChange={e => { setInvoiceDate(e.target.value); if (fieldErrors.invoiceDate) setFieldErrors({ ...fieldErrors, invoiceDate: '' }); }} />
      </div>
    </div>
    <div>
      <Label htmlFor="purchase-attachment">Original invoice PDF or photo (up to 4 MB)</Label>
      <Input id="purchase-attachment" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={e => setAttachment(e.target.files?.[0])} />
    </div>
    <div className="space-y-2 rounded border p-3">
      <Label htmlFor="purchase-product-search">Find product by barcode, SKU or name</Label>
      <div className="flex flex-wrap gap-2">
        <Input id="purchase-product-search" value={query} onChange={e => search(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} className="flex-1" />
        <BarcodeCamera onScan={search} />
      </div>
      {searchError && <p role="alert">{searchError}</p>}
      {product && <div className="flex flex-wrap gap-2">
        <Select aria-label="Matching products" className="flex-1" value={product.id} onChange={e => setSelected(e.target.value)}>
          {catalog.map(item => <option key={item.id} value={item.id}>{item.partNumber} · {item.name}</option>)}
        </Select>
        <Button size="sm" variant="outline" disabled={lines.length >= 100 || lines.some(line => line.product.id === product.id)}
          onClick={() => setLines(current => [...current, {
            product, quantity: '1', rate: String((product.costPricePaise || 0) / 100), gst: '0',
          }])}>Add product</Button>
      </div>}
    </div>
    {lines.map(({ product: item, quantity, rate, gst }, index) => <fieldset key={item.id} className="rounded border p-3">
      <legend className="px-1 text-sm font-semibold">{item.partNumber} · {item.name}</legend>
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
        <div><Label htmlFor={'purchase-qty-' + index}>Quantity</Label>
          <Input id={'purchase-qty-' + index} type="number" min={1} max={100000} required value={quantity}
            onChange={e => updateLine(item.id, { quantity: e.target.value })} />
        </div>
        <div><Label htmlFor={'purchase-rate-' + index}>Purchase rate (₹)</Label>
          <Input id={'purchase-rate-' + index} type="number" min={0} step="0.01" required value={rate}
            onChange={e => updateLine(item.id, { rate: e.target.value })} />
        </div>
        <div><Label htmlFor={'purchase-gst-' + index}>GST (%)</Label>
          <Input id={'purchase-gst-' + index} type="number" min={0} max={100} step="0.01" required value={gst}
            onChange={e => updateLine(item.id, { gst: e.target.value })} />
        </div>
        <Button variant="outline" size="sm" onClick={() => setLines(current => current.filter(line => line.product.id !== item.id))}>Remove</Button>
      </div>
    </fieldset>)}
    {error && <p role="alert">{error}</p>}
    <Button type="submit" variant="accent" disabled={!lines.length || busy}>Save supplier invoice</Button>
  </form>;
}

function PurchaseDetail({ purchase, onUpdated }: { purchase: PurchaseDto; onUpdated: (purchase: PurchaseDto) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmReceipt, setConfirmReceipt] = useState(false);
  const [payment, setPayment] = useState('');
  const [method, setMethod] = useState('BANK');
  const [paymentReference, setPaymentReference] = useState('');
  const [lineId, setLineId] = useState('');
  const [returnQuantity, setReturnQuantity] = useState('1');
  const [returnReference, setReturnReference] = useState('');
  const [reason, setReason] = useState('');
  const returnable = purchase.lines.filter(line => line.returnedQuantity < line.quantity);
  const line = returnable.find(item => item.id === lineId) || returnable[0];

  async function apply(input: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      onUpdated(await request<PurchaseDto>(endpoint, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...input, id: purchase.id }),
      }));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the purchase.');
      return false;
    } finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <p>{purchase.supplier} · {purchase.invoiceDate} · {purchase.receivedAt ? 'Goods received ' +
      new Date(purchase.receivedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Awaiting goods receipt'}</p>
    {purchase.attachmentName && <a className="font-semibold underline" href={endpoint + '?attachment=' + purchase.id}>
      Download original invoice
    </a>}
    <Table>
      <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Quantity</TableHead>
        <TableHead>Purchase rate</TableHead><TableHead>GST</TableHead><TableHead>Returned</TableHead>
      </TableRow></TableHeader>
      <TableBody>{purchase.lines.map(item => <TableRow key={item.id}>
        <TableCell>{item.sku} · {item.name}</TableCell><TableCell>{item.quantity}</TableCell>
        <TableCell>{formatPaise(item.ratePaise)}</TableCell><TableCell>{item.gstPercent}% · {formatPaise(item.gstPaise)}</TableCell>
        <TableCell>{item.returnedQuantity}</TableCell>
      </TableRow>)}</TableBody>
    </Table>
    <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
      {[
        ['Subtotal', purchase.subtotalPaise], ['GST', purchase.gstPaise], ['Invoice total', purchase.totalPaise],
        ['Paid', purchase.paidPaise], ['Return credit', purchase.returnedPaise], ['Outstanding', purchase.outstandingPaise],
        ['Supplier credit', purchase.supplierCreditPaise],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="font-semibold">{formatPaise(Number(value))}</dd></div>)}
    </dl>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!purchase.receivedAt ? <div className="space-y-2">
      {confirmReceipt ? <>
        <p>Confirm that all quantities listed above have arrived. This adds them to stock.</p>
        <Button disabled={busy} onClick={() => apply({ action: 'receive' })}>Confirm goods receipt</Button>
        <Button variant="outline" disabled={busy} onClick={() => setConfirmReceipt(false)}>Cancel</Button>
      </> : <Button onClick={() => setConfirmReceipt(true)}>Receive goods</Button>}
    </div> : <>
      {purchase.outstandingPaise > 0 && <form className="grid items-end gap-2 rounded border p-3 sm:grid-cols-2" onSubmit={async event => {
        event.preventDefault();
        if (await apply({ action: 'payment', amountPaise: Math.round(Number(payment) * 100), method, reference: paymentReference })) {
          setPayment(''); setPaymentReference('');
        }
      }}>
        <h3 className="font-semibold sm:col-span-2">Supplier payment</h3>
        <div><Label htmlFor="supplier-payment">Payment amount (₹)</Label>
          <Input id="supplier-payment" type="number" step="0.01" min="0.01" max={purchase.outstandingPaise / 100}
            value={payment} required onChange={e => setPayment(e.target.value)} />
        </div>
        <div><Label htmlFor="supplier-payment-method">Method</Label>
          <Select id="supplier-payment-method" value={method} onChange={e => setMethod(e.target.value)}>
            <option value="BANK">Bank transfer</option><option value="UPI">UPI</option><option value="CASH">Cash</option>
          </Select>
        </div>
        <div><Label htmlFor="supplier-payment-ref">Payment reference</Label>
          <Input id="supplier-payment-ref" maxLength={100} required value={paymentReference} onChange={e => setPaymentReference(e.target.value)} />
        </div>
        <Button type="submit" disabled={busy}>Record supplier payment</Button>
      </form>}
      {line && <form className="grid items-end gap-2 rounded border p-3 sm:grid-cols-2" onSubmit={async event => {
        event.preventDefault();
        if (await apply({ action: 'return', lineId: line.id, quantity: Number(returnQuantity), reference: returnReference, reason })) {
          setReturnQuantity('1'); setReturnReference(''); setReason('');
        }
      }}>
        <h3 className="font-semibold sm:col-span-2">Purchase return</h3>
        <div><Label htmlFor="return-product">Product to return</Label>
          <Select id="return-product" value={line.id} onChange={e => setLineId(e.target.value)}>
            {returnable.map(item => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}
          </Select>
        </div>
        <div><Label htmlFor="purchase-return-quantity">Return quantity</Label>
          <Input id="purchase-return-quantity" type="number" min={1} max={line.quantity - line.returnedQuantity} required
            value={returnQuantity} onChange={e => setReturnQuantity(e.target.value)} />
        </div>
        <div><Label htmlFor="purchase-return-ref">Return reference</Label>
          <Input id="purchase-return-ref" required maxLength={100} value={returnReference} onChange={e => setReturnReference(e.target.value)} />
        </div>
        <div><Label htmlFor="purchase-return-reason">Reason</Label>
          <Input id="purchase-return-reason" required maxLength={300} value={reason} onChange={e => setReason(e.target.value)} />
        </div>
        <Button type="submit" variant="outline" disabled={busy}>Record purchase return</Button>
      </form>}
    </>}
    {!!purchase.payments.length && <div><h3 className="font-semibold">Payments</h3>
      <ul>{purchase.payments.map(entry => <li key={entry.reference}>{entry.reference} · {entry.method} · {formatPaise(entry.amountPaise)}</li>)}</ul>
    </div>}
    {!!purchase.returns.length && <div><h3 className="font-semibold">Returns</h3>
      <ul>{purchase.returns.map(entry => <li key={entry.sku + entry.reference}>
        {entry.reference} · {entry.quantity} × {entry.sku} · {formatPaise(entry.creditPaise)} · {entry.reason}
      </li>)}</ul>
    </div>}
  </div>;
}

export function SupplierPurchasesClient() {
  const [items, setItems] = useState<PurchaseDto[]>([]);
  const [balances, setBalances] = useState<SupplierBalanceDto[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<PurchaseDto>();
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setMessage('Loading supplier invoices…');
    const timer = setTimeout(() => {
      request<{ items: PurchaseDto[]; balances: SupplierBalanceDto[]; hasMore: boolean }>(
        endpoint + '?' + new URLSearchParams({ q: query, page: String(page) }), { signal: controller.signal },
      ).then(data => {
        if (controller.signal.aborted) return;
        setItems(data.items); setBalances(data.balances); setHasMore(data.hasMore);
        setMessage(data.items.length ? '' : 'No matching supplier invoices.');
      }).catch(() => { if (!controller.signal.aborted) setMessage('Could not load supplier invoices.'); });
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, page, revision]);

  function onUpdated(purchase: PurchaseDto) {
    setSelected(purchase);
    setRevision(value => value + 1);
  }

  return <div className="space-y-4">
    <DashboardPageHeader title="Supplier purchases" description="Record supplier invoices, receive goods, and track payments and returns."
      actions={<div className="flex flex-wrap gap-2">
        <Button href="/dashboard/inventory" variant="outline">Inventory</Button>
        <Button href="/dashboard/inventory/history" variant="outline">Stock history</Button>
        <Button variant="accent" onClick={() => setCreating(true)}>New supplier invoice</Button>
      </div>} />
    {!!balances.length && <Card className="p-4">
      <h2 className="mb-2 font-semibold">Supplier balances</h2>
      <Table><TableHeader><TableRow><TableHead>Supplier</TableHead><TableHead>Outstanding</TableHead>
        <TableHead>Supplier credit</TableHead></TableRow></TableHeader>
        <TableBody>{balances.map(balance => <TableRow key={balance.supplier}>
          <TableCell>{balance.supplier}</TableCell><TableCell>{formatPaise(balance.outstandingPaise)}</TableCell>
          <TableCell>{formatPaise(balance.creditPaise)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </Card>}
    <div><Label htmlFor="find-supplier-invoices">Search supplier or invoice number</Label>
      <Input id="find-supplier-invoices" className="max-w-md" value={query} onChange={e => { setPage(1); setQuery(e.target.value); }} />
    </div>
    <Card>
      {message ? <p role="status" className="p-4">{message}</p> : <Table>
        <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Supplier</TableHead><TableHead>Receipt</TableHead>
          <TableHead>Total</TableHead><TableHead>Outstanding</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
        <TableBody>{items.map(item => <TableRow key={item.id}>
          <TableCell>{item.invoiceNumber} · {item.invoiceDate}</TableCell><TableCell>{item.supplier}</TableCell>
          <TableCell><Badge variant={item.receivedAt ? 'success' : 'warning'}>{item.receivedAt ? 'Received' : 'Awaiting receipt'}</Badge></TableCell>
          <TableCell>{formatPaise(item.totalPaise)}</TableCell>
          <TableCell>{item.receivedAt ? formatPaise(item.outstandingPaise) : '—'}</TableCell>
          <TableCell><Button variant="outline" size="sm" onClick={() => setSelected(item)}>View</Button></TableCell>
        </TableRow>)}</TableBody>
      </Table>}
    </Card>
    <div className="flex gap-2">
      <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <Button variant="outline" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button>
    </div>
    {creating && <Modal isOpen onClose={() => setCreating(false)} title="New supplier invoice" maxWidth="2xl">
      <PurchaseForm suppliers={balances} onSaved={purchase => { setCreating(false); onUpdated(purchase); }} />
    </Modal>}
    {selected && <Modal isOpen onClose={() => setSelected(undefined)} title={'Supplier invoice ' + selected.invoiceNumber} maxWidth="2xl">
      <PurchaseDetail key={selected.id} purchase={selected} onUpdated={onUpdated} />
    </Modal>}
  </div>;
}

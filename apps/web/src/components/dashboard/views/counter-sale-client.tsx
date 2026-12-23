'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BarcodeCamera } from '@/components/dashboard/barcode-camera';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-ui';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { InventoryItemDto } from '@/lib/auth/redaction';
import type { WorkshopInvoiceDto } from '@/lib/domain-types';
import { formatPaise } from '@/lib/utils';
import {
  calculateGstBreakdown,
  getDefaultGstPricingMode,
  validateGstPricingInput,
  type GstPricingMode,
  type InvoiceType,
} from '@/lib/gst-pricing';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateDiscountPaise,
  validateIndianMobile,
  validateMeaningfulName,
  validateMoneyRupees,
} from '@/lib/validation';

const endpoint = '/api/dashboard/invoices/counter';
const available = (part: InventoryItemDto) => Math.max(0, part.quantityInStock - (part.quantityReserved || 0));
const paise = (input: string) => Math.round(Number(input) * 100);

export function CounterSaleClient({ canAuthorizeCredit }: { canAuthorizeCredit: boolean }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<InventoryItemDto[]>([]);
  const [productId, setProductId] = useState('');
  const [cart, setCart] = useState<{ product: InventoryItemDto; quantity: number }[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [received, setReceived] = useState('');
  const [method, setMethod] = useState('CASH');
  const [reference, setReference] = useState('');
  const [credit, setCredit] = useState(false);
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('REGULAR');
  const [gstPricingMode, setGstPricingMode] = useState<GstPricingMode>(getDefaultGstPricingMode('REGULAR'));
  const [gstExemptionReason, setGstExemptionReason] = useState('');
  const [gst, setGst] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [searchStatus, setSearchStatus] = useState('');
  const [sale, setSale] = useState<WorkshopInvoiceDto>();
  const requestKey = useRef('');
  const product = products.find(item => item.id === productId) || products[0];
  const subtotal = cart.reduce((sum, line) => sum + line.quantity * line.product.unitPricePaise, 0);
  const netBeforeTax = Math.max(0, subtotal - paise(discount));
  const gstCalc = calculateGstBreakdown({
    amountPaise: netBeforeTax,
    gstRatePercent: gst || 0,
    mode: gstPricingMode,
  });
  const tax = gstCalc.gstPaise;
  const total = gstCalc.totalPaise;
  const balance = Math.max(0, total - paise(received));

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal }).then(async response => {
      const json = await response.json();
      if (!response.ok) throw new Error(json.error?.message || 'Could not load the configured GST rate.');
      setGst(json.data.gstRatePercent);
    }).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setSearchStatus('Looking up products…');
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/dashboard/inventory?' + new URLSearchParams({ q: query, limit: '25' }),
          { signal: controller.signal });
        if (!response.ok) throw new Error();
        const { data } = await response.json() as { data: { items: InventoryItemDto[] } };
        if (controller.signal.aborted) return;
        const needle = query.trim().toUpperCase();
        const exact = data.items.find(item => item.barcode === needle || item.partNumber === needle);
        setProducts(exact ? [exact, ...data.items.filter(item => item.id !== exact.id)] : data.items);
        setSearchStatus(data.items.length ? '' : 'No matching products.');
      } catch { if (!controller.signal.aborted) setSearchStatus('Could not load products.'); }
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function checkout(event: FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (name.trim()) {
      collectFieldError(nextErrors, 'customerName', validateMeaningfulName(name, { labelEn: 'Customer name' }));
    }
    const phoneRes = validateIndianMobile(phone, { required: balance > 0, labelEn: 'mobile number' });
    collectFieldError(nextErrors, 'customerPhone', phoneRes);
    const discRes = validateMoneyRupees(discount || '0', { labelEn: 'Discount (₹)', allowZero: true });
    collectFieldError(nextErrors, 'discount', discRes);
    if (discRes.valid) {
      const capRes = validateDiscountPaise(discRes.value, subtotal);
      collectFieldError(nextErrors, 'discount', capRes);
    }
    const paidRes = validateMoneyRupees(received || '0', { labelEn: 'Amount received (₹)', allowZero: true, required: false });
    collectFieldError(nextErrors, 'received', paidRes);
    if (paidRes.valid && paidRes.value > total) {
      nextErrors.received = 'Received amount cannot exceed total bill amount.';
    }
    if (method === 'UPI' && paidRes.valid && paidRes.value > 0 && !reference.trim()) {
      nextErrors.reference = 'Enter the UPI transaction reference.';
    }
    const gstErr = validateGstPricingInput(gstPricingMode, gstExemptionReason);
    if (gstErr) nextErrors.gstExemptionReason = gstErr;

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        customerName: 'counter-customer',
        customerPhone: 'counter-phone',
        discount: 'counter-discount',
        gstExemptionReason: 'counter-gst-exempt-reason',
        received: 'counter-paid',
        reference: 'counter-payment-reference',
      });
      return;
    }

    requestKey.current ||= crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestKey: requestKey.current, customerName: name.trim(), customerPhone: phoneRes.value,
          discountPaise: discRes.value, paidAmountPaise: paidRes.value, expectedTotalPaise: total,
          invoiceType, gstPricingMode, gstExemptionReason: gstPricingMode === 'EXEMPT' ? gstExemptionReason.trim() : undefined,
          method, reference: reference.trim(), creditAuthorized: credit,
          lines: cart.map(line => ({ id: line.product.id, quantity: line.quantity })) }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error?.message || 'Could not complete the sale.');
      setSale(json.data.invoice);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not verify checkout. Retry with the same cart.'); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <DashboardPageHeader title="Counter sale" description="Sell inventory directly and create the invoice at checkout."
      actions={<Button href="/dashboard/invoices" variant="outline">Invoices</Button>} />
    {sale ? <Card className="space-y-3 p-4">
      <p role="status">Issued {sale.invoiceNumber} · {formatPaise(sale.totalAmountPaise)}</p>
      <div className="flex flex-wrap gap-2">
        <Button href={'/dashboard/invoices?invoice=' + encodeURIComponent(sale.id)}>View / Print / PDF</Button>
        <Button
          variant="outline"
          href={'https://wa.me/' + (/^[6-9]\d{9}$/.test(phone.trim()) ? '91' + phone.trim() : '') + '?text=' + encodeURIComponent(`Shree Ram Motors Invoice ${sale.invoiceNumber}: Total ${formatPaise(sale.totalAmountPaise)}.`)}
        >
          Share on WhatsApp
        </Button>
        <Button variant="outline" onClick={() => window.location.reload()}>New counter sale</Button>
      </div>
    </Card> : <>
      <Card className="space-y-2 p-4">
        <Label htmlFor="counter-product-search">Search products by barcode, SKU or name</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="counter-product-search" className="flex-1" value={query}
            onChange={event => { setProductId(''); setProducts([]); setQuery(event.target.value); }} />
          <BarcodeCamera onScan={code => { if (query !== code) { setProductId(''); setProducts([]); setQuery(code); } }} />
        </div>
        {searchStatus && <p role="status">{searchStatus}</p>}
        {product && <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1"><Label htmlFor="counter-matching-product">Matching products</Label>
            <Select id="counter-matching-product" value={product.id} onChange={event => setProductId(event.target.value)}>
              {products.map(item => <option key={item.id} value={item.id}>
                {item.partNumber} · {item.name} · {available(item)} available · {formatPaise(item.unitPricePaise)}
              </option>)}
            </Select>
          </div>
          <Button size="sm" disabled={busy || available(product) <= (cart.find(line => line.product.id === product.id)?.quantity || 0)}
            onClick={() => setCart(current => current.some(line => line.product.id === product.id)
              ? current.map(line => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
              : [...current, { product, quantity: 1 }])}>Add to cart</Button>
        </div>}
      </Card>
      <Card className="space-y-4 p-4">
        <form noValidate className="space-y-4" onSubmit={checkout}>
          {cart.length > 0 && <Table>
            <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Unit price</TableHead>
              <TableHead>Quantity</TableHead><TableHead>Amount</TableHead><TableHead>Action</TableHead>
            </TableRow></TableHeader>
            <TableBody>{cart.map(line => <TableRow key={line.product.id}>
              <TableCell>{line.product.partNumber} · {line.product.name}</TableCell>
              <TableCell>{formatPaise(line.product.unitPricePaise)}</TableCell>
              <TableCell><Input aria-label={'Quantity for ' + line.product.partNumber} type="number" min={1}
                max={available(line.product)} required value={line.quantity || ''} disabled={busy}
                onChange={event => setCart(current => current.map(item => item.product.id === line.product.id
                  ? { ...item, quantity: Number(event.target.value) } : item))} /></TableCell>
              <TableCell>{formatPaise(line.quantity * line.product.unitPricePaise)}</TableCell>
              <TableCell><Button size="sm" variant="outline" disabled={busy}
                onClick={() => setCart(current => current.filter(item => item.product.id !== line.product.id))}>Remove</Button></TableCell>
            </TableRow>)}</TableBody>
          </Table>}
          <div className="grid items-end gap-3 sm:grid-cols-2">
            <div><Label htmlFor="counter-customer">Customer name</Label>
              <Input id="counter-customer" maxLength={100} value={name} error={fieldErrors.customerName}
                onChange={event => { setName(event.target.value); if (fieldErrors.customerName) setFieldErrors({ ...fieldErrors, customerName: '' }); }} />
            </div>
            <div><Label htmlFor="counter-phone">Customer mobile</Label>
              <Input id="counter-phone" type="tel" maxLength={25} required={balance > 0} value={phone} error={fieldErrors.customerPhone}
                onChange={event => { setPhone(event.target.value); if (fieldErrors.customerPhone) setFieldErrors({ ...fieldErrors, customerPhone: '' }); }} />
            </div>
            <div><Label htmlFor="counter-discount">Discount (₹)</Label>
              <Input id="counter-discount" type="number" min={0} max={subtotal / 100} step="0.01" required value={discount} error={fieldErrors.discount}
                onChange={event => { setDiscount(event.target.value); if (fieldErrors.discount) setFieldErrors({ ...fieldErrors, discount: '' }); }} />
            </div>
            <div><Label htmlFor="counter-invoice-type">Billing type</Label>
              <Select id="counter-invoice-type" value={invoiceType} onChange={event => {
                const nextType = event.target.value as InvoiceType;
                setInvoiceType(nextType);
                setGstPricingMode(getDefaultGstPricingMode(nextType));
              }}>
                <option value="REGULAR">Regular Service (Default: GST Inclusive)</option>
                <option value="INSURANCE">Insurance Claim (Default: GST Exclusive)</option>
              </Select>
            </div>
            <div><Label htmlFor="counter-gst-mode">GST pricing mode</Label>
              <Select id="counter-gst-mode" value={gstPricingMode} onChange={event => setGstPricingMode(event.target.value as GstPricingMode)}>
                <option value="INCLUSIVE">GST Inclusive</option>
                <option value="EXCLUSIVE">GST Exclusive</option>
                <option value="EXEMPT">Legally Exempt</option>
              </Select>
            </div>
            {gstPricingMode === 'EXEMPT' && (
              <div className="sm:col-span-2"><Label htmlFor="counter-gst-exempt-reason">Legal exemption reason</Label>
                <Input id="counter-gst-exempt-reason" required maxLength={200} value={gstExemptionReason} error={fieldErrors.gstExemptionReason}
                  placeholder="Enter statutory exemption reference or reason"
                  onChange={event => { setGstExemptionReason(event.target.value); if (fieldErrors.gstExemptionReason) setFieldErrors({ ...fieldErrors, gstExemptionReason: '' }); }} />
              </div>
            )}
            <div><Label htmlFor="counter-method">Payment method</Label>
              <Select id="counter-method" value={method} onChange={event => setMethod(event.target.value)}>
                <option value="CASH">Cash</option><option value="UPI">UPI</option>
              </Select>
            </div>
            <div><Label htmlFor="counter-paid">Amount received (₹)</Label>
              <div className="flex gap-2"><Input id="counter-paid" type="number" min={0} max={total / 100} step="0.01" value={received} error={fieldErrors.received}
                onChange={event => { setReceived(event.target.value); if (fieldErrors.received) setFieldErrors({ ...fieldErrors, received: '' }); }} />
                <Button size="sm" variant="outline" onClick={() => { setReceived((total / 100).toFixed(2)); setFieldErrors({ ...fieldErrors, received: '' }); }}>Use full amount</Button></div>
            </div>
            <div><Label htmlFor="counter-payment-reference">Payment reference</Label>
              <Input id="counter-payment-reference" required={method === 'UPI' && paise(received) > 0} maxLength={100} error={fieldErrors.reference}
                value={reference} onChange={event => { setReference(event.target.value); if (fieldErrors.reference) setFieldErrors({ ...fieldErrors, reference: '' }); }} />
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div><dt>Subtotal</dt><dd>{formatPaise(subtotal)}</dd></div>
            <div><dt>GST ({gstPricingMode}{gst !== undefined && gstPricingMode !== 'EXEMPT' ? ' · ' + gst + '%' : ''})</dt><dd>{formatPaise(tax)}</dd></div>
            <div><dt>Total</dt><dd className="font-semibold">{formatPaise(total)}</dd></div>
            <div><dt>Balance due</dt><dd>{formatPaise(balance)}</dd></div>
          </dl>
          {gstPricingMode !== 'EXEMPT' && tax > 0 && (
            <p className="text-xs text-slate-600">
              Taxable: {formatPaise(gstCalc.taxablePaise)} · CGST: {formatPaise(gstCalc.cgstPaise)} · SGST: {formatPaise(gstCalc.sgstPaise)}
            </p>
          )}
          {balance > 0 && (canAuthorizeCredit ? <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={credit} onChange={event => setCredit(event.target.checked)} /> Authorize customer credit
          </label> : <p className="text-sm">Collect the full amount or ask an Admin to authorize the unpaid balance.</p>)}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" variant="accent" disabled={busy || !cart.length || gst === undefined || (balance > 0 && (!credit || !canAuthorizeCredit))}>
            Complete counter sale
          </Button>
        </form>
      </Card>
    </>}
  </div>;
}

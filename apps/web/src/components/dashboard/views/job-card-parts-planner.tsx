'use client';

import { useEffect, useRef, useState } from 'react';
import { BarcodeCamera } from '@/components/dashboard/barcode-camera';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import type { JobCardCatalogPart, WorkshopJobCardDto } from '@/lib/domain-types';
import { formatPaise } from '@/lib/utils';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateHoursInput,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateMoneyRupees,
} from '@/lib/validation';

export function JobCardPartsPlanner({ card, canManageStock, onUpdated }: {
  card: WorkshopJobCardDto;
  canManageStock: boolean;
  onUpdated: (card: WorkshopJobCardDto) => void;
}) {
  const [search, setSearch] = useState('');
  const [catalog, setCatalog] = useState<JobCardCatalogPart[]>([]);
  const [gst, setGst] = useState<number>();
  const [configuredGstRate, setConfiguredGstRate] = useState<number>(18);
  const [defaultGstEnabled, setDefaultGstEnabled] = useState<boolean>(false);
  const [selected, setSelected] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [lineKind, setLineKind] = useState('labor');
  const [description, setDescription] = useState('');
  const [units, setUnits] = useState('');
  const [rate, setRate] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editHours, setEditHours] = useState('');
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseIdempotency, setPurchaseIdempotency] = useState('');
  const [npName, setNpName] = useState('');
  const [npBrand, setNpBrand] = useState('');
  const [npSku, setNpSku] = useState('');
  const [npBarcode, setNpBarcode] = useState('');
  const [npSupplier, setNpSupplier] = useState('');
  const [npCost, setNpCost] = useState('');
  const [npSell, setNpSell] = useState('');
  const [npPurchaseQty, setNpPurchaseQty] = useState('1');
  const [npReserveQty, setNpReserveQty] = useState('1');
  const [npPayStatus, setNpPayStatus] = useState<'CREDIT' | 'PAID'>('CREDIT');
  const [npPayMethod, setNpPayMethod] = useState<'CASH' | 'UPI' | 'BANK'>('CASH');
  const [npInvoiceRef, setNpInvoiceRef] = useState('');
  const [npErrors, setNpErrors] = useState<Record<string, string>>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [reserveError, setReserveError] = useState('');
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);
  const closed = ['READY_FOR_DELIVERY', 'COMPLETED'].includes(card.status);
  const effectiveGstEnabled = typeof card.gstEnabled === 'boolean' ? card.gstEnabled : defaultGstEnabled;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSearchError('');
    fetch('/api/dashboard/job-cards?parts=' + encodeURIComponent(search.trim()), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        setCatalog(data.items);
        setGst(data.gstRatePercent);
        if (typeof data.configuredGstRatePercent === 'number') {
          setConfiguredGstRate(data.configuredGstRatePercent);
        }
        if (typeof data.defaultGstEnabled === 'boolean') {
          setDefaultGstEnabled(data.defaultGstEnabled);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSearchError('Could not load stock and GST.');
          setCatalog([]);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [search, revision]);

  const part = catalog.find(item => item.id === selected) || catalog[0];
  const existingReservation = part
    ? card.reservations?.find(r => r.inventoryId === part.id)
    : undefined;
  const trimmedSearch = search.trim();

  function handleBarcodeScan(rawCode: string) {
    const code = rawCode.trim();
    if (!code) return;
    const now = Date.now();
    if (lastScanRef.current && lastScanRef.current.code === code && now - lastScanRef.current.at < 1500) {
      return;
    }
    lastScanRef.current = { code, at: now };
    setSelected('');
    setQuantity('1');
    setPurchaseOpen(false);
    setSearch(code);
    setRevision(v => v + 1);
  }

  function openDirectPurchaseForm(prefillCode: string) {
    const clean = prefillCode.trim().toUpperCase();
    setNpBarcode(clean);
    setNpSku(clean ? `SKU-${clean.replace(/[^A-Z0-9-]/g, '').slice(0, 20)}` : '');
    setNpName('');
    setNpBrand('');
    setNpSupplier('');
    setNpCost('');
    setNpSell('');
    setNpPurchaseQty('1');
    setNpReserveQty('1');
    setNpPayStatus('CREDIT');
    setNpPayMethod('CASH');
    setNpInvoiceRef('');
    setPurchaseIdempotency(typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
    setPurchaseOpen(true);
  }

  async function save(plan: Record<string, unknown>) {
    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch('/api/dashboard/job-cards', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: card.id, plan }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback(json.error?.message || 'Could not update the plan.');
        return false;
      }
      onUpdated(json.data);
      setFeedback('Job card updated.');
      setRevision(value => value + 1);
      return true;
    } catch {
      setFeedback('Unable to confirm the update. Reload the job card before retrying.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-3 rounded-md border border-[#E2E8F0] p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Parts and labour planning</h3>
      {!closed ? (
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
          <input
            type="checkbox"
            checked={effectiveGstEnabled}
            disabled={busy}
            onChange={event => void save({ kind: 'toggleGst', gstEnabled: event.target.checked })}
          />
          <span>Apply GST ({effectiveGstEnabled ? configuredGstRate : 0}%)</span>
        </label>
      ) : (
        gst !== undefined && <span className="text-xs text-[#64748B]">GST {effectiveGstEnabled ? configuredGstRate : 0}%</span>
      )}
    </div>
    <p className="text-xs text-[#64748B]">
      {effectiveGstEnabled
        ? `Per-job GST enabled at ${configuredGstRate}% · prices exclude tax`
        : 'Per-job GST disabled (0% tax) · toggle above to apply configured GST'}
    </p>

    <Label htmlFor="jc-part-search">Scan or search barcode, SKU or product name</Label>
    <div className="flex flex-wrap gap-2">
      <Input
        id="jc-part-search"
        className="flex-1"
        value={search}
        maxLength={100}
        placeholder="Scan barcode (camera / USB) or type SKU / name"
        onChange={event => {
          setSearch(event.target.value);
          setSelected('');
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            handleBarcodeScan(search);
          }
        }}
      />
      {!closed && <BarcodeCamera onScan={handleBarcodeScan} />}
    </div>
    {searchError && <p role="alert">{searchError}</p>}
    {!loading && !searchError && !part && (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-xs">
        <span className="text-amber-900">
          {trimmedSearch
            ? `No matching inventory product found for "${trimmedSearch}".`
            : 'No matching stock items.'}
        </span>
        {trimmedSearch && canManageStock && !closed && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openDirectPurchaseForm(trimmedSearch)}
          >
            Add &amp; Purchase New Part
          </Button>
        )}
      </div>
    )}
    {purchaseOpen && canManageStock && !closed && (
      <form
        noValidate
        className="space-y-3 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-3"
        onSubmit={async event => {
          event.preventDefault();
          const errs: Record<string, string> = {};
          const nameRes = validateMeaningfulText(npName, { labelEn: 'Product name', minLen: 2, maxLen: 120, minLetters: 1 });
          const skuUpper = npSku.trim().toUpperCase();
          if (!skuUpper || skuUpper.length > 60) errs.sku = 'SKU / Part Number is required.';
          const supRes = validateMeaningfulName(npSupplier, { labelEn: 'Supplier name', minLen: 2, maxLen: 120 });
          const costRes = validateMoneyRupees(npCost, { labelEn: 'Purchase price (₹)', allowZero: true });
          const sellRes = validateMoneyRupees(npSell, { labelEn: 'Selling price (₹)', allowZero: true });
          const pQtyRes = validateIntegerInput(npPurchaseQty, { labelEn: 'Purchase quantity', min: 1, max: 100000 });
          const rQtyRes = validateIntegerInput(npReserveQty, {
            labelEn: 'Reserve quantity',
            min: 1,
            max: pQtyRes.valid ? pQtyRes.value : 100000,
          });
          collectFieldError(errs, 'name', nameRes);
          collectFieldError(errs, 'supplier', supRes);
          collectFieldError(errs, 'cost', costRes);
          collectFieldError(errs, 'sell', sellRes);
          collectFieldError(errs, 'purchaseQty', pQtyRes);
          collectFieldError(errs, 'reserveQty', rQtyRes);
          setNpErrors(errs);
          if (Object.keys(errs).length > 0) {
            focusFirstInvalidElement(errs, {
              name: 'np-name',
              sku: 'np-sku',
              supplier: 'np-supplier',
              cost: 'np-cost',
              sell: 'np-sell',
              purchaseQty: 'np-pqty',
              reserveQty: 'np-rqty',
            });
            return;
          }

          const ok = await save({
            kind: 'directPurchase',
            name: nameRes.value,
            brand: npBrand.trim(),
            partNumber: skuUpper,
            barcode: npBarcode.trim(),
            supplier: supRes.value,
            purchasePricePaise: costRes.value,
            sellingPricePaise: sellRes.value,
            purchaseQuantity: pQtyRes.value,
            reserveQuantity: rQtyRes.value,
            paymentStatus: npPayStatus,
            paymentMethod: npPayMethod,
            invoiceNumber: npInvoiceRef.trim(),
            idempotencyKey: purchaseIdempotency,
          });
          if (ok) {
            setPurchaseOpen(false);
            setNpErrors({});
            setSearch('');
          }
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
            Direct Spare Part Purchase &amp; Reserve
          </p>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setPurchaseOpen(false)}>
            Close
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <Label htmlFor="np-name">Product Name *</Label>
            <Input id="np-name" required maxLength={120} value={npName} error={npErrors.name}
              onChange={e => { setNpName(e.target.value); if (npErrors.name) setNpErrors({ ...npErrors, name: '' }); }} placeholder="e.g. Bosch Oil Filter" />
          </div>
          <div>
            <Label htmlFor="np-brand">Brand</Label>
            <Input id="np-brand" maxLength={60} value={npBrand} onChange={e => setNpBrand(e.target.value)} placeholder="e.g. Bosch / OEM" />
          </div>
          <div>
            <Label htmlFor="np-sku">SKU / Part Number *</Label>
            <Input id="np-sku" required maxLength={60} value={npSku} error={npErrors.sku}
              onChange={e => { setNpSku(e.target.value); if (npErrors.sku) setNpErrors({ ...npErrors, sku: '' }); }} />
          </div>
          <div>
            <Label htmlFor="np-barcode">Barcode</Label>
            <Input id="np-barcode" maxLength={100} value={npBarcode} onChange={e => setNpBarcode(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="np-supplier">Supplier Name *</Label>
            <Input id="np-supplier" required maxLength={120} value={npSupplier} error={npErrors.supplier}
              onChange={e => { setNpSupplier(e.target.value); if (npErrors.supplier) setNpErrors({ ...npErrors, supplier: '' }); }} placeholder="e.g. Prayagraj Auto Spares" />
          </div>
          <div>
            <Label htmlFor="np-inv-ref">Supplier Bill / Invoice No. (optional)</Label>
            <Input id="np-inv-ref" maxLength={80} value={npInvoiceRef} onChange={e => setNpInvoiceRef(e.target.value)} placeholder="Auto-generated if blank" />
          </div>
          <div>
            <Label htmlFor="np-cost">Purchase Price (₹) *</Label>
            <Input id="np-cost" type="number" min={0} step={0.01} required value={npCost} error={npErrors.cost}
              onChange={e => { setNpCost(e.target.value); if (npErrors.cost) setNpErrors({ ...npErrors, cost: '' }); }} />
          </div>
          <div>
            <Label htmlFor="np-sell">Selling Price (₹) *</Label>
            <Input id="np-sell" type="number" min={0} step={0.01} required value={npSell} error={npErrors.sell}
              onChange={e => { setNpSell(e.target.value); if (npErrors.sell) setNpErrors({ ...npErrors, sell: '' }); }} />
          </div>
          <div>
            <Label htmlFor="np-pqty">Purchase Quantity *</Label>
            <Input
              id="np-pqty"
              type="number"
              min={1}
              max={100000}
              required
              value={npPurchaseQty}
              error={npErrors.purchaseQty}
              onChange={e => {
                setNpPurchaseQty(e.target.value);
                if (npErrors.purchaseQty) setNpErrors({ ...npErrors, purchaseQty: '' });
                if (Number(npReserveQty) > Number(e.target.value) || npReserveQty === npPurchaseQty) {
                  setNpReserveQty(e.target.value);
                }
              }}
            />
          </div>
          <div>
            <Label htmlFor="np-rqty">Reserve for Job Card *</Label>
            <Input id="np-rqty" type="number" min={1} max={Number(npPurchaseQty) || 1} required value={npReserveQty} error={npErrors.reserveQty}
              onChange={e => { setNpReserveQty(e.target.value); if (npErrors.reserveQty) setNpErrors({ ...npErrors, reserveQty: '' }); }} />
          </div>
          <div>
            <Label htmlFor="np-pay-status">Payment Status *</Label>
            <Select id="np-pay-status" value={npPayStatus} onChange={e => setNpPayStatus(e.target.value as 'CREDIT' | 'PAID')}>
              <option value="CREDIT">Credit (Supplier Outstanding)</option>
              <option value="PAID">Paid</option>
            </Select>
          </div>
          {npPayStatus === 'PAID' && (
            <div>
              <Label htmlFor="np-pay-method">Payment Method *</Label>
              <Select id="np-pay-method" value={npPayMethod} onChange={e => setNpPayMethod(e.target.value as 'CASH' | 'UPI' | 'BANK')}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK">Bank Transfer</option>
              </Select>
            </div>
          )}
        </div>
        <Button type="submit" size="sm" disabled={busy}>
          Purchase, Stock Inward &amp; Reserve
        </Button>
      </form>
    )}
    {part && !loading && <>
      <Select aria-label="Matching stock items" value={part.id} onChange={event => setSelected(event.target.value)}>
        {catalog.map(item => <option key={item.id} value={item.id}>{item.partNumber} · {item.name}</option>)}
      </Select>
      <p className="text-xs text-[#334155]">
        <strong>{part.quantityAvailable}</strong> available · {part.quantityInStock} on hand · {part.shelfLocation || 'Rack not set'} · Selling price: <strong>{formatPaise(part.unitPricePaise)}</strong>
      </p>
      {existingReservation && (
        <p role="status" className="text-xs font-medium text-amber-800">
          Already reserved on this job card ({existingReservation.quantity} unit{existingReservation.quantity === 1 ? '' : 's'}). Change quantity to update, or scan another part.
        </p>
      )}
      {canManageStock && !closed && <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={async event => {
        event.preventDefault();
        const qtyRes = validateIntegerInput(quantity, { labelEn: 'Quantity', min: 1, max: 10000 });
        if (!qtyRes.valid) {
          setReserveError(qtyRes.error || 'Enter a valid whole quantity.');
          document.getElementById('jc-reserve-qty')?.focus();
          return;
        }
        setReserveError('');
        const ok = await save({ kind: 'reserve', inventoryId: part.id, quantity: qtyRes.value });
        if (ok) {
          setQuantity('1');
        }
      }}>
        <div><Label htmlFor="jc-reserve-qty">Quantity</Label>
          <Input id="jc-reserve-qty" type="number" min={1} max={10000} required value={quantity}
            error={reserveError}
            onChange={event => {
              setQuantity(event.target.value);
              if (reserveError) setReserveError('');
            }} />
        </div>
        <Button
          type="submit"
          disabled={
            busy ||
            (Boolean(existingReservation) && Number(quantity) === existingReservation?.quantity) ||
            (!existingReservation && part.quantityAvailable < 1)
          }
          size="sm"
        >
          {existingReservation ? 'Update Quantity' : 'Add & Reserve Part'}
        </Button>
      </form>}
    </>}

    {card.reservations?.map(item => <div key={item.inventoryId} className="flex flex-wrap items-center gap-2 border-t pt-2">
      <span className="flex-1">{item.quantity} × {item.name} ({item.partNumber}) reserved · {formatPaise(item.unitPricePaise * item.quantity)}</span>
      {canManageStock && <>
        {!closed && <Button size="sm" disabled={busy || card.estimateStatus !== 'approved'} onClick={() => save({ kind: 'issue', inventoryId: item.inventoryId, revision: item.revision })}>Issue reserved parts</Button>}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => save({ kind: 'release', inventoryId: item.inventoryId, revision: item.revision })}>Release</Button>
      </>}
    </div>)}
    {!closed && canManageStock && !!card.reservations?.length && card.estimateStatus !== 'approved' &&
      <p>Customer approval is required before reserved parts can be issued.</p>}

    {card.laborItems.length > 0 && (
      <div className="space-y-2 border-t pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">Manual labour entries</p>
        {card.laborItems.map((item, idx) => (
          <div key={item.id || idx} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2 space-y-2">
            {editingId === item.id && item.id ? (
              <form
                noValidate
                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                onSubmit={async event => {
                  event.preventDefault();
                  const errs: Record<string, string> = {};
                  const descRes = validateMeaningfulText(editDesc, { labelEn: 'Description', minLen: 2, maxLen: 200, minLetters: 1 });
                  const amtRes = validateMoneyRupees(editAmount, { labelEn: 'Fixed amount (₹)', allowZero: true });
                  const hrsRes = validateHoursInput(editHours, { required: false });
                  collectFieldError(errs, 'description', descRes);
                  collectFieldError(errs, 'amount', amtRes);
                  collectFieldError(errs, 'hours', hrsRes);
                  setEditErrors(errs);
                  if (Object.keys(errs).length > 0) return;

                  const ok = await save({
                    kind: 'editLabor',
                    itemId: item.id,
                    description: descRes.value,
                    amountPaise: amtRes.value,
                    ...(hrsRes.value !== undefined ? { hours: hrsRes.value } : {}),
                  });
                  if (ok) {
                    setEditingId(null);
                    setEditErrors({});
                  }
                }}
              >
                <div className="sm:col-span-3">
                  <Label htmlFor={`edit-desc-${item.id}`}>Description *</Label>
                  <Input id={`edit-desc-${item.id}`} value={editDesc} error={editErrors.description} maxLength={200} required
                    onChange={e => { setEditDesc(e.target.value); if (editErrors.description) setEditErrors({ ...editErrors, description: '' }); }} />
                </div>
                <div>
                  <Label htmlFor={`edit-amt-${item.id}`}>Fixed amount (₹) *</Label>
                  <Input id={`edit-amt-${item.id}`} type="number" min={0} step={0.01} required value={editAmount} error={editErrors.amount}
                    onChange={e => { setEditAmount(e.target.value); if (editErrors.amount) setEditErrors({ ...editErrors, amount: '' }); }} />
                </div>
                <div>
                  <Label htmlFor={`edit-hrs-${item.id}`}>Hours (optional)</Label>
                  <Input id={`edit-hrs-${item.id}`} type="number" min={0.01} step={0.01} placeholder="Optional" value={editHours} error={editErrors.hours}
                    onChange={e => { setEditHours(e.target.value); if (editErrors.hours) setEditErrors({ ...editErrors, hours: '' }); }} />
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" size="sm" disabled={busy}>Save</Button>
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  <strong className="text-[#0F172A]">{item.description}</strong>
                  {item.hours ? ` · ${item.hours}h` : ''} · {formatPaise(item.amountPaise)}
                </span>
                {!closed && item.id && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        setEditingId(item.id!);
                        setEditDesc(item.description);
                        setEditAmount(String(item.amountPaise / 100));
                        setEditHours(item.hours ? String(item.hours) : '');
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void save({ kind: 'removeLabor', itemId: item.id })}
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    )}

    {!closed && <form noValidate onSubmit={async event => {
      event.preventDefault();
      const errs: Record<string, string> = {};
      const descRes = validateMeaningfulText(description, { labelEn: 'Description', minLen: 2, maxLen: 200, minLetters: 1 });
      collectFieldError(errs, 'description', descRes);

      let payload: Record<string, unknown>;
      if (lineKind === 'labor') {
        const rateRes = validateMoneyRupees(rate, { labelEn: 'Fixed labour amount (₹)', allowZero: true });
        const hrsRes = validateHoursInput(units, { required: false });
        collectFieldError(errs, 'rate', rateRes);
        collectFieldError(errs, 'units', hrsRes);
        payload = {
          kind: 'labor',
          description: descRes.value,
          amountPaise: rateRes.value,
          ...(hrsRes.value !== undefined ? { hours: hrsRes.value } : {}),
        };
      } else {
        const qtyRes = validateIntegerInput(units, { labelEn: 'Quantity', min: 1, max: 10000 });
        collectFieldError(errs, 'units', qtyRes);
        payload = {
          kind: 'customerPart',
          description: descRes.value,
          quantity: qtyRes.value,
        };
      }

      setLineErrors(errs);
      if (Object.keys(errs).length > 0) {
        focusFirstInvalidElement(errs, {
          description: 'jc-line-description',
          rate: 'jc-line-rate',
          units: 'jc-line-units',
        });
        return;
      }

      const saved = await save(payload);
      if (saved) {
        setDescription('');
        setRate('');
        setUnits(lineKind === 'labor' ? '' : '1');
        setLineErrors({});
      }
    }} className="grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2">
      <div><Label htmlFor="jc-line-kind">Add to job card</Label>
        <Select id="jc-line-kind" value={lineKind} onChange={event => {
          const next = event.target.value;
          setLineKind(next);
          setUnits(next === 'labor' ? '' : '1');
          setLineErrors({});
        }}>
          <option value="labor">Labour (Fixed amount)</option><option value="customerPart">Customer-supplied part</option>
        </Select>
      </div>
      <div><Label htmlFor="jc-line-description">Description *</Label>
        <Input id="jc-line-description" value={description} error={lineErrors.description} maxLength={200} required
          placeholder={lineKind === 'labor' ? 'e.g. Painting, denting, AC repair' : 'Part name'}
          onChange={event => { setDescription(event.target.value); if (lineErrors.description) setLineErrors({ ...lineErrors, description: '' }); }} />
      </div>
      {lineKind === 'labor' ? (
        <>
          <div><Label htmlFor="jc-line-rate">Fixed labour amount (₹) *</Label>
            <Input id="jc-line-rate" type="number" min={0} step={0.01} value={rate} error={lineErrors.rate} required
              onChange={event => { setRate(event.target.value); if (lineErrors.rate) setLineErrors({ ...lineErrors, rate: '' }); }} />
          </div>
          <div><Label htmlFor="jc-line-units">Working hours (optional)</Label>
            <Input id="jc-line-units" type="number" min={0.01} step={0.01} placeholder="Optional" value={units} error={lineErrors.units}
              onChange={event => { setUnits(event.target.value); if (lineErrors.units) setLineErrors({ ...lineErrors, units: '' }); }} />
          </div>
        </>
      ) : (
        <div><Label htmlFor="jc-line-units">Quantity *</Label>
          <Input id="jc-line-units" type="number" min={1} step={1} value={units} required onChange={event => setUnits(event.target.value)} />
        </div>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={busy}>{lineKind === 'labor' ? 'Add labour' : 'Add customer-supplied part'}</Button>
      </div>
    </form>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}

'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import type { JobCardCatalogPart, WorkshopJobCardDto } from '@/lib/domain-types';
import { formatPaise } from '@/lib/utils';

export function JobCardPartsPlanner({ card, canManageStock, onUpdated }: {
  card: WorkshopJobCardDto;
  canManageStock: boolean;
  onUpdated: (card: WorkshopJobCardDto) => void;
}) {
  const [search, setSearch] = useState('');
  const [catalog, setCatalog] = useState<JobCardCatalogPart[]>([]);
  const [gst, setGst] = useState<number>();
  const [selected, setSelected] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [lineKind, setLineKind] = useState('labor');
  const [description, setDescription] = useState('');
  const [units, setUnits] = useState('1');
  const [rate, setRate] = useState('');
  const closed = ['READY_FOR_DELIVERY', 'COMPLETED'].includes(card.status);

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
    <h3 className="font-semibold">Parts and labour planning</h3>
    {gst !== undefined && <p>Configured GST {gst}% · prices exclude tax</p>}
    <Label htmlFor="jc-part-search">Search barcode, SKU or product name</Label>
    <Input id="jc-part-search" value={search} maxLength={100} onChange={event => {
      setSearch(event.target.value);
      setSelected('');
    }} />
    {searchError && <p role="alert">{searchError}</p>}
    {!loading && !searchError && !part && <p>No matching stock items.</p>}
    {part && !loading && <>
      <Select aria-label="Matching stock items" value={part.id} onChange={event => setSelected(event.target.value)}>
        {catalog.map(item => <option key={item.id} value={item.id}>{item.partNumber} · {item.name}</option>)}
      </Select>
      <p>{part.quantityAvailable} available · {part.quantityInStock} on hand · {part.shelfLocation || 'Rack not set'} · {formatPaise(part.unitPricePaise)} each</p>
      {canManageStock && !closed && <form className="flex items-end gap-2" onSubmit={event => {
        event.preventDefault();
        void save({ kind: 'reserve', inventoryId: part.id, quantity: Number(quantity) });
      }}>
        <div><Label htmlFor="jc-reserve-qty">Quantity to reserve</Label>
          <Input id="jc-reserve-qty" type="number" min={1} max={10000} required value={quantity}
            onChange={event => setQuantity(event.target.value)} />
        </div>
        <Button type="submit" disabled={busy} size="sm">Set reservation</Button>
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
    {!closed && <form onSubmit={async event => {
      event.preventDefault();
      const saved = await save({ kind: lineKind, description, quantity: Number(units), hours: Number(units),
        unitPricePaise: Math.round(Number(rate) * 100) });
      if (saved) setDescription('');
    }} className="grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2">
      <div><Label htmlFor="jc-line-kind">Add to job card</Label>
        <Select id="jc-line-kind" value={lineKind} onChange={event => { setLineKind(event.target.value); setUnits('1'); }}>
          <option value="labor">Labour</option><option value="customerPart">Customer-supplied part</option>
        </Select>
      </div>
      <div><Label htmlFor="jc-line-description">Description</Label>
        <Input id="jc-line-description" value={description} maxLength={200} required onChange={event => setDescription(event.target.value)} />
      </div>
      <div><Label htmlFor="jc-line-units">{lineKind === 'labor' ? 'Hours' : 'Quantity'}</Label>
        <Input id="jc-line-units" type="number" min={lineKind === 'labor' ? 0.01 : 1} step={lineKind === 'labor' ? 0.01 : 1}
          value={units} required onChange={event => setUnits(event.target.value)} />
      </div>
      {lineKind === 'labor' && <div><Label htmlFor="jc-line-rate">Hourly rate (₹)</Label>
        <Input id="jc-line-rate" type="number" min={0} step={0.01} value={rate} required onChange={event => setRate(event.target.value)} />
      </div>}
      <Button type="submit" size="sm" disabled={busy}>{lineKind === 'labor' ? 'Add labour' : 'Add customer-supplied part'}</Button>
    </form>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}

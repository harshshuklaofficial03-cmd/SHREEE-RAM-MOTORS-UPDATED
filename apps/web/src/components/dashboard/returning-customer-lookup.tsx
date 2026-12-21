'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

type Vehicle = { registrationNumber: string; carModel: string };
type Match = { phone: string; name: string; vehicles: Vehicle[] };

export function ReturningCustomerLookup({ onSelect }: {
  onSelect: (customer: Match, vehicle?: Vehicle) => void;
}) {
  const [phone, setPhone] = useState('');
  const [match, setMatch] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function search() {
    setBusy(true);
    setMatch(null);
    setMessage('');
    try {
      const res = await fetch('/api/dashboard/bookings/returning-customer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }),
      });
      const json = await res.json();
      if (!res.ok) setMessage(json.error?.message || 'Lookup failed');
      else if (json.data) setMatch(json.data);
      else setMessage('No customer found. Enter their details below.');
    } catch { setMessage('Customer lookup unavailable. Please try again.'); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2 rounded-md border p-3">
    <Label htmlFor="return-phone">Returning customer phone</Label>
    <div className="flex gap-2">
      <Input id="return-phone" type="tel" disabled={busy} value={phone} onChange={e => {
        setPhone(e.target.value); setMatch(null); setMessage('');
      }} />
      <Button type="button" variant="outline" disabled={busy || !phone.trim()} onClick={search}>Find customer</Button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    {match && <div className="space-y-2">
      <p className="text-sm font-semibold">{match.name}</p>
      <div className="flex flex-wrap gap-2">
        {match.vehicles.map(v => <Button key={v.registrationNumber} type="button" variant="outline" size="sm"
          onClick={() => onSelect(match, v)}>{v.registrationNumber} · {v.carModel}</Button>)}
        <Button type="button" variant="outline" size="sm" onClick={() => onSelect(match)}>Use with new vehicle</Button>
      </div>
    </div>}
  </div>;
}

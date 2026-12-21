'use client';

import { useEffect, useState } from 'react';
import { DashboardPageHeader } from '@/components/dashboard/dashboard-ui';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { StockMovementDto } from '@/lib/purchase-types';

const labels: Record<string, string> = {
  COUNTER_SALE: 'Counter sale', COUNTER_RETURN: 'Counter return',
  PURCHASE_RECEIPT: 'Purchase receipt', PURCHASE_RETURN: 'Purchase return', ISSUE: 'Job card issue',
};

export function StockHistoryClient({ initialSku }: { initialSku: string }) {
  const [sku, setSku] = useState(initialSku);
  const [search, setSearch] = useState(initialSku);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<StockMovementDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setMessage('Loading movements…');
    fetch('/api/dashboard/inventory/history?' + new URLSearchParams({ sku: search, page: String(page) }), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        setRows(data.items);
        setHasMore(data.hasMore);
        setMessage(data.items.length ? '' : 'No recorded stock movements.');
      }).catch(() => {
        if (!controller.signal.aborted) setMessage('Could not load recorded movements.');
      });
    return () => controller.abort();
  }, [search, page]);
  return <div className="space-y-4">
    <DashboardPageHeader title="Stock history" description="Review quantities added or removed and the resulting stock balance."
      actions={<Button href="/dashboard/inventory" variant="outline">Inventory</Button>} />
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(sku.trim()); }}>
      <div><Label htmlFor="history-sku">Filter by SKU</Label>
        <Input id="history-sku" value={sku} onChange={event => setSku(event.target.value)} />
      </div>
      <Button type="submit">Search</Button>
    </form>
    <Card>
      {message ? <p className="p-4" role="status">{message}</p> : <Table>
        <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Product</TableHead><TableHead>Movement</TableHead>
          <TableHead>Reference</TableHead><TableHead>Change</TableHead><TableHead>On hand after</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map(row => <TableRow key={row.id}>
          <TableCell>{new Date(row.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</TableCell>
          <TableCell>{row.sku} · {row.name}</TableCell><TableCell>{labels[row.kind] || row.kind}</TableCell>
          <TableCell>{row.reference}</TableCell><TableCell>{row.quantityChange > 0 ? '+' : ''}{row.quantityChange}</TableCell>
          <TableCell>{row.onHandAfter}</TableCell>
        </TableRow>)}</TableBody>
      </Table>}
    </Card>
    <div className="flex gap-2">
      <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <Button variant="outline" disabled={!hasMore} onClick={() => setPage(page + 1)}>Next</Button>
    </div>
  </div>;
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Package, Plus, Search } from 'lucide-react';
import { DashboardPageHeader, FilterBar, KpiCard } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { PERMISSIONS } from '@/lib/auth/permissions';
import { BarcodeCamera } from '@/components/dashboard/barcode-camera';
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
import { formatPaise } from '@/lib/utils';
import type { InventoryItemDto } from '@/lib/auth/redaction';

export function InventoryClient() {
  const { isAdmin, can } = useRole();
  const [items, setItems] = useState<InventoryItemDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const inventoryRequest = React.useRef<AbortController>();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [consumeTarget, setConsumeTarget] = useState<InventoryItemDto | null>(null);
  const [consumeQty, setConsumeQty] = useState(1);
  const [consumeJobCard, setConsumeJobCard] = useState('SRM-JC-2026-089');

  const [restockTarget, setRestockTarget] = useState<InventoryItemDto | null>(null);
  const [restockForm, setRestockForm] = useState({
    costPriceRupees: '',
    unitPriceRupees: '',
  });

  const [newSku, setNewSku] = useState({
    barcode: '',
    partNumber: '',
    name: '',
    category: 'Filters',
    reorderLevel: '4',
    costPriceRupees: '',
    unitPriceRupees: '',
    supplier: '',
    shelfLocation: 'Rack A-2',
  });

  const loadInventory = useCallback(async () => {
    inventoryRequest.current?.abort();
    const controller = new AbortController();
    inventoryRequest.current = controller;
    setLoading(true);
    try {
      const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/dashboard/inventory${qs}`, { cache: 'no-store', signal: controller.signal });
      const json = await res.json();
      if (!controller.signal.aborted && res.ok && json.success) {
        setItems(json.data.items);
      }
    } catch {
      if (!controller.signal.aborted) setFeedback('Could not load inventory.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadInventory, 150);
    return () => { clearTimeout(timer); inventoryRequest.current?.abort(); };
  }, [loadInventory]);

  const handleConsumeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consumeTarget) return;
    setFeedback('');
    const res = await fetch('/api/dashboard/inventory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CONSUME',
        id: consumeTarget.id,
        quantity: consumeQty,
        jobCardNumber: consumeJobCard,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to issue spare part');
    } else {
      setFeedback(`Issued ${consumeQty}x ${consumeTarget.partNumber} to ${consumeJobCard}.`);
      setConsumeTarget(null);
      loadInventory();
    }
  };

  const handleAdminCreateSku = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    const res = await fetch('/api/dashboard/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        barcode: newSku.barcode,
        partNumber: newSku.partNumber,
        name: newSku.name,
        category: newSku.category,
        reorderLevel: Number(newSku.reorderLevel) || 4,
        costPricePaise: Math.round((Number(newSku.costPriceRupees) || 0) * 100),
        unitPricePaise: Math.round((Number(newSku.unitPriceRupees) || 0) * 100),
        supplier: newSku.supplier,
        shelfLocation: newSku.shelfLocation,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to create SKU');
    } else {
      setFeedback(`Added SKU ${json.data.partNumber} to workshop inventory.`);
      setAddModalOpen(false);
      loadInventory();
    }
  };

  const handleAdminRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    setFeedback('');
    const res = await fetch('/api/dashboard/inventory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'RESTOCK_OR_UPDATE',
        id: restockTarget.id,
        costPricePaise: Math.round((Number(restockForm.costPriceRupees) || 0) * 100),
        unitPricePaise: Math.round((Number(restockForm.unitPriceRupees) || 0) * 100),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setFeedback(json.error?.message || 'Unable to update stock & cost pricing');
    } else {
      setFeedback(`Admin updated stock & pricing for ${restockTarget.partNumber}.`);
      setRestockTarget(null);
      loadInventory();
    }
  };

  const lowCount = items.filter((i) => i.stockLevel === 'LOW_STOCK').length;
  const outCount = items.filter((i) => i.stockLevel === 'OUT_OF_STOCK').length;
  const totalCostPaise = isAdmin
    ? items.reduce((s, i) => s + (i.costPricePaise ?? 0) * i.quantityInStock, 0)
    : 0;
  const totalRetailPaise = items.reduce((s, i) => s + i.unitPricePaise * i.quantityInStock, 0);

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Spare Parts & Stock Availability"
        description={
          isAdmin
            ? 'Full parts inventory ledger with purchase cost prices, gross profit margins, and supplier restocking.'
            : 'Real-time parts stock levels, shelf bins, customer MRP rates, and workshop floor consumption (purchase cost prices hidden).'
        }
        actions={<div className="flex flex-wrap gap-2">
          <Button href="/dashboard/inventory/history" variant="outline" size="sm">Stock history</Button>
          {can(PERMISSIONS.SUPPLIER_PAYMENTS_MANAGE) && <Button href="/dashboard/inventory/purchases" variant="outline" size="sm">Supplier purchases</Button>}
          {isAdmin && <Button variant="accent" size="sm" onClick={() => setAddModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Add SKU (Admin)
          </Button>}
        </div>}
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total SKUs Tracked" value={items.length} icon={Package} />
        <KpiCard
          label="Low Stock Alerts"
          value={lowCount}
          tone={lowCount > 0 ? 'warning' : 'success'}
        />
        <KpiCard
          label="Out of Stock"
          value={outCount}
          tone={outCount > 0 ? 'danger' : 'success'}
        />
        {isAdmin ? (
          <KpiCard
            label="Stock Cost Valuation"
            value={formatPaise(totalCostPaise)}
            hint={`Retail value: ${formatPaise(totalRetailPaise)}`}
            tone="accent"
          />
        ) : (
          <KpiCard
            label="Ready to Issue SKUs"
            value={items.filter((i) => i.quantityInStock > 0).length}
            hint="Purchase cost & margins restricted to Admin"
            tone="success"
          />
        )}
      </div>

      <FilterBar>
        <div className="sm:col-span-8 relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            placeholder="Search by SKU, product name or barcode"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-4 flex items-center justify-end text-xs text-[#64748B]">
          <BarcodeCamera onScan={setSearch} />
          <span className="ml-2">{items.length} items shown</span>
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading inventory...</div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No spare parts found"
            description="Adjust your search filter or ask Admin to add a new SKU."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Part / SKU</TableHead>
                <TableHead>Shelf Bin</TableHead>
                <TableHead>Available Qty</TableHead>
                <TableHead>Selling Price</TableHead>
                {isAdmin && <TableHead>Purchase Cost (Admin)</TableHead>}
                {isAdmin && <TableHead>Profit Margin (Admin)</TableHead>}
                <TableHead>Stock Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-mono font-bold text-[#0F172A]">{item.partNumber}</div>
                    <div className="text-xs font-medium text-[#1E293B]">{item.name}</div>
                    {item.barcode && <div className="text-[11px]">{item.barcode}</div>}
                    <div className="text-[11px] text-[#64748B]">{item.category}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{item.shelfLocation}</TableCell>
                  <TableCell className="tabular-nums font-bold">
                    {item.quantityInStock}{' '}
                    <span className="text-[11px] font-normal text-[#64748B]">
                      (Min {item.reorderLevel})
                      <span className="block">{item.quantityReserved || 0} reserved</span>
                    </span>
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatPaise(item.unitPricePaise)}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="tabular-nums text-[#334155]">
                      {typeof item.costPricePaise === 'number'
                        ? formatPaise(item.costPricePaise)
                        : '—'}
                    </TableCell>
                  )}
                  {isAdmin && (
                    <TableCell className="tabular-nums">
                      {typeof item.unitMarginPaise === 'number' ? (
                        <span className="font-semibold text-emerald-700">
                          {formatPaise(item.unitMarginPaise)} ({item.marginPercent}%)
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge
                      variant={
                        item.stockLevel === 'IN_STOCK'
                          ? 'success'
                          : item.stockLevel === 'LOW_STOCK'
                            ? 'warning'
                            : 'error'
                      }
                    >
                      {item.stockLevel.replace(/_/g, ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button href={'/dashboard/inventory/history?sku=' + encodeURIComponent(item.partNumber)} variant="outline" size="sm">History</Button>
                    <div className="flex justify-end gap-1.5">
                      {can(PERMISSIONS.INVENTORY_CONSUME) && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={item.quantityInStock <= 0}
                          onClick={() => {
                            setConsumeTarget(item);
                            setConsumeQty(1);
                          }}
                        >
                          Issue Part
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setRestockTarget(item);
                            setRestockForm({
                                                        costPriceRupees: String((item.costPricePaise ?? 0) / 100),
                              unitPriceRupees: String(item.unitPricePaise / 100),
                            });
                          }}
                        >
                          Pricing / Cost
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Consume Part Modal (Manager + Admin) */}
      {consumeTarget && (
        <Modal
          isOpen={Boolean(consumeTarget)}
          onClose={() => setConsumeTarget(null)}
          title={`Issue Spare Part — ${consumeTarget.partNumber}`}
          description={`${consumeTarget.name} • Available: ${consumeTarget.quantityInStock} units`}
        >
          <form onSubmit={handleConsumeSubmit} className="space-y-3">
            <div>
              <Label htmlFor="issue-jc">Job Card Reference</Label>
              <Input
                id="issue-jc"
                required
                value={consumeJobCard}
                onChange={(e) => setConsumeJobCard(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="issue-qty">Quantity to Consume</Label>
              <Input
                id="issue-qty"
                type="number"
                min={1}
                max={consumeTarget.quantityInStock}
                required
                value={consumeQty}
                onChange={(e) => setConsumeQty(Number(e.target.value) || 1)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setConsumeTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Confirm Issue
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Admin-only Add SKU Modal */}
      {isAdmin && (
        <Modal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          title="Add Spare Part SKU (Admin)"
          description="New products start at zero stock. Confirm a supplier receipt to add units."
        >
          <form onSubmit={handleAdminCreateSku} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="inventory-barcode">Barcode</Label>
                <Input id="inventory-barcode" maxLength={100} value={newSku.barcode}
                  onChange={e => setNewSku({ ...newSku, barcode: e.target.value })} />
                <BarcodeCamera onScan={barcode => setNewSku(current => ({ ...current, barcode }))} />
              </div>
              <div>
                <Label htmlFor="sku-num">Part Number *</Label>
                <Input
                  id="sku-num"
                  required
                  value={newSku.partNumber}
                  onChange={(e) => setNewSku({ ...newSku, partNumber: e.target.value })}
                  placeholder="SRM-FLT-882"
                />
              </div>
              <div>
                <Label htmlFor="sku-cat">Category</Label>
                <Select
                  id="sku-cat"
                  value={newSku.category}
                  onChange={(e) => setNewSku({ ...newSku, category: e.target.value })}
                >
                  <option value="Oils & Fluids">Oils &amp; Fluids</option>
                  <option value="Filters">Filters</option>
                  <option value="Brakes">Brakes</option>
                  <option value="Suspension">Suspension</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Engine Parts">Engine Parts</option>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="sku-name">Part Description *</Label>
              <Input
                id="sku-name"
                required
                value={newSku.name}
                onChange={(e) => setNewSku({ ...newSku, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sku-cost">Purchase Cost (₹)</Label>
                <Input
                  id="sku-cost"
                  type="number"
                  required
                  value={newSku.costPriceRupees}
                  onChange={(e) => setNewSku({ ...newSku, costPriceRupees: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="sku-sell">Customer Selling Price (₹) *</Label>
                <Input
                  id="sku-sell"
                  type="number"
                  required
                  value={newSku.unitPriceRupees}
                  onChange={(e) => setNewSku({ ...newSku, unitPriceRupees: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sku-sup">Supplier Name</Label>
                <Input
                  id="sku-sup"
                  value={newSku.supplier}
                  onChange={(e) => setNewSku({ ...newSku, supplier: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Save SKU
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Admin-only Pricing & Cost Edit Modal */}
      {isAdmin && restockTarget && (
        <Modal
          isOpen={Boolean(restockTarget)}
          onClose={() => setRestockTarget(null)}
          title={`Admin Pricing — ${restockTarget.partNumber}`}
        >
          <form onSubmit={handleAdminRestockSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="rst-cost">Purchase Cost Price (₹)</Label>
                <Input
                  id="rst-cost"
                  type="number"
                  value={restockForm.costPriceRupees}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, costPriceRupees: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="rst-sell">Selling Price (₹)</Label>
                <Input
                  id="rst-sell"
                  type="number"
                  value={restockForm.unitPriceRupees}
                  onChange={(e) =>
                    setRestockForm({ ...restockForm, unitPriceRupees: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRestockTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Save Pricing
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

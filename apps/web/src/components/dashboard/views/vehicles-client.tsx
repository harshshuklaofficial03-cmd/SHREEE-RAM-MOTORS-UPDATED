'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Car, Plus, Search } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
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
import { formatDate } from '@/lib/utils';
import type { MockVehicle } from '@/lib/mock-data';

export function VehiclesClient() {
  const [vehicles, setVehicles] = useState<MockVehicle[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [form, setForm] = useState({
    registrationNumber: '',
    make: '',
    model: '',
    year: String(new Date().getFullYear()),
    fuelType: 'PETROL',
    odometerKm: '',
    ownerName: '',
    ownerPhone: '',
  });

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/dashboard/vehicles${q}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setVehicles(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          year: Number(form.year),
          odometerKm: Number(form.odometerKm) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback(json.error?.message || 'Unable to register vehicle');
      } else {
        setFeedback(`Vehicle ${json.data.registrationNumber} added.`);
        setModalOpen(false);
        setForm({
          registrationNumber: '',
          make: '',
          model: '',
          year: String(new Date().getFullYear()),
          fuelType: 'PETROL',
          odometerKm: '',
          ownerName: '',
          ownerPhone: '',
        });
        loadVehicles();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Vehicles Registry"
        description="Maintain customer vehicle specifications, registration numbers, fuel types, and odometer history."
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Register Vehicle
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A]">
          {feedback}
        </div>
      )}

      <FilterBar>
        <div className="sm:col-span-8 relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            placeholder="Search registration number, make, model, or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-4 flex items-center justify-end text-xs text-[#64748B]">
          {vehicles.length} vehicles registered
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading vehicles...</div>
        ) : vehicles.length === 0 ? (
          <EmptyState
            icon={Car}
            title="No matching vehicles"
            description="Try a different registration number or add a new vehicle."
            actionLabel="Register Vehicle"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Registration</TableHead>
                <TableHead>Vehicle Model</TableHead>
                <TableHead>Fuel</TableHead>
                <TableHead>Odometer</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Last Service</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-mono font-bold text-[#0F172A]">
                    {v.registrationNumber}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">
                      {v.make} {v.model}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {v.year} • {v.color}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{v.fuelType}</Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {v.odometerKm.toLocaleString('en-IN')} km
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-[#1E293B]">{v.ownerName}</div>
                    <div className="text-[11px] text-[#64748B]">{v.ownerPhone}</div>
                  </TableCell>
                  <TableCell>{formatDate(v.lastServiceDate)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Customer Vehicle"
      >
        <form onSubmit={handleAddVehicle} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="veh-reg">Registration No *</Label>
              <Input
                id="veh-reg"
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="UP 70 CD 9001"
              />
            </div>
            <div>
              <Label htmlFor="veh-fuel">Fuel Type</Label>
              <Select
                id="veh-fuel"
                value={form.fuelType}
                onChange={(e) => setForm({ ...form, fuelType: e.target.value })}
              >
                <option value="PETROL">PETROL</option>
                <option value="DIESEL">DIESEL</option>
                <option value="CNG">CNG</option>
                <option value="HYBRID">HYBRID</option>
                <option value="ELECTRIC">ELECTRIC</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="veh-make">Make *</Label>
              <Input
                id="veh-make"
                required
                value={form.make}
                onChange={(e) => setForm({ ...form, make: e.target.value })}
                placeholder="Hyundai"
              />
            </div>
            <div>
              <Label htmlFor="veh-model">Model *</Label>
              <Input
                id="veh-model"
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="i20 Sportz"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="veh-odo">Current Odometer (km)</Label>
              <Input
                id="veh-odo"
                type="number"
                value={form.odometerKm}
                onChange={(e) => setForm({ ...form, odometerKm: e.target.value })}
                placeholder="24500"
              />
            </div>
            <div>
              <Label htmlFor="veh-owner">Owner Name *</Label>
              <Input
                id="veh-owner"
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="veh-phone">Owner Phone</Label>
            <Input
              id="veh-phone"
              value={form.ownerPhone}
              onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" isLoading={submitting}>
              Save Vehicle
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

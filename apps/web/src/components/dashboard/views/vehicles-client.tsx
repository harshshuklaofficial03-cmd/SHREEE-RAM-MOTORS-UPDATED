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
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateIndianMobile,
  validateIntegerInput,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';
import type { MockVehicle } from '@/lib/mock-data';

export function VehiclesClient() {
  const [vehicles, setVehicles] = useState<MockVehicle[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState('');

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
    setModalError('');
    const nextErrors: Record<string, string> = {};
    const regRes = validateVehicleRegistration(form.registrationNumber, { required: true });
    const makeRes = validateMeaningfulName(form.make, { labelEn: 'Make', minLen: 2, maxLen: 50 });
    const modelRes = validateMeaningfulText(form.model, { labelEn: 'Model', minLen: 1, maxLen: 60, minLetters: 1 });
    const odoRes = validateIntegerInput(form.odometerKm === '' ? 0 : form.odometerKm, {
      labelEn: 'Odometer (km)',
      min: 0,
      max: 2000000,
      required: false,
    });
    const ownerRes = validateMeaningfulName(form.ownerName, { labelEn: 'Owner name' });
    const phoneRes = validateIndianMobile(form.ownerPhone, { required: true, labelEn: 'owner mobile number' });

    collectFieldError(nextErrors, 'registrationNumber', regRes);
    collectFieldError(nextErrors, 'make', makeRes);
    collectFieldError(nextErrors, 'model', modelRes);
    collectFieldError(nextErrors, 'odometerKm', odoRes);
    collectFieldError(nextErrors, 'ownerName', ownerRes);
    collectFieldError(nextErrors, 'ownerPhone', phoneRes);
    setFormErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        registrationNumber: 'veh-reg',
        make: 'veh-make',
        model: 'veh-model',
        odometerKm: 'veh-odo',
        ownerName: 'veh-owner',
        ownerPhone: 'veh-phone',
      });
      return;
    }

    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/vehicles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationNumber: regRes.value,
          make: makeRes.value,
          model: modelRes.value,
          year: Number(form.year) || new Date().getFullYear(),
          fuelType: form.fuelType,
          odometerKm: odoRes.value,
          ownerName: ownerRes.value,
          ownerPhone: phoneRes.value,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (json.error?.fields) setFormErrors(json.error.fields);
        setModalError(json.error?.message || 'Unable to register vehicle');
      } else {
        setFeedback(`Vehicle ${json.data.registrationNumber} added.`);
        setModalOpen(false);
        setFormErrors({});
        setModalError('');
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
        onClose={() => { setModalOpen(false); setFormErrors({}); setModalError(''); }}
        title="Register Customer Vehicle"
      >
        <form onSubmit={handleAddVehicle} noValidate className="space-y-3">
          {modalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {modalError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="veh-reg">Registration No *</Label>
              <Input
                id="veh-reg"
                required
                value={form.registrationNumber}
                error={formErrors.registrationNumber}
                onChange={(e) => {
                  setForm({ ...form, registrationNumber: e.target.value.toUpperCase() });
                  if (formErrors.registrationNumber) setFormErrors({ ...formErrors, registrationNumber: '' });
                }}
                placeholder="UP 70 CD 9001 or 22 BH 1234 AA"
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
                error={formErrors.make}
                onChange={(e) => {
                  setForm({ ...form, make: e.target.value });
                  if (formErrors.make) setFormErrors({ ...formErrors, make: '' });
                }}
                placeholder="Hyundai"
              />
            </div>
            <div>
              <Label htmlFor="veh-model">Model *</Label>
              <Input
                id="veh-model"
                required
                value={form.model}
                error={formErrors.model}
                onChange={(e) => {
                  setForm({ ...form, model: e.target.value });
                  if (formErrors.model) setFormErrors({ ...formErrors, model: '' });
                }}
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
                min={0}
                value={form.odometerKm}
                error={formErrors.odometerKm}
                onChange={(e) => {
                  setForm({ ...form, odometerKm: e.target.value });
                  if (formErrors.odometerKm) setFormErrors({ ...formErrors, odometerKm: '' });
                }}
                placeholder="24500"
              />
            </div>
            <div>
              <Label htmlFor="veh-owner">Owner Name *</Label>
              <Input
                id="veh-owner"
                required
                value={form.ownerName}
                error={formErrors.ownerName}
                onChange={(e) => {
                  setForm({ ...form, ownerName: e.target.value });
                  if (formErrors.ownerName) setFormErrors({ ...formErrors, ownerName: '' });
                }}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="veh-phone">Owner Phone *</Label>
            <Input
              id="veh-phone"
              type="tel"
              required
              value={form.ownerPhone}
              error={formErrors.ownerPhone}
              onChange={(e) => {
                setForm({ ...form, ownerPhone: e.target.value });
                if (formErrors.ownerPhone) setFormErrors({ ...formErrors, ownerPhone: '' });
              }}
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

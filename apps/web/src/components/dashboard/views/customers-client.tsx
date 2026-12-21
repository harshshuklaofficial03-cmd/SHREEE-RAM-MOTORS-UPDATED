'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { useRole } from '@/components/dashboard/role-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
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
import { formatDate, formatPaise } from '@/lib/utils';
import type { CustomerDto } from '@/lib/auth/redaction';

export function CustomersClient() {
  const { isAdmin } = useRole();
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [form, setForm] = useState({ name: '', phone: '', email: '' });

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/dashboard/customers${q}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setCustomers(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback('');
    try {
      const res = await fetch('/api/dashboard/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedback(json.error?.message || 'Unable to register customer');
      } else {
        setFeedback(`Customer ${json.data.name} added to directory.`);
        setModalOpen(false);
        setForm({ name: '', phone: '', email: '' });
        loadCustomers();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Customer Directory"
        description={
          isAdmin
            ? 'Customer contact profiles, vehicle count, and Admin-only lifetime spend history.'
            : 'Customer contact profiles and visit dates for floor coordination (revenue metrics restricted to Admin).'
        }
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Customer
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
            placeholder="Search customers by name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-4 flex items-center justify-end text-xs text-[#64748B]">
          {customers.length} customers listed
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading customer records...</div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Register a walk-in customer or clear your search filter."
            actionLabel="Add Customer"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Vehicles</TableHead>
                <TableHead>Last Visit</TableHead>
                {isAdmin && <TableHead className="text-right">Lifetime Spend (Admin)</TableHead>}
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-semibold text-[#0F172A]">{c.name}</TableCell>
                  <TableCell>
                    <div>{c.phone}</div>
                    {c.email && <div className="text-[11px] text-[#64748B]">{c.email}</div>}
                  </TableCell>
                  <TableCell className="tabular-nums">{c.vehiclesCount}</TableCell>
                  <TableCell>{formatDate(c.lastVisit)}</TableCell>
                  {isAdmin && (
                    <TableCell className="text-right font-semibold tabular-nums">
                      {typeof c.totalSpentPaise === 'number' ? formatPaise(c.totalSpentPaise) : '—'}
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge variant={c.status === 'ACTIVE' ? 'success' : 'default'}>
                      {c.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Customer"
        description="Adds a verified customer record to the workshop CRM."
      >
        <form onSubmit={handleCreateCustomer} className="space-y-3">
          <div>
            <Label htmlFor="cust-name">Full Name *</Label>
            <Input
              id="cust-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cust-phone">10-Digit Mobile Number *</Label>
            <Input
              id="cust-phone"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="cust-email">Email Address (Optional)</Label>
            <Input
              id="cust-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" isLoading={submitting}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

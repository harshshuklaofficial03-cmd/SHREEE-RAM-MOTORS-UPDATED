'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { DashboardPageHeader, FilterBar, KpiCard } from '@/components/dashboard/dashboard-ui';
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
import { formatDate, formatPaise } from '@/lib/utils';
import {
  collectFieldError,
  focusFirstInvalidElement,
  validateMeaningfulName,
  validateMeaningfulText,
  validateMoneyRupees,
} from '@/lib/validation';
import type { MockExpense } from '@/lib/mock-data';

export function ExpensesClient() {
  const [expenses, setExpenses] = useState<MockExpense[]>([]);
  const [summary, setSummary] = useState({
    totalExpensesPaise: 0,
    supplierPaymentsPaise: 0,
    salariesPaise: 0,
  });
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'Supplier Payments' as MockExpense['category'],
    amountRupees: '',
    vendorOrRecipient: '',
    invoiceOrReceiptRef: '',
  });

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        categoryFilter !== 'ALL'
          ? `?category=${encodeURIComponent(categoryFilter)}`
          : '';
      const res = await fetch(`/api/dashboard/expenses${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setExpenses(json.data.items);
        setSummary(json.data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const nextErrors: Record<string, string> = {};
    const titleRes = validateMeaningfulText(form.title, { labelEn: 'Entry title', minLen: 2, maxLen: 120, minLetters: 2 });
    const amtRes = validateMoneyRupees(form.amountRupees, { labelEn: 'Amount (₹)', allowZero: false });
    const vendorRes = validateMeaningfulName(form.vendorOrRecipient, { labelEn: 'Vendor or recipient', minLen: 2, maxLen: 120 });
    collectFieldError(nextErrors, 'title', titleRes);
    collectFieldError(nextErrors, 'amountPaise', amtRes);
    collectFieldError(nextErrors, 'vendorOrRecipient', vendorRes);
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidElement(nextErrors, {
        title: 'exp-title',
        amountPaise: 'exp-amt',
        vendorOrRecipient: 'exp-vend',
      });
      return;
    }

    setFeedback('');
    const res = await fetch('/api/dashboard/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: titleRes.value,
        category: form.category,
        amountPaise: amtRes.value,
        vendorOrRecipient: vendorRes.value,
        invoiceOrReceiptRef: form.invoiceOrReceiptRef.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      if (json.error?.fields) setFormErrors(json.error.fields);
      setModalError(json.error?.message || 'Unable to record entry');
    } else {
      setFeedback(`Recorded ${json.data.category}: ${json.data.title}.`);
      setModalOpen(false);
      setFormErrors({});
      setModalError('');
      setForm({
        title: '',
        category: 'Supplier Payments',
        amountRupees: '',
        vendorOrRecipient: '',
        invoiceOrReceiptRef: '',
      });
      loadExpenses();
    }
  };

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Expenses, Supplier Payments & Payroll"
        description="Strictly confidential Owner ledger tracking spare parts supplier settlements, staff salaries, and workshop overheads."
        badge={<Badge variant="orange">Admin Only</Badge>}
        actions={
          <Button variant="accent" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Record Outflow
          </Button>
        }
      />

      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Operating Outflow"
          value={formatPaise(summary.totalExpensesPaise)}
          icon={Wallet}
          tone="warning"
        />
        <KpiCard
          label="Supplier Part Settlements"
          value={formatPaise(summary.supplierPaymentsPaise)}
          hint="Parts vendors & distributor invoices"
        />
        <KpiCard
          label="Staff Salaries & Payroll"
          value={formatPaise(summary.salariesPaise)}
          hint="Confidential technician & staff salaries"
        />
      </div>

      <FilterBar>
        <div className="sm:col-span-5">
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">All Outflow Categories</option>
            <option value="Supplier Payments">Supplier Payments</option>
            <option value="Staff Salaries">Staff Salaries</option>
            <option value="Workshop Rent">Workshop Rent</option>
            <option value="Electricity & Utilities">Electricity &amp; Utilities</option>
            <option value="Equipment Maintenance">Equipment Maintenance</option>
            <option value="Consumables & Shop Supplies">Consumables &amp; Shop Supplies</option>
          </Select>
        </div>
        <div className="sm:col-span-7 flex items-center justify-end text-xs text-[#64748B]">
          Protected route &amp; API: Manager role is blocked at server level (403 Forbidden).
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading financial ledger...</div>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No expense records found"
            description="Add a supplier settlement, salary payroll, or workshop utility expense."
            actionLabel="Record Outflow"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Vendor / Recipient</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map((exp) => (
                <TableRow key={exp.id}>
                  <TableCell className="font-semibold text-[#0F172A]">{exp.title}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        exp.category === 'Staff Salaries'
                          ? 'orange'
                          : exp.category === 'Supplier Payments'
                            ? 'info'
                            : 'default'
                      }
                    >
                      {exp.category}
                    </Badge>
                  </TableCell>
                  <TableCell>{exp.vendorOrRecipient}</TableCell>
                  <TableCell className="font-mono text-xs text-[#64748B]">
                    {exp.invoiceOrReceiptRef}
                  </TableCell>
                  <TableCell>{formatDate(exp.date)}</TableCell>
                  <TableCell className="text-right font-bold text-[#0F172A] tabular-nums">
                    {formatPaise(exp.amountPaise)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setFormErrors({}); setModalError(''); }}
        title="Record Expense / Supplier Payment / Salary"
      >
        <form onSubmit={handleCreateExpense} noValidate className="space-y-3">
          {modalError && (
            <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {modalError}
            </p>
          )}
          <div>
            <Label htmlFor="exp-title">Entry Title *</Label>
            <Input
              id="exp-title"
              required
              value={form.title}
              error={formErrors.title}
              onChange={(e) => {
                setForm({ ...form, title: e.target.value });
                if (formErrors.title) setFormErrors({ ...formErrors, title: '' });
              }}
              placeholder="e.g. Brembo Brake Pad Stock Invoice #402"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="exp-cat">Category</Label>
              <Select
                id="exp-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as MockExpense['category'] })
                }
              >
                <option value="Supplier Payments">Supplier Payments</option>
                <option value="Staff Salaries">Staff Salaries</option>
                <option value="Workshop Rent">Workshop Rent</option>
                <option value="Electricity & Utilities">Electricity &amp; Utilities</option>
                <option value="Equipment Maintenance">Equipment Maintenance</option>
                <option value="Consumables & Shop Supplies">Consumables &amp; Shop Supplies</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="exp-amt">Amount (₹) *</Label>
              <Input
                id="exp-amt"
                type="number"
                required
                min={1}
                step="0.01"
                value={form.amountRupees}
                error={formErrors.amountPaise}
                onChange={(e) => {
                  setForm({ ...form, amountRupees: e.target.value });
                  if (formErrors.amountPaise) setFormErrors({ ...formErrors, amountPaise: '' });
                }}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="exp-vend">Vendor or Employee Group *</Label>
              <Input
                id="exp-vend"
                required
                value={form.vendorOrRecipient}
                error={formErrors.vendorOrRecipient}
                onChange={(e) => {
                  setForm({ ...form, vendorOrRecipient: e.target.value });
                  if (formErrors.vendorOrRecipient) setFormErrors({ ...formErrors, vendorOrRecipient: '' });
                }}
              />
            </div>
            <div>
              <Label htmlFor="exp-ref">Bill / Payroll Ref</Label>
              <Input
                id="exp-ref"
                value={form.invoiceOrReceiptRef}
                onChange={(e) => setForm({ ...form, invoiceOrReceiptRef: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Save Ledger Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import type { AuditLogEntry } from '@/lib/services/workshop-store';

export function AuditLogsClient() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (category !== 'all') params.set('category', category);
      if (query.trim()) params.set('q', query.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`/api/dashboard/audit-logs${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setLogs(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [roleFilter, category, query, fromDate, toDate]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 150);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Audit Logs & Supervisor Activity History"
        description="Searchable immutable activity stream for purchases, stock movements, estimates, discounts, invoices, and payments."
        badge={<Badge variant="orange">Admin Only</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={loadLogs}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh Stream
          </Button>
        }
      />

      <FilterBar>
        <div className="sm:col-span-4 relative">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            placeholder="Search staff, invoice/job card #, or action..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-2">
          <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All Categories</option>
            <option value="purchases">Purchases</option>
            <option value="stock">Stock Movements</option>
            <option value="estimates">Estimates</option>
            <option value="discounts">Discounts</option>
            <option value="invoices">Invoices</option>
            <option value="payments">Payments</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="ALL">All Staff</option>
            <option value="SUPERVISOR">Supervisors Only</option>
            <option value="OWNER">Admin Only</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Input
            type="date"
            aria-label="Filter from date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Input
            type="date"
            aria-label="Filter to date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading audit trail...</div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No audit events found"
            description="Adjust your search or category filter to view matching workshop activity."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Staff Member</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-[11px] font-mono text-[#64748B] whitespace-nowrap">
                    {new Date(entry.createdAt).toLocaleString('en-IN')}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">{entry.actorName}</div>
                    <Badge variant={entry.actorRole === 'OWNER' ? 'orange' : 'info'} className="mt-0.5">
                      {entry.actorRole === 'OWNER' ? 'Admin' : 'Supervisor'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{entry.action}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[#334155]">
                    {entry.resourceType}
                    {entry.resourceId ? ` • ${entry.resourceId}` : ''}
                  </TableCell>
                  <TableCell className="text-xs text-[#1E293B]">{entry.summary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

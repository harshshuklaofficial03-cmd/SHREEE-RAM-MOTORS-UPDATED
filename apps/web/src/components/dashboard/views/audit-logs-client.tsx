'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { DashboardPageHeader, FilterBar } from '@/components/dashboard/dashboard-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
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
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = roleFilter !== 'ALL' ? `?role=${roleFilter}` : '';
      const res = await fetch(`/api/dashboard/audit-logs${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success) {
        setLogs(json.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Audit Logs & Manager Activity Monitor"
        description="Immutable activity stream tracking Manager floor updates, parts issues, billing requests, logins, and Owner changes."
        badge={<Badge variant="orange">Admin Only</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={loadLogs}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh Stream
          </Button>
        }
      />

      <FilterBar>
        <div className="sm:col-span-4">
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="ALL">All Staff Activity</option>
            <option value="SUPERVISOR">Manager Activity Only</option>
            <option value="OWNER">Admin Actions Only</option>
          </Select>
        </div>
        <div className="sm:col-span-8 flex items-center justify-end text-xs text-[#64748B]">
          Showing latest {logs.length} server-recorded events
        </div>
      </FilterBar>

      <Card>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#64748B]">Loading audit trail...</div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No audit events found"
            description="Staff operations and governance updates appear here automatically."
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
                      {entry.actorRole === 'OWNER' ? 'Admin' : 'Manager'}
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

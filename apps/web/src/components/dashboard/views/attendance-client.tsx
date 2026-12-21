'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'PAID_LEAVE' | 'WEEKLY_OFF';

interface EmployeeAttendance {
  id: string;
  name: string;
  specialization: string;
  phone: string;
  record: {
    id: string;
    date: string;
    status: AttendanceStatus;
    overtimeHours: number;
    markedAt: string;
    markedByRole: string;
    locked: boolean;
    correctionHistory: Array<{
      previousStatus: string;
      newStatus: string;
      reason: string;
      correctedAt: string;
    }>;
  } | null;
}

interface MonthlySummary {
  employeeId: string;
  employeeName: string;
  present: number;
  halfDay: number;
  absent: number;
  paidLeave: number;
  weeklyOff: number;
  missing: number;
  overtimeHours: number;
}

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  HALF_DAY: 'Half Day',
  ABSENT: 'Absent',
  PAID_LEAVE: 'Paid Leave',
  WEEKLY_OFF: 'Weekly Off',
};

export function AttendanceClient({ isAdmin }: { isAdmin: boolean }) {
  const [date, setDate] = useState('');
  const [month, setMonth] = useState('');
  const [istDate, setIstDate] = useState('');
  const [employees, setEmployees] = useState<EmployeeAttendance[]>([]);
  const [summary, setSummary] = useState<MonthlySummary[]>([]);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async (targetDate?: string, targetMonth?: string) => {
    const params = new URLSearchParams();
    if (targetDate) params.set('date', targetDate);
    if (targetMonth) params.set('month', targetMonth);
    const res = await fetch(`/api/dashboard/attendance?${params.toString()}`, { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message || 'Failed to load attendance');
      return;
    }
    setDate(json.data.date);
    setMonth(json.data.month);
    setIstDate(json.data.istDate);
    setEmployees(json.data.employees);
    setSummary(json.data.monthlySummary);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleMark(employeeId: string, status: AttendanceStatus) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId, date, status, reason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Could not save attendance');
      setNotice(json.data.corrected ? 'Attendance corrected and logged.' : 'Attendance saved.');
      setReason('');
      await load(date, month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkAllPresent() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllPresent: true, date }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Could not mark all present');
      setNotice(
        `Marked ${json.data.markedCount} as ${STATUS_LABELS[json.data.effectiveStatus as AttendanceStatus]} (${json.data.skippedLocked} already locked).`,
      );
      await load(date, month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark all present');
    } finally {
      setBusy(false);
    }
  }

  const isPastDate = Boolean(istDate && date && date !== istDate);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Daily Attendance</h1>
        <p className="text-sm text-slate-500">
          IST 10:00 AM cutoff: Present after 10:00 AM IST is recorded as Half Day. Missing records stay separate from Absent.
        </p>
      </div>

      <Card className="flex flex-wrap items-end gap-4 p-4">
        <div>
          <label htmlFor="att-date" className="block text-xs font-medium text-slate-700">Date (IST)</label>
          <Input
            id="att-date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              load(e.target.value, e.target.value.slice(0, 7));
            }}
          />
        </div>
        <div>
          <label htmlFor="att-month" className="block text-xs font-medium text-slate-700">Summary Month</label>
          <Input
            id="att-month"
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              load(date, e.target.value);
            }}
          />
        </div>
        {isAdmin && (
          <div className="min-w-[240px] flex-1">
            <label htmlFor="att-reason" className="block text-xs font-medium text-slate-700">Admin Correction Reason (required to edit locked)</label>
            <Input
              id="att-reason"
              placeholder="e.g. Biometric/field duty verified"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}
        <Button
          variant="accent"
          disabled={busy || (isPastDate && !isAdmin)}
          onClick={handleMarkAllPresent}
        >
          Mark All Present
        </Button>
      </Card>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      <Card className="divide-y p-4">
        {employees.length === 0 ? (
          <p className="text-sm text-slate-500">No active workshop staff found.</p>
        ) : (
          employees.map((emp) => {
            const lockedForUser = Boolean(emp.record?.locked && !isAdmin);
            const disabled = busy || lockedForUser || (isPastDate && !isAdmin);
            return (
              <div key={emp.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">
                    {emp.specialization} ·{' '}
                    {emp.record ? (
                      <span className="font-semibold text-slate-700">
                        {STATUS_LABELS[emp.record.status]} {emp.record.locked ? '(Locked)' : ''}
                      </span>
                    ) : (
                      <span className="text-amber-700">Missing (Not Marked)</span>
                    )}
                  </p>
                  {emp.record && emp.record.correctionHistory.length > 0 && (() => {
                    const last = emp.record.correctionHistory[emp.record.correctionHistory.length - 1];
                    return last ? (
                      <p className="text-xs text-slate-500">
                        Last edit: {last.previousStatus} → {last.newStatus} ({last.reason})
                      </p>
                    ) : null;
                  })()}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(STATUS_LABELS) as AttendanceStatus[]).map((st) => (
                    <Button
                      key={st}
                      variant={emp.record?.status === st ? 'accent' : 'outline'}
                      disabled={disabled}
                      onClick={() => handleMark(emp.id, st)}
                    >
                      {STATUS_LABELS[st]}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </Card>

      <Card className="overflow-x-auto p-4">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Monthly Summary ({month})</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-slate-500">
              <th className="py-2 pr-3">Employee</th>
              <th className="py-2 pr-3">Present</th>
              <th className="py-2 pr-3">Half Day</th>
              <th className="py-2 pr-3">Absent</th>
              <th className="py-2 pr-3">Paid Leave</th>
              <th className="py-2 pr-3">Weekly Off</th>
              <th className="py-2 pr-3">Missing</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {summary.map((row) => (
              <tr key={row.employeeId}>
                <td className="py-2 pr-3 font-medium">{row.employeeName}</td>
                <td className="py-2 pr-3">{row.present}</td>
                <td className="py-2 pr-3">{row.halfDay}</td>
                <td className="py-2 pr-3">{row.absent}</td>
                <td className="py-2 pr-3">{row.paidLeave}</td>
                <td className="py-2 pr-3">{row.weeklyOff}</td>
                <td className="py-2 pr-3 text-amber-700">{row.missing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

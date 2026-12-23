'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SrmLogoHorizontal, SrmShieldWatermark } from '@/components/brand/srm-brand';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { validateMoneyRupees } from '@/lib/validation';

interface EmployeeSalaryInfo {
  id: string;
  fullName: string;
  specialization: string;
  profile: {
    salaryType: 'MONTHLY' | 'DAILY_WAGE';
    baseRatePaise: number;
    overtimeHourlyRatePaise: number;
    deductAbsentDays: boolean;
    deductHalfDayRatio: number;
    advanceBalancePaise: number;
    carryForwardPaise: number;
  } | null;
}

interface PayrollEntry {
  employeeId: string;
  employeeName: string;
  salaryType: 'MONTHLY' | 'DAILY_WAGE';
  baseRatePaise: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  paidLeaveDays: number;
  weeklyOffDays: number;
  missingDays: number;
  overtimeHours: number;
  baseEarningsPaise: number;
  overtimePayPaise: number;
  bonusPaise: number;
  incentivePaise: number;
  arrearsPaise: number;
  deductionPaise: number;
  advanceRecoveryPaise: number;
  previousCarryForwardPaise: number;
  netPayablePaise: number;
  paidAmountPaise: number;
  balanceCarryForwardPaise: number;
  payments: Array<{
    amountPaise: number;
    method: string;
    reference: string;
    paidAt: string;
    expenseNumber: string;
  }>;
}

interface PayrollOverview {
  month: string;
  employees: EmployeeSalaryInfo[];
  advances: Array<{
    id: string;
    employeeName: string;
    type: string;
    amountPaise: number;
    date: string;
    method: string;
    note: string;
  }>;
  run: {
    id: string;
    month: string;
    status: 'DRAFT' | 'APPROVED' | 'LOCKED';
    entries: PayrollEntry[];
  } | null;
}

const inr = (paise: number) => `₹${(paise / 100).toFixed(2)}`;

export function PayrollClient() {
  const [month, setMonth] = useState('');
  const [data, setData] = useState<PayrollOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Profile form
  const [profEmp, setProfEmp] = useState('');
  const [profType, setProfType] = useState<'MONTHLY' | 'DAILY_WAGE'>('MONTHLY');
  const [profRate, setProfRate] = useState('15000');
  const [profOtRate, setProfOtRate] = useState('100');
  const [deductAbsent, setDeductAbsent] = useState(true);

  // Advance form
  const [advEmp, setAdvEmp] = useState('');
  const [advAmt, setAdvAmt] = useState('');
  const [advMethod, setAdvMethod] = useState<'cash' | 'upi' | 'bank'>('cash');

  // Payslip preview
  const [payslip, setPayslip] = useState<PayrollEntry | null>(null);

  const load = useCallback(async (targetMonth?: string) => {
    const qs = targetMonth ? `?month=${encodeURIComponent(targetMonth)}` : '';
    const res = await fetch(`/api/dashboard/payroll${qs}`, { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message || 'Failed to load payroll');
      return;
    }
    setData(json.data);
    setMonth(json.data.month);
    if (json.data.employees.length > 0) {
      setProfEmp((prev) => prev || json.data.employees[0].id);
      setAdvEmp((prev) => prev || json.data.employees[0].id);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function postAction(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/dashboard/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Payroll action failed');
      setNotice(okMsg);
      await load(month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payroll action failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Employee Payroll (Admin Only)</h1>
          <p className="text-sm text-slate-500">
            Attendance-linked monthly &amp; daily-wage payroll, advances, carry-forward, and salary slips.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              load(e.target.value);
            }}
          />
          <Button
            variant="accent"
            disabled={busy || (data?.run?.status && data.run.status !== 'DRAFT') || false}
            onClick={() => postAction({ action: 'calculate', month }, 'Payroll calculated from attendance.')}
          >
            Calculate Payroll
          </Button>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      {payslip && (
        <Card className="relative space-y-3 overflow-hidden border-slate-900 p-6 print:border-0 print:shadow-none">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]">
            <SrmShieldWatermark className="h-56 w-48 grayscale" />
          </div>
          <div className="relative flex items-start justify-between border-b border-slate-300 pb-3">
            <div>
              <SrmLogoHorizontal className="grayscale print:grayscale" />
              <p className="mt-1 text-xs text-slate-600">
                B.B.S. Engineering College Road, Gaddopur, Phaphamau, Prayagraj · Salary Slip ({month})
              </p>
            </div>
            <div className="flex gap-2 print:hidden">
              <Button variant="outline" onClick={() => window.print()}>
                Print / Save PDF
              </Button>
              <Button variant="outline" onClick={() => setPayslip(null)}>
                Close
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm text-slate-800">
            <div>Employee: <strong>{payslip.employeeName}</strong></div>
            <div>Type: <strong>{payslip.salaryType}</strong></div>
            <div>Present: {payslip.presentDays} · Half: {payslip.halfDays} · Absent: {payslip.absentDays}</div>
            <div>Paid Leave: {payslip.paidLeaveDays} · Weekly Off: {payslip.weeklyOffDays} · Missing: {payslip.missingDays}</div>
            <div>Base Earnings: {inr(payslip.baseEarningsPaise)}</div>
            <div>Overtime ({payslip.overtimeHours}h): {inr(payslip.overtimePayPaise)}</div>
            <div>Bonus / Incentive / Arrears: {inr(payslip.bonusPaise + payslip.incentivePaise + payslip.arrearsPaise)}</div>
            <div>Prev Carry-Forward: {inr(payslip.previousCarryForwardPaise)}</div>
            <div>Deductions: -{inr(payslip.deductionPaise)}</div>
            <div>Advance Recovery: -{inr(payslip.advanceRecoveryPaise)}</div>
            <div className="font-bold">Net Payable: {inr(payslip.netPayablePaise)}</div>
            <div className="font-bold">Paid: {inr(payslip.paidAmountPaise)} · Balance: {inr(payslip.balanceCarryForwardPaise)}</div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 print:hidden">
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold text-slate-900">Salary Profile &amp; Revision</h2>
          <select
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={profEmp}
            onChange={(e) => setProfEmp(e.target.value)}
          >
            {(data?.employees || []).map((e) => (
              <option key={e.id} value={e.id}>{e.fullName}</option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              value={profType}
              onChange={(e) => setProfType(e.target.value as 'MONTHLY' | 'DAILY_WAGE')}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="DAILY_WAGE">Daily Wage</option>
            </select>
            <Input type="number" min={0} placeholder="Rate (₹)" value={profRate} onChange={(e) => setProfRate(e.target.value)} />
            <Input type="number" min={0} placeholder="OT/hr (₹)" value={profOtRate} onChange={(e) => setProfOtRate(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={deductAbsent} onChange={(e) => setDeductAbsent(e.target.checked)} />
            Deduct absent/half days per configured policy
          </label>
          <Button
            disabled={busy || !profEmp}
            onClick={() => {
              const rateRes = validateMoneyRupees(profRate, { labelEn: 'Base rate (₹)', allowZero: true });
              const otRes = validateMoneyRupees(profOtRate || '0', { labelEn: 'Overtime hourly rate (₹)', allowZero: true, required: false });
              if (!rateRes.valid || !otRes.valid) {
                setError(rateRes.error || otRes.error || 'Enter valid salary rates.');
                return;
              }
              void postAction(
                {
                  action: 'saveProfile',
                  employeeId: profEmp,
                  salaryType: profType,
                  baseRatePaise: rateRes.value,
                  overtimeHourlyRatePaise: otRes.value,
                  deductAbsentDays: deductAbsent,
                },
                'Salary profile saved.',
              );
            }}
          >
            Save Profile / Revision
          </Button>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-semibold text-slate-900">Issue Salary Advance</h2>
          <select
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            value={advEmp}
            onChange={(e) => setAdvEmp(e.target.value)}
          >
            {(data?.employees || []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.fullName} (Adv Bal: {inr(e.profile?.advanceBalancePaise || 0)})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min={1} placeholder="Amount (₹)" value={advAmt} onChange={(e) => setAdvAmt(e.target.value)} />
            <select
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              value={advMethod}
              onChange={(e) => setAdvMethod(e.target.value as 'cash' | 'upi' | 'bank')}
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank">Bank</option>
            </select>
          </div>
          <Button
            disabled={busy || !advEmp}
            onClick={() => {
              const advRes = validateMoneyRupees(advAmt, { labelEn: 'Advance amount (₹)', allowZero: false });
              if (!advRes.valid) {
                setError(advRes.error || 'Enter a positive advance amount.');
                return;
              }
              void postAction(
                {
                  action: 'issueAdvance',
                  employeeId: advEmp,
                  amountPaise: advRes.value,
                  method: advMethod,
                },
                'Salary advance recorded.',
              );
            }}
          >
            Record Advance
          </Button>
        </Card>
      </div>

      {data?.run && (
        <Card className="space-y-3 overflow-x-auto p-4 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">
              Payroll Run ({data.run.month}) — Status: {data.run.status}
            </h2>
            <div className="flex gap-2">
              {data.run.status === 'DRAFT' && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => postAction({ action: 'approve', month }, 'Payroll approved.')}
                >
                  Approve Payroll
                </Button>
              )}
              {data.run.status !== 'LOCKED' && (
                <Button
                  variant="accent"
                  disabled={busy}
                  onClick={() => postAction({ action: 'lock', month }, 'Payroll approved & locked.')}
                >
                  Lock Payroll
                </Button>
              )}
            </div>
          </div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-slate-500">
                <th className="py-2 pr-3">Employee</th>
                <th className="py-2 pr-3">Days (P/H/A)</th>
                <th className="py-2 pr-3">Net Payable</th>
                <th className="py-2 pr-3">Paid</th>
                <th className="py-2 pr-3">Carry-Fwd</th>
                <th className="py-2 pr-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.run.entries.map((e) => (
                <tr key={e.employeeId}>
                  <td className="py-2 pr-3 font-medium">{e.employeeName}</td>
                  <td className="py-2 pr-3">{e.presentDays}/{e.halfDays}/{e.absentDays}</td>
                  <td className="py-2 pr-3">{inr(e.netPayablePaise)}</td>
                  <td className="py-2 pr-3">{inr(e.paidAmountPaise)}</td>
                  <td className="py-2 pr-3">{inr(e.balanceCarryForwardPaise)}</td>
                  <td className="flex flex-wrap gap-1.5 py-2 pr-3">
                    <Button variant="outline" onClick={() => setPayslip(e)}>
                      Payslip / PDF
                    </Button>
                    {data.run?.status !== 'DRAFT' && e.balanceCarryForwardPaise > 0 && (
                      <Button
                        variant="accent"
                        disabled={busy}
                        onClick={() =>
                          postAction(
                            {
                              action: 'pay',
                              month,
                              employeeId: e.employeeId,
                              amountPaise: e.balanceCarryForwardPaise,
                              method: 'cash',
                            },
                            `Paid ${e.employeeName}.`,
                          )
                        }
                      >
                        Pay Balance
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

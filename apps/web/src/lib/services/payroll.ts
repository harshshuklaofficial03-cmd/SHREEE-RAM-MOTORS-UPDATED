import { connectToDatabase } from '@/lib/db/mongodb';
import {
  AttendanceModel,
  ExpenseModel,
  MechanicModel,
  PayrollRunModel,
  SalaryAdvanceModel,
  SalaryProfileModel,
} from '@/lib/db/models';
import type { SessionPayload } from '@/lib/auth/session';
import { recordAuditLog } from '@/lib/services/workshop-store';
import { getIstDateAndMinutes } from '@/lib/services/attendance';

export class PayrollError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function getPayrollOverview(monthParam?: string) {
  await connectToDatabase();
  const { istDate } = getIstDateAndMinutes();
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : istDate.slice(0, 7);

  const [mechanics, profiles, advances, run] = await Promise.all([
    MechanicModel.find({ isActive: true }).sort({ fullName: 1 }).lean(),
    SalaryProfileModel.find({}).lean(),
    SalaryAdvanceModel.find({}).sort({ createdAt: -1 }).limit(50).lean(),
    PayrollRunModel.findOne({ month }).lean(),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.employeeId.toString(), p]));

  return {
    month,
    employees: mechanics.map((m) => {
      const id = m._id.toString();
      const prof = profileMap.get(id);
      return {
        id,
        fullName: m.fullName,
        specialization: m.specialization,
        profile: prof
          ? {
              salaryType: prof.salaryType,
              baseRatePaise: prof.baseRatePaise,
              overtimeHourlyRatePaise: prof.overtimeHourlyRatePaise,
              deductAbsentDays: prof.deductAbsentDays,
              deductHalfDayRatio: prof.deductHalfDayRatio,
              advanceBalancePaise: prof.advanceBalancePaise,
              carryForwardPaise: prof.carryForwardPaise,
              revisions: prof.revisions,
            }
          : null,
      };
    }),
    advances: advances.map((a) => ({
      id: a._id.toString(),
      employeeId: a.employeeId.toString(),
      employeeName: a.employeeName,
      type: a.type,
      amountPaise: a.amountPaise,
      date: a.date,
      method: a.method,
      reference: a.reference,
      note: a.note,
    })),
    run: run
      ? {
          id: run._id.toString(),
          month: run.month,
          status: run.status,
          approvedAt: run.approvedAt?.toISOString() || null,
          lockedAt: run.lockedAt?.toISOString() || null,
          entries: run.entries.map((e) => ({
            ...e,
            employeeId: e.employeeId.toString(),
            payments: (e.payments || []).map((p) => ({
              ...p,
              paidAt: p.paidAt.toISOString(),
            })),
          })),
        }
      : null,
  };
}

export async function saveSalaryProfile(
  input: {
    employeeId: string;
    salaryType: 'MONTHLY' | 'DAILY_WAGE';
    baseRatePaise: number;
    overtimeHourlyRatePaise?: number;
    deductAbsentDays?: boolean;
    deductHalfDayRatio?: number;
    effectiveFrom?: string;
    note?: string;
  },
  session: SessionPayload,
) {
  await connectToDatabase();
  const mech = await MechanicModel.findById(input.employeeId).lean();
  if (!mech) throw new PayrollError(404, 'NOT_FOUND', 'Employee not found');
  if (!Number.isFinite(input.baseRatePaise) || input.baseRatePaise < 0) {
    throw new PayrollError(400, 'VALIDATION_FAILED', 'Valid baseRatePaise is required');
  }

  const { istDate } = getIstDateAndMinutes();
  const effectiveFrom =
    input.effectiveFrom && /^\d{4}-\d{2}-\d{2}$/.test(input.effectiveFrom)
      ? input.effectiveFrom
      : istDate;
  const otRate =
    typeof input.overtimeHourlyRatePaise === 'number' && input.overtimeHourlyRatePaise >= 0
      ? Math.round(input.overtimeHourlyRatePaise)
      : 0;
  const deductAbsentDays = input.deductAbsentDays ?? true;
  const deductHalfDayRatio =
    typeof input.deductHalfDayRatio === 'number' &&
    input.deductHalfDayRatio >= 0 &&
    input.deductHalfDayRatio <= 1
      ? input.deductHalfDayRatio
      : 0.5;

  let profile = await SalaryProfileModel.findOne({ employeeId: mech._id });
  if (!profile) {
    profile = await SalaryProfileModel.create({
      employeeId: mech._id,
      employeeName: mech.fullName,
      salaryType: input.salaryType,
      baseRatePaise: Math.round(input.baseRatePaise),
      overtimeHourlyRatePaise: otRate,
      deductAbsentDays,
      deductHalfDayRatio,
      revisions: [
        {
          effectiveFrom,
          salaryType: input.salaryType,
          baseRatePaise: Math.round(input.baseRatePaise),
          overtimeHourlyRatePaise: otRate,
          note: (input.note || 'Initial salary profile').trim(),
          updatedByUserId: session.userId,
          updatedAt: new Date(),
        },
      ],
    });
  } else {
    profile.salaryType = input.salaryType;
    profile.baseRatePaise = Math.round(input.baseRatePaise);
    profile.overtimeHourlyRatePaise = otRate;
    profile.deductAbsentDays = deductAbsentDays;
    profile.deductHalfDayRatio = deductHalfDayRatio;
    profile.revisions.push({
      effectiveFrom,
      salaryType: input.salaryType,
      baseRatePaise: Math.round(input.baseRatePaise),
      overtimeHourlyRatePaise: otRate,
      note: (input.note || 'Salary revision').trim(),
      updatedByUserId: session.userId,
      updatedAt: new Date(),
    });
    await profile.save();
  }

  await recordAuditLog({
    actor: session,
    action: 'SALARY_PROFILE_SAVED',
    resourceType: 'SalaryProfile',
    resourceId: profile._id.toString(),
    summary: `Updated salary profile for ${mech.fullName} (${input.salaryType})`,
  });

  return profile.toObject();
}

export async function issueSalaryAdvance(
  input: {
    employeeId: string;
    amountPaise: number;
    date?: string;
    method: 'cash' | 'upi' | 'bank';
    reference?: string;
    note?: string;
  },
  session: SessionPayload,
) {
  await connectToDatabase();
  const mech = await MechanicModel.findById(input.employeeId).lean();
  if (!mech) throw new PayrollError(404, 'NOT_FOUND', 'Employee not found');
  const amountPaise = Math.round(input.amountPaise);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw new PayrollError(400, 'VALIDATION_FAILED', 'Advance amount must be positive');
  }

  const { istDate } = getIstDateAndMinutes();
  const date = input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : istDate;

  const advance = await SalaryAdvanceModel.create({
    employeeId: mech._id,
    employeeName: mech.fullName,
    type: 'ISSUE',
    amountPaise,
    date,
    method: input.method,
    reference: (input.reference || '').trim(),
    note: (input.note || '').trim(),
    recordedByUserId: session.userId,
  });

  await SalaryProfileModel.findOneAndUpdate(
    { employeeId: mech._id },
    {
      $setOnInsert: { employeeName: mech.fullName, salaryType: 'MONTHLY', baseRatePaise: 0 },
      $inc: { advanceBalancePaise: amountPaise },
    },
    { upsert: true },
  );

  await recordAuditLog({
    actor: session,
    action: 'SALARY_ADVANCE_ISSUED',
    resourceType: 'SalaryAdvance',
    resourceId: advance._id.toString(),
    summary: `Issued salary advance of ₹${(amountPaise / 100).toFixed(2)} to ${mech.fullName}`,
  });

  return advance.toObject();
}

function recomputeNet(entry: {
  baseEarningsPaise: number;
  overtimePayPaise: number;
  bonusPaise: number;
  incentivePaise: number;
  arrearsPaise: number;
  deductionPaise: number;
  advanceRecoveryPaise: number;
  previousCarryForwardPaise: number;
  paidAmountPaise: number;
}) {
  const gross =
    entry.baseEarningsPaise +
    entry.overtimePayPaise +
    entry.bonusPaise +
    entry.incentivePaise +
    entry.arrearsPaise +
    entry.previousCarryForwardPaise;
  const netPayablePaise = Math.max(0, gross - entry.deductionPaise - entry.advanceRecoveryPaise);
  const balanceCarryForwardPaise = Math.max(0, netPayablePaise - entry.paidAmountPaise);
  return { netPayablePaise, balanceCarryForwardPaise };
}

export async function calculatePayrollRun(month: string, session: SessionPayload) {
  await connectToDatabase();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new PayrollError(400, 'VALIDATION_FAILED', 'Month must be YYYY-MM');
  }

  const existing = await PayrollRunModel.findOne({ month });
  if (existing && existing.status !== 'DRAFT') {
    throw new PayrollError(
      409,
      'PAYROLL_LOCKED',
      `Payroll for ${month} is ${existing.status} and cannot be recalculated`,
    );
  }

  const [y = 2026, m = 1] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const { istDate } = getIstDateAndMinutes();
  const todayMonth = istDate.slice(0, 7);
  const elapsedDays =
    month < todayMonth ? daysInMonth : month === todayMonth ? Number(istDate.slice(8, 10)) : 0;

  const [mechanics, profiles, attendance] = await Promise.all([
    MechanicModel.find({ isActive: true }).sort({ fullName: 1 }).lean(),
    SalaryProfileModel.find({}).lean(),
    AttendanceModel.find({ date: { $gte: `${month}-01`, $lte: `${month}-31` } }).lean(),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.employeeId.toString(), p]));
  const prevEntryMap = new Map(
    (existing?.entries || []).map((e) => [e.employeeId.toString(), e]),
  );

  const entries = mechanics.map((mech) => {
    const id = mech._id.toString();
    const prof = profileMap.get(id);
    const salaryType = prof?.salaryType || 'MONTHLY';
    const baseRatePaise = prof?.baseRatePaise || 0;
    const otRate = prof?.overtimeHourlyRatePaise || 0;
    const deductAbsentDays = prof?.deductAbsentDays ?? true;
    const deductHalfDayRatio = prof?.deductHalfDayRatio ?? 0.5;

    const recs = attendance.filter((r) => r.employeeId.toString() === id);
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let paidLeaveDays = 0;
    let weeklyOffDays = 0;
    let overtimeHours = 0;

    for (const r of recs) {
      if (r.status === 'PRESENT') presentDays++;
      else if (r.status === 'HALF_DAY') halfDays++;
      else if (r.status === 'ABSENT') absentDays++;
      else if (r.status === 'PAID_LEAVE') paidLeaveDays++;
      else if (r.status === 'WEEKLY_OFF') weeklyOffDays++;
      overtimeHours += r.overtimeHours || 0;
    }
    const missingDays = Math.max(0, elapsedDays - recs.length);

    let baseEarningsPaise = 0;
    let deductionPaise = 0;
    if (salaryType === 'DAILY_WAGE') {
      const paidDays = presentDays + paidLeaveDays + weeklyOffDays + halfDays * (1 - deductHalfDayRatio);
      baseEarningsPaise = Math.round(paidDays * baseRatePaise);
    } else {
      const perDay = daysInMonth > 0 ? baseRatePaise / daysInMonth : 0;
      baseEarningsPaise = baseRatePaise;
      if (deductAbsentDays) {
        deductionPaise = Math.round((absentDays + halfDays * deductHalfDayRatio) * perDay);
      }
    }

    const overtimePayPaise = Math.round(overtimeHours * otRate);
    const prev = prevEntryMap.get(id);
    const bonusPaise = prev?.bonusPaise || 0;
    const incentivePaise = prev?.incentivePaise || 0;
    const arrearsPaise = prev?.arrearsPaise || 0;
    const advanceRecoveryPaise = Math.min(
      prof?.advanceBalancePaise || 0,
      prev?.advanceRecoveryPaise || 0,
    );
    const previousCarryForwardPaise = prof?.carryForwardPaise || 0;

    const { netPayablePaise, balanceCarryForwardPaise } = recomputeNet({
      baseEarningsPaise,
      overtimePayPaise,
      bonusPaise,
      incentivePaise,
      arrearsPaise,
      deductionPaise,
      advanceRecoveryPaise,
      previousCarryForwardPaise,
      paidAmountPaise: 0,
    });

    return {
      employeeId: mech._id,
      employeeName: mech.fullName,
      salaryType,
      baseRatePaise,
      presentDays,
      halfDays,
      absentDays,
      paidLeaveDays,
      weeklyOffDays,
      missingDays,
      overtimeHours,
      baseEarningsPaise,
      overtimePayPaise,
      bonusPaise,
      incentivePaise,
      arrearsPaise,
      deductionPaise,
      advanceRecoveryPaise,
      previousCarryForwardPaise,
      netPayablePaise,
      paidAmountPaise: 0,
      balanceCarryForwardPaise,
      payments: [],
    };
  });

  const run = existing
    ? await PayrollRunModel.findByIdAndUpdate(
        existing._id,
        { $set: { entries } },
        { new: true },
      )
    : await PayrollRunModel.create({ month, status: 'DRAFT', entries });

  await recordAuditLog({
    actor: session,
    action: 'PAYROLL_CALCULATED',
    resourceType: 'PayrollRun',
    resourceId: run!._id.toString(),
    summary: `Calculated payroll draft for ${month} (${entries.length} employees)`,
  });

  return run!.toObject();
}

export async function updatePayrollEntry(
  month: string,
  employeeId: string,
  adjustments: {
    bonusPaise?: number;
    incentivePaise?: number;
    arrearsPaise?: number;
    deductionPaise?: number;
    advanceRecoveryPaise?: number;
  },
) {
  await connectToDatabase();
  const run = await PayrollRunModel.findOne({ month });
  if (!run) throw new PayrollError(404, 'NOT_FOUND', 'Payroll run not found');
  if (run.status !== 'DRAFT') {
    throw new PayrollError(409, 'PAYROLL_LOCKED', 'Cannot adjust an approved or locked payroll');
  }

  const entry = run.entries.find((e) => e.employeeId.toString() === employeeId);
  if (!entry) throw new PayrollError(404, 'NOT_FOUND', 'Employee entry not found in payroll');

  const prof = await SalaryProfileModel.findOne({ employeeId }).lean();
  const maxAdvance = prof?.advanceBalancePaise || 0;

  if (typeof adjustments.bonusPaise === 'number' && adjustments.bonusPaise >= 0) {
    entry.bonusPaise = Math.round(adjustments.bonusPaise);
  }
  if (typeof adjustments.incentivePaise === 'number' && adjustments.incentivePaise >= 0) {
    entry.incentivePaise = Math.round(adjustments.incentivePaise);
  }
  if (typeof adjustments.arrearsPaise === 'number' && adjustments.arrearsPaise >= 0) {
    entry.arrearsPaise = Math.round(adjustments.arrearsPaise);
  }
  if (typeof adjustments.deductionPaise === 'number' && adjustments.deductionPaise >= 0) {
    entry.deductionPaise = Math.round(adjustments.deductionPaise);
  }
  if (typeof adjustments.advanceRecoveryPaise === 'number' && adjustments.advanceRecoveryPaise >= 0) {
    entry.advanceRecoveryPaise = Math.min(maxAdvance, Math.round(adjustments.advanceRecoveryPaise));
  }

  const { netPayablePaise, balanceCarryForwardPaise } = recomputeNet(entry);
  entry.netPayablePaise = netPayablePaise;
  entry.balanceCarryForwardPaise = balanceCarryForwardPaise;
  await run.save();
  return run.toObject();
}

export async function approveAndLockPayroll(month: string, lock: boolean, session: SessionPayload) {
  await connectToDatabase();
  const run = await PayrollRunModel.findOne({ month });
  if (!run) throw new PayrollError(404, 'NOT_FOUND', 'Payroll run not found');

  if (run.status === 'LOCKED') {
    throw new PayrollError(409, 'ALREADY_LOCKED', 'Payroll is already locked');
  }

  const now = new Date();
  if (run.status === 'DRAFT') {
    run.status = lock ? 'LOCKED' : 'APPROVED';
    run.approvedByUserId = session.userId;
    run.approvedAt = now;
    if (lock) run.lockedAt = now;

    // Apply advance recovery once upon approval
    const { istDate } = getIstDateAndMinutes(now);
    for (const entry of run.entries) {
      if (entry.advanceRecoveryPaise > 0) {
        await SalaryAdvanceModel.create({
          employeeId: entry.employeeId,
          employeeName: entry.employeeName,
          type: 'RECOVERY',
          amountPaise: entry.advanceRecoveryPaise,
          date: istDate,
          method: 'payroll_recovery',
          reference: `PAYROLL-${month}`,
          note: `Recovered in ${month} payroll`,
          recordedByUserId: session.userId,
        });
        await SalaryProfileModel.findOneAndUpdate(
          { employeeId: entry.employeeId },
          { $inc: { advanceBalancePaise: -entry.advanceRecoveryPaise } },
        );
      }
      await SalaryProfileModel.findOneAndUpdate(
        { employeeId: entry.employeeId },
        { $set: { carryForwardPaise: entry.balanceCarryForwardPaise } },
      );
    }
  } else if (run.status === 'APPROVED' && lock) {
    run.status = 'LOCKED';
    run.lockedAt = now;
  }

  await run.save();
  await recordAuditLog({
    actor: session,
    action: lock ? 'PAYROLL_LOCKED' : 'PAYROLL_APPROVED',
    resourceType: 'PayrollRun',
    resourceId: run._id.toString(),
    summary: `${lock ? 'Locked' : 'Approved'} payroll for ${month}`,
  });

  return run.toObject();
}

export async function recordPayrollPayment(
  month: string,
  employeeId: string,
  payment: { amountPaise: number; method: 'cash' | 'upi' | 'bank'; reference?: string },
  session: SessionPayload,
) {
  await connectToDatabase();
  const run = await PayrollRunModel.findOne({ month });
  if (!run) throw new PayrollError(404, 'NOT_FOUND', 'Payroll run not found');
  if (run.status === 'DRAFT') {
    throw new PayrollError(409, 'NOT_APPROVED', 'Approve payroll before recording payments');
  }

  const entry = run.entries.find((e) => e.employeeId.toString() === employeeId);
  if (!entry) throw new PayrollError(404, 'NOT_FOUND', 'Employee entry not found');

  const amountPaise = Math.round(payment.amountPaise);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw new PayrollError(400, 'VALIDATION_FAILED', 'Payment amount must be positive');
  }
  const remaining = Math.max(0, entry.netPayablePaise - entry.paidAmountPaise);
  if (amountPaise > remaining) {
    throw new PayrollError(
      400,
      'EXCEEDS_NET_PAYABLE',
      `Payment exceeds remaining balance (₹${(remaining / 100).toFixed(2)})`,
    );
  }

  const expenseNumber = `SAL-${month.replace('-', '')}-${Date.now().toString().slice(-6)}`;
  await ExpenseModel.create({
    expenseNumber,
    category: 'salaries',
    categoryLabel: 'Salaries & Wages',
    title: `Salary payment: ${entry.employeeName} (${month})`,
    amountPaise,
    date: new Date(),
    vendor: entry.employeeName,
    paymentMethod: payment.method,
    recordedByName: session.fullName,
    notes: payment.reference || `Payroll ${month}`,
  });

  entry.payments.push({
    amountPaise,
    method: payment.method,
    reference: (payment.reference || '').trim(),
    paidAt: new Date(),
    recordedByUserId: session.userId,
    expenseNumber,
  });
  entry.paidAmountPaise += amountPaise;
  entry.balanceCarryForwardPaise = Math.max(0, entry.netPayablePaise - entry.paidAmountPaise);

  await run.save();
  await SalaryProfileModel.findOneAndUpdate(
    { employeeId: entry.employeeId },
    { $set: { carryForwardPaise: entry.balanceCarryForwardPaise } },
  );

  await recordAuditLog({
    actor: session,
    action: 'PAYROLL_PAYMENT_RECORDED',
    resourceType: 'PayrollRun',
    resourceId: run._id.toString(),
    summary: `Paid ₹${(amountPaise / 100).toFixed(2)} to ${entry.employeeName} (${month})`,
  });

  return run.toObject();
}

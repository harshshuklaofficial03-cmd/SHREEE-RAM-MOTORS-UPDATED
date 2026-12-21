import { connectToDatabase } from '@/lib/db/mongodb';
import { AttendanceModel, MechanicModel } from '@/lib/db/models';
import { recordAuditLog } from '@/lib/services/workshop-store';
import type { SessionPayload } from '@/lib/auth/session';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'PAID_LEAVE' | 'WEEKLY_OFF';

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'PRESENT',
  'HALF_DAY',
  'ABSENT',
  'PAID_LEAVE',
  'WEEKLY_OFF',
];

export class AttendanceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Returns current IST (UTC+05:30) date string (YYYY-MM-DD) and minutes since midnight.
 */
export function getIstDateAndMinutes(now = new Date()): { istDate: string; istMinutes: number } {
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  const istDate = `${year}-${month}-${day}`;
  const istMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return { istDate, istMinutes };
}

/**
 * Applies the 10:00 AM IST cutoff rule:
 * - At or before 10:00 AM IST (<= 600 min): PRESENT stays PRESENT (Full Day).
 * - After 10:00 AM IST (> 600 min): PRESENT automatically becomes HALF_DAY.
 */
export function applyIstCutoffRule(
  requestedStatus: AttendanceStatus,
  date: string,
  now = new Date(),
): AttendanceStatus {
  if (requestedStatus !== 'PRESENT') return requestedStatus;
  const { istDate, istMinutes } = getIstDateAndMinutes(now);
  if (date === istDate && istMinutes > 10 * 60) {
    return 'HALF_DAY';
  }
  return 'PRESENT';
}

export async function getAttendanceOverview(dateParam?: string, monthParam?: string) {
  await connectToDatabase();
  const { istDate } = getIstDateAndMinutes();
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : istDate;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : date.slice(0, 7);

  const mechanics = await MechanicModel.find({ isActive: true }).sort({ fullName: 1 }).lean();
  const dayRecords = await AttendanceModel.find({ date }).lean();
  const dayMap = new Map(dayRecords.map((r) => [r.employeeId.toString(), r]));

  const monthRecords = await AttendanceModel.find({
    date: { $gte: `${month}-01`, $lte: `${month}-31` },
  }).lean();

  // Compute days elapsed in the selected month up to today's IST date
  const [y = 2026, m = 1] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayMonth = istDate.slice(0, 7);
  const elapsedDays =
    month < todayMonth ? daysInMonth : month === todayMonth ? Number(istDate.slice(8, 10)) : 0;

  const employees = mechanics.map((mech) => {
    const id = mech._id.toString();
    const rec = dayMap.get(id);
    return {
      id,
      name: mech.fullName,
      specialization: mech.specialization,
      phone: mech.phone,
      record: rec
        ? {
            id: rec._id.toString(),
            date: rec.date,
            status: rec.status as AttendanceStatus,
            overtimeHours: rec.overtimeHours || 0,
            markedAt: rec.markedAt.toISOString(),
            markedByRole: rec.markedByRole,
            locked: rec.locked,
            correctionHistory: (rec.correctionHistory || []).map((c) => ({
              previousStatus: c.previousStatus,
              newStatus: c.newStatus,
              reason: c.reason,
              correctedByUserId: c.correctedByUserId,
              correctedAt: c.correctedAt.toISOString(),
            })),
          }
        : null, // Missing attendance is kept distinct from ABSENT
    };
  });

  const monthlySummary = mechanics.map((mech) => {
    const id = mech._id.toString();
    const recs = monthRecords.filter((r) => r.employeeId.toString() === id);
    const counts = {
      employeeId: id,
      employeeName: mech.fullName,
      present: 0,
      halfDay: 0,
      absent: 0,
      paidLeave: 0,
      weeklyOff: 0,
      missing: Math.max(0, elapsedDays - recs.length),
      overtimeHours: 0,
    };
    for (const r of recs) {
      if (r.status === 'PRESENT') counts.present++;
      else if (r.status === 'HALF_DAY') counts.halfDay++;
      else if (r.status === 'ABSENT') counts.absent++;
      else if (r.status === 'PAID_LEAVE') counts.paidLeave++;
      else if (r.status === 'WEEKLY_OFF') counts.weeklyOff++;
      counts.overtimeHours += r.overtimeHours || 0;
    }
    return counts;
  });

  return { date, month, istDate, employees, monthlySummary };
}

export async function markAttendance(
  input: {
    employeeId?: string;
    markAllPresent?: boolean;
    date?: string;
    status?: AttendanceStatus;
    overtimeHours?: number;
    reason?: string;
  },
  session: SessionPayload,
  now = new Date(),
) {
  await connectToDatabase();
  const { istDate } = getIstDateAndMinutes(now);
  const date = input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : istDate;

  if (date !== istDate && session.role !== 'OWNER') {
    throw new AttendanceError(403, 'FORBIDDEN', 'Only Admin can backdate or edit past attendance');
  }

  if (input.markAllPresent) {
    const mechanics = await MechanicModel.find({ isActive: true }).lean();
    const effectiveStatus = applyIstCutoffRule('PRESENT', date, now);
    let markedCount = 0;
    let skippedLocked = 0;

    for (const mech of mechanics) {
      const existing = await AttendanceModel.findOne({ employeeId: mech._id, date });
      if (existing) {
        skippedLocked++;
        continue;
      }
      await AttendanceModel.create({
        employeeId: mech._id,
        employeeName: mech.fullName,
        date,
        status: effectiveStatus,
        overtimeHours: 0,
        markedAt: now,
        markedByUserId: session.userId,
        markedByRole: session.role,
        locked: true,
      });
      markedCount++;
    }

    return { date, effectiveStatus, markedCount, skippedLocked };
  }

  if (!input.employeeId || !input.status || !ATTENDANCE_STATUSES.includes(input.status)) {
    throw new AttendanceError(400, 'VALIDATION_FAILED', 'Valid employeeId and status are required');
  }

  const mech = await MechanicModel.findById(input.employeeId).lean();
  if (!mech) {
    throw new AttendanceError(404, 'NOT_FOUND', 'Employee not found');
  }

  const existing = await AttendanceModel.findOne({ employeeId: mech._id, date });
  if (existing) {
    if (session.role !== 'OWNER') {
      throw new AttendanceError(
        403,
        'ATTENDANCE_LOCKED',
        'Attendance is locked after submission. Only Admin can edit.',
      );
    }
    const reason = (input.reason || '').trim();
    if (!reason) {
      throw new AttendanceError(400, 'REASON_REQUIRED', 'Admin correction requires a reason');
    }
    const previousStatus = existing.status;
    existing.correctionHistory.push({
      previousStatus,
      newStatus: input.status,
      reason,
      correctedByUserId: session.userId,
      correctedAt: now,
    });
    existing.status = input.status;
    if (typeof input.overtimeHours === 'number' && input.overtimeHours >= 0) {
      existing.overtimeHours = input.overtimeHours;
    }
    await existing.save();

    await recordAuditLog({
      actor: session,
      action: 'ATTENDANCE_CORRECTION',
      resourceType: 'Attendance',
      resourceId: existing._id.toString(),
      summary: `${mech.fullName} (${date}): ${previousStatus} -> ${input.status}. Reason: ${reason}`,
    });

    return { record: existing.toObject(), corrected: true };
  }

  const effectiveStatus = applyIstCutoffRule(input.status, date, now);
  const created = await AttendanceModel.create({
    employeeId: mech._id,
    employeeName: mech.fullName,
    date,
    status: effectiveStatus,
    overtimeHours: typeof input.overtimeHours === 'number' && input.overtimeHours >= 0 ? input.overtimeHours : 0,
    markedAt: now,
    markedByUserId: session.userId,
    markedByRole: session.role,
    locked: true,
  });

  return { record: created.toObject(), corrected: false };
}

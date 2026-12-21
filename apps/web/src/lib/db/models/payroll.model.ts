import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const salaryRevisionSchema = new Schema(
  {
    effectiveFrom: { type: String, required: true }, // YYYY-MM-DD
    salaryType: { type: String, enum: ['MONTHLY', 'DAILY_WAGE'], required: true },
    baseRatePaise: { type: Number, required: true, min: 0 },
    overtimeHourlyRatePaise: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, default: '' },
    updatedByUserId: { type: String, required: true },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const salaryProfileSchema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Mechanic', required: true, unique: true, index: true },
    employeeName: { type: String, required: true, trim: true },
    salaryType: { type: String, enum: ['MONTHLY', 'DAILY_WAGE'], default: 'MONTHLY' },
    baseRatePaise: { type: Number, required: true, default: 0, min: 0 },
    overtimeHourlyRatePaise: { type: Number, default: 0, min: 0 },
    deductAbsentDays: { type: Boolean, default: true },
    deductHalfDayRatio: { type: Number, default: 0.5, min: 0, max: 1 },
    advanceBalancePaise: { type: Number, default: 0, min: 0 },
    carryForwardPaise: { type: Number, default: 0 },
    revisions: { type: [salaryRevisionSchema], default: [] },
  },
  { timestamps: true },
);

const salaryAdvanceSchema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Mechanic', required: true, index: true },
    employeeName: { type: String, required: true, trim: true },
    type: { type: String, enum: ['ISSUE', 'RECOVERY'], required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    date: { type: String, required: true }, // YYYY-MM-DD
    method: { type: String, enum: ['cash', 'upi', 'bank', 'payroll_recovery'], required: true },
    reference: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    recordedByUserId: { type: String, required: true },
  },
  { timestamps: true },
);

const payrollPaymentSchema = new Schema(
  {
    amountPaise: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ['cash', 'upi', 'bank'], required: true },
    reference: { type: String, trim: true, default: '' },
    paidAt: { type: Date, required: true, default: Date.now },
    recordedByUserId: { type: String, required: true },
    expenseNumber: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const payrollEntrySchema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Mechanic', required: true },
    employeeName: { type: String, required: true, trim: true },
    salaryType: { type: String, enum: ['MONTHLY', 'DAILY_WAGE'], required: true },
    baseRatePaise: { type: Number, required: true, min: 0 },
    presentDays: { type: Number, default: 0 },
    halfDays: { type: Number, default: 0 },
    absentDays: { type: Number, default: 0 },
    paidLeaveDays: { type: Number, default: 0 },
    weeklyOffDays: { type: Number, default: 0 },
    missingDays: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    baseEarningsPaise: { type: Number, default: 0 },
    overtimePayPaise: { type: Number, default: 0 },
    bonusPaise: { type: Number, default: 0 },
    incentivePaise: { type: Number, default: 0 },
    arrearsPaise: { type: Number, default: 0 },
    deductionPaise: { type: Number, default: 0 },
    advanceRecoveryPaise: { type: Number, default: 0 },
    previousCarryForwardPaise: { type: Number, default: 0 },
    netPayablePaise: { type: Number, default: 0 },
    paidAmountPaise: { type: Number, default: 0 },
    balanceCarryForwardPaise: { type: Number, default: 0 },
    payments: { type: [payrollPaymentSchema], default: [] },
  },
  { _id: false },
);

const payrollRunSchema = new Schema(
  {
    month: { type: String, required: true, unique: true, index: true }, // YYYY-MM
    status: { type: String, enum: ['DRAFT', 'APPROVED', 'LOCKED'], default: 'DRAFT' },
    approvedByUserId: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    lockedAt: { type: Date, default: null },
    entries: { type: [payrollEntrySchema], default: [] },
  },
  { timestamps: true },
);

export type SalaryProfileDocument = InferSchemaType<typeof salaryProfileSchema> & { _id: mongoose.Types.ObjectId };
export type SalaryAdvanceDocument = InferSchemaType<typeof salaryAdvanceSchema> & { _id: mongoose.Types.ObjectId };
export type PayrollRunDocument = InferSchemaType<typeof payrollRunSchema> & { _id: mongoose.Types.ObjectId };

export const SalaryProfileModel: Model<SalaryProfileDocument> =
  mongoose.models.SalaryProfile || mongoose.model<SalaryProfileDocument>('SalaryProfile', salaryProfileSchema);

export const SalaryAdvanceModel: Model<SalaryAdvanceDocument> =
  mongoose.models.SalaryAdvance || mongoose.model<SalaryAdvanceDocument>('SalaryAdvance', salaryAdvanceSchema);

export const PayrollRunModel: Model<PayrollRunDocument> =
  mongoose.models.PayrollRun || mongoose.model<PayrollRunDocument>('PayrollRun', payrollRunSchema);

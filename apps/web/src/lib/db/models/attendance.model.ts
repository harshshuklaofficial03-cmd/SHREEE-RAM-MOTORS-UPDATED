import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const correctionEntrySchema = new Schema(
  {
    previousStatus: { type: String, required: true },
    newStatus: { type: String, required: true },
    reason: { type: String, required: true, trim: true },
    correctedByUserId: { type: String, required: true },
    correctedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const attendanceSchema = new Schema(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Mechanic', required: true, index: true },
    employeeName: { type: String, required: true, trim: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD in IST
    status: {
      type: String,
      enum: ['PRESENT', 'ABSENT', 'HALF_DAY', 'PAID_LEAVE', 'WEEKLY_OFF'],
      required: true,
    },
    overtimeHours: { type: Number, default: 0, min: 0 },
    markedAt: { type: Date, required: true, default: Date.now },
    markedByUserId: { type: String, required: true },
    markedByRole: { type: String, enum: ['OWNER', 'SUPERVISOR'], required: true },
    locked: { type: Boolean, default: true },
    correctionHistory: { type: [correctionEntrySchema], default: [] },
  },
  { timestamps: true },
);

attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

export type AttendanceDocument = InferSchemaType<typeof attendanceSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AttendanceModel: Model<AttendanceDocument> =
  mongoose.models.Attendance || mongoose.model<AttendanceDocument>('Attendance', attendanceSchema);

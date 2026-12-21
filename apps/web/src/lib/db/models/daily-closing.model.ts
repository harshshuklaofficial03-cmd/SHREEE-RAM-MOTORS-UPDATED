import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const dailyClosingSchema = new Schema(
  {
    date: { type: String, required: true, unique: true, index: true }, // YYYY-MM-DD IST
    openingCashPaise: { type: Number, required: true, default: 0 },
    cashInPaise: { type: Number, required: true, default: 0 },
    cashOutPaise: { type: Number, required: true, default: 0 },
    expectedClosingCashPaise: { type: Number, required: true, default: 0 },
    actualCountedCashPaise: { type: Number, required: true, default: 0 },
    variancePaise: { type: Number, required: true, default: 0 },
    bankUpiInPaise: { type: Number, required: true, default: 0 },
    bankUpiOutPaise: { type: Number, required: true, default: 0 },
    notes: { type: String, trim: true, default: '' },
    closedByUserId: { type: String, required: true },
    closedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

export type DailyClosingDocument = InferSchemaType<typeof dailyClosingSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const DailyClosingModel: Model<DailyClosingDocument> =
  mongoose.models.DailyClosing ||
  mongoose.model<DailyClosingDocument>('DailyClosing', dailyClosingSchema);

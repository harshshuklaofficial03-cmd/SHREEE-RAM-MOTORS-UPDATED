import mongoose, { Schema, Model } from 'mongoose';

export type EstimateStatus = 'draft' | 'sent' | 'approved' | 'rejected';

export interface IEstimateItem {
  description: string;
  quantity: number;
  unitPricePaise: number;
  isLabor: boolean;
  customerSupplied?: boolean;
  hours?: number;
}

export interface IEstimate {
  estimateNumber: string;
  customerId: mongoose.Types.ObjectId;
  vehicleId: mongoose.Types.ObjectId;
  jobCardId?: mongoose.Types.ObjectId;
  items: IEstimateItem[];
  revision?: number;
  approvalDigest?: string;
  decisionSource?: 'link' | 'in_person';
  decidedAt?: Date;
  decisionNote?: string;
  discountPaise?: number;
  gstRatePercent?: number;
  subtotalPaise: number;
  taxAmountPaise: number;
  totalAmountPaise: number;
  status: EstimateStatus;
  validUntil?: Date;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const EstimateItemSchema = new Schema<IEstimateItem>(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    customerSupplied: { type: Boolean, default: false },
    hours: { type: Number },
    isLabor: { type: Boolean, default: false },
  },
  { _id: true },
);

const EstimateSchema = new Schema<IEstimate>(
  {
    estimateNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    jobCardId: {
      type: Schema.Types.ObjectId,
      ref: 'JobCard',
      default: null,
      index: true,
    },
    items: [EstimateItemSchema],
    revision: { type: Number },
    approvalDigest: { type: String, select: false, index: true, sparse: true },
    decisionSource: { type: String, enum: ['link', 'in_person'] },
    decidedAt: { type: Date },
    decisionNote: { type: String, maxlength: 500 },
    discountPaise: { type: Number, min: 0 },
    gstRatePercent: { type: Number, min: 0, max: 28 },
    subtotalPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    taxAmountPaise: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    totalAmountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['draft', 'sent', 'approved', 'rejected'],
      default: 'draft',
      index: true,
    },
    validUntil: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

export const EstimateModel: Model<IEstimate> =
  mongoose.models.Estimate || mongoose.model<IEstimate>('Estimate', EstimateSchema);

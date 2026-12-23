import mongoose, { Schema, Model } from 'mongoose';

export type JobCardStatus =
  | 'created'
  | 'diagnosis'
  | 'waiting_for_parts'
  | 'in_progress'
  | 'quality_check'
  | 'completed'
  | 'delivered';

export interface IJobCardReservation {
  revision: string;
  inventoryItemId: mongoose.Types.ObjectId;
  partNumber: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
}

export interface IJobCardItem {
  customerSupplied?: boolean;
  inventoryItemId?: mongoose.Types.ObjectId;
  partNumber?: string;
  description: string;
  quantity: number;
  hours?: number;
  unitPricePaise: number;
  costPricePaise?: number;
  isLabor: boolean;
}

export interface IJobCard {
  jobCardNumber: string;
  invoiceId?: mongoose.Types.ObjectId;
  qualityCheckedAt?: Date;
  bookingId?: mongoose.Types.ObjectId;
  vehicleId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  registrationNumber?: string;
  carModel?: string;
  customerName?: string;
  customerPhone?: string;
  assignedSupervisorId?: mongoose.Types.ObjectId;
  supervisorName?: string;
  assignedMechanicName?: string;
  bayNumber?: string;
  status: JobCardStatus;
  complaintNotes?: string;
  diagnosisNotes?: string;
  workPerformed?: string;
  estimateRevision?: number;
  estimateStatus?: 'none' | 'sent' | 'approved' | 'rejected';
  gstEnabled?: boolean;
  items: IJobCardItem[];
  reservations: IJobCardReservation[];
  odometerIn?: number;
  odometerOut?: number;
  estimatedCompletion?: Date;
  estimatedCompletionLabel?: string;
  actualCompletion?: Date;
  feedbackTokenDigest?: string;
  feedbackTokenExpiresAt?: Date;
  feedbackTokenIssuedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const JobCardItemSchema = new Schema<IJobCardItem>(
  {
    customerSupplied: { type: Boolean, default: false },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      default: null,
    },
    partNumber: {
      type: String,
      trim: true,
      default: null,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    hours: {
      type: Number,
      min: 0,
      default: null,
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    costPricePaise: {
      type: Number,
      min: 0,
      default: undefined,
    },
    isLabor: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true },
);

const JobCardSchema = new Schema<IJobCard>(
  {
    jobCardNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    qualityCheckedAt: Date,
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
      index: true,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    registrationNumber: {
      type: String,
      uppercase: true,
      trim: true,
      index: true,
      default: null,
    },
    carModel: {
      type: String,
      trim: true,
      default: null,
    },
    customerName: {
      type: String,
      trim: true,
      default: null,
    },
    customerPhone: {
      type: String,
      trim: true,
      default: null,
    },
    assignedSupervisorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    supervisorName: {
      type: String,
      trim: true,
      default: null,
    },
    assignedMechanicName: {
      type: String,
      trim: true,
      default: null,
    },
    bayNumber: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: [
        'created',
        'diagnosis',
        'waiting_for_parts',
        'in_progress',
        'quality_check',
        'completed',
        'delivered',
      ],
      default: 'created',
      index: true,
    },
    complaintNotes: {
      type: String,
      default: null,
    },
    diagnosisNotes: {
      type: String,
      default: null,
    },
    workPerformed: {
      type: String,
      default: null,
    },
    estimateRevision: { type: Number },
    estimateStatus: {
      type: String,
      enum: ['none', 'sent', 'approved', 'rejected'],
      default: 'none',
      index: true,
    },
    gstEnabled: { type: Boolean, default: undefined },
    items: [JobCardItemSchema],
    reservations: [{
      _id: false,
      revision: { type: String, required: true },
      inventoryItemId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
      partNumber: { type: String, required: true },
      description: { type: String, required: true },
      quantity: { type: Number, min: 1, required: true },
      unitPricePaise: { type: Number, min: 0, required: true },
    }],
    odometerIn: {
      type: Number,
      default: null,
    },
    odometerOut: {
      type: Number,
      default: null,
    },
    estimatedCompletion: {
      type: Date,
      default: null,
    },
    estimatedCompletionLabel: {
      type: String,
      trim: true,
      default: null,
    },
    actualCompletion: {
      type: Date,
      default: null,
    },
    feedbackTokenDigest: {
      type: String,
      default: null,
      index: true,
    },
    feedbackTokenExpiresAt: {
      type: Date,
      default: null,
    },
    feedbackTokenIssuedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

JobCardSchema.index({ status: 1, updatedAt: -1 });
JobCardSchema.index({ registrationNumber: 1, createdAt: -1 });
JobCardSchema.index({ assignedSupervisorId: 1, status: 1 });

export const JobCardModel: Model<IJobCard> =
  mongoose.models.JobCard || mongoose.model<IJobCard>('JobCard', JobCardSchema);

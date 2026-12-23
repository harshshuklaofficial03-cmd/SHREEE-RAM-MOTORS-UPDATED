import mongoose, { Schema, type Model } from 'mongoose';

export type FeedbackResolutionStatus = 'none' | 'open' | 'in_progress' | 'resolved';

export interface ICustomerFeedback {
  jobCardId: mongoose.Types.ObjectId;
  jobCardNumber: string;
  invoiceId?: mongoose.Types.ObjectId;
  invoiceNumber?: string;
  customerId?: mongoose.Types.ObjectId;
  vehicleId?: mongoose.Types.ObjectId;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  overallRating: number;
  serviceQualityRating: number;
  staffBehaviourRating: number;
  pricingRating: number;
  deliveryRating: number;
  comment: string;
  language: 'en' | 'hi';
  publicConsent: boolean;
  adminApprovedForPublic: boolean;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  isLowRatingAlert: boolean;
  resolutionStatus: FeedbackResolutionStatus;
  resolutionNotes: string;
  resolvedBy?: mongoose.Types.ObjectId;
  resolvedByName?: string;
  resolvedAt?: Date;
  submittedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const CustomerFeedbackSchema = new Schema<ICustomerFeedback>(
  {
    jobCardId: {
      type: Schema.Types.ObjectId,
      ref: 'JobCard',
      required: true,
      unique: true,
    },
    jobCardNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    carModel: {
      type: String,
      trim: true,
      default: '',
    },
    overallRating: { type: Number, required: true, min: 1, max: 5, index: true },
    serviceQualityRating: { type: Number, required: true, min: 1, max: 5 },
    staffBehaviourRating: { type: Number, required: true, min: 1, max: 5 },
    pricingRating: { type: Number, required: true, min: 1, max: 5 },
    deliveryRating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, default: '', maxlength: 1000 },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    publicConsent: { type: Boolean, default: false, index: true },
    adminApprovedForPublic: { type: Boolean, default: false, index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    isLowRatingAlert: { type: Boolean, default: false, index: true },
    resolutionStatus: {
      type: String,
      enum: ['none', 'open', 'in_progress', 'resolved'],
      default: 'none',
      index: true,
    },
    resolutionNotes: { type: String, trim: true, default: '', maxlength: 1000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedByName: { type: String, trim: true, default: '' },
    resolvedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

CustomerFeedbackSchema.index({ submittedAt: -1 });
CustomerFeedbackSchema.index({ publicConsent: 1, adminApprovedForPublic: 1, submittedAt: -1 });
CustomerFeedbackSchema.index({ overallRating: 1, resolutionStatus: 1 });

export const CustomerFeedbackModel: Model<ICustomerFeedback> =
  mongoose.models.CustomerFeedback ||
  mongoose.model<ICustomerFeedback>('CustomerFeedback', CustomerFeedbackSchema);

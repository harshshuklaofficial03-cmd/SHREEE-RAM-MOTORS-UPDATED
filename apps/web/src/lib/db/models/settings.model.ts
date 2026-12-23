import mongoose, { Schema, Model } from 'mongoose';

export interface IServicePriceConfig {
  serviceId: string;
  name: string;
  category: string;
  basePricePaise: number;
  duration: string;
  isActive: boolean;
}

export interface IBusinessSettings {
  key: string;
  workshopName: string;
  address: string;
  phone: string;
  secondaryPhone?: string;
  email: string;
  operatingHours: string;
  fridayNote: string;
  gstEnabled: boolean;
  gstRatePercent: number;
  gstin: string;
  invoicePrefix: string;
  billingSerial?: number;
  invoiceTerms: string;
  googleReviewUrl?: string;
  managerMaxDiscountPercent: number;
  managerMaxDiscountPaise: number;
  servicePricing: IServicePriceConfig[];
  updatedBy?: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const ServicePriceConfigSchema = new Schema<IServicePriceConfig>(
  {
    serviceId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    basePricePaise: { type: Number, required: true, min: 0 },
    duration: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const BusinessSettingsSchema = new Schema<IBusinessSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    workshopName: { type: String, required: true, default: 'Shree Ram Motors' },
    address: {
      type: String,
      required: true,
      default:
        '24, Phaphamau, Prayagraj Pratapgarh Road, Shantipuram, Prayagraj, Uttar Pradesh - 211013',
    },
    phone: { type: String, default: '+91 9452142157' },
    secondaryPhone: { type: String, default: '+91 9838346562' },
    email: { type: String, default: 'contact@shreerammotors.in' },
    operatingHours: { type: String, default: 'Mon – Thu, Sat – Sun: 10:00 AM – 06:30 PM' },
    fridayNote: { type: String, default: 'Friday: Closed (Prior Appointment Only)' },
    gstEnabled: { type: Boolean, default: true },
    gstRatePercent: { type: Number, default: 18, min: 0, max: 28 },
    gstin: { type: String, default: '' },
    billingSerial: { type: Number },
    invoicePrefix: { type: String, default: 'INV-2026-' },
    invoiceTerms: {
      type: String,
      default: 'All work carried out per approved digital job card estimate.',
    },
    googleReviewUrl: { type: String, default: '', trim: true },
    managerMaxDiscountPercent: { type: Number, default: 10, min: 0, max: 100 },
    managerMaxDiscountPaise: { type: Number, default: 100000, min: 0 },
    servicePricing: { type: [ServicePriceConfigSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

export const BusinessSettingsModel: Model<IBusinessSettings> =
  mongoose.models.BusinessSettings ||
  mongoose.model<IBusinessSettings>('BusinessSettings', BusinessSettingsSchema);

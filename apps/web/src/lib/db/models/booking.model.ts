import type { ArrivalMode } from '@/lib/intake';
import mongoose, { Schema, Model } from 'mongoose';

export type BookingStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

export interface IBooking {
  arrivalMode?: ArrivalMode;
  pickupAddress?: string;
  pickupPersonId?: string;
  pickupPersonName?: string;
  bookingCode: string;
  customerId?: mongoose.Types.ObjectId;
  vehicleId?: mongoose.Types.ObjectId;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  fuelType: string;
  serviceCategory: string;
  preferredDate: string;
  preferredTimeSlot: string;
  notes?: string;
  idempotencyKey?: string;
  status: BookingStatus;
  confirmedBy?: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const BookingSchema = new Schema<IBooking>(
  {
    arrivalMode: { type: String, enum: ['SELF_DROP_OFF', 'HOME_PICKUP'], default: 'SELF_DROP_OFF' },
    pickupAddress: { type: String, maxlength: 500, default: '' },
    pickupPersonId: { type: String, default: '' },
    pickupPersonName: { type: String, default: '' },
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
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
      index: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    customerPhone: {
      type: String,
      required: [true, 'Customer phone is required'],
      trim: true,
      index: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Registration number is required'],
      uppercase: true,
      trim: true,
      index: true,
    },
    carModel: {
      type: String,
      required: [true, 'Car model is required'],
      trim: true,
    },
    fuelType: {
      type: String,
      default: 'PETROL',
    },
    serviceCategory: {
      type: String,
      required: [true, 'Service category is required'],
      trim: true,
    },
    preferredDate: {
      type: String,
      required: [true, 'Preferred service date is required'],
      index: true,
    },
    preferredTimeSlot: {
      type: String,
      required: [true, 'Preferred time slot is required'],
    },
    notes: {
      type: String,
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    confirmedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

BookingSchema.index({
  registrationNumber: 1,
  preferredDate: 1,
  preferredTimeSlot: 1,
  status: 1,
});
BookingSchema.index({ status: 1, preferredDate: 1, createdAt: -1 });
BookingSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
);

export const BookingModel: Model<IBooking> =
  mongoose.models.Booking || mongoose.model<IBooking>('Booking', BookingSchema);

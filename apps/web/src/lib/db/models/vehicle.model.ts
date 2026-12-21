import mongoose, { Schema, Model } from 'mongoose';

export type FuelType = 'PETROL' | 'DIESEL' | 'CNG' | 'ELECTRIC' | 'HYBRID';

export interface IVehicle {
  customerId: mongoose.Types.ObjectId;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  vin?: string;
  color?: string;
  odometerKm?: number;
  lastServiceDate?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const VehicleSchema = new Schema<IVehicle>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID reference is required'],
      index: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    make: {
      type: String,
      required: [true, 'Make is required (e.g. Maruti, Hyundai, Tata)'],
      trim: true,
    },
    model: {
      type: String,
      required: [true, 'Model is required (e.g. Swift, Creta, Nexon)'],
      trim: true,
    },
    year: {
      type: Number,
      required: [true, 'Manufacturing year is required'],
      min: 1980,
      max: new Date().getFullYear() + 1,
    },
    fuelType: {
      type: String,
      enum: ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID'],
      required: [true, 'Fuel type is required'],
      default: 'PETROL',
    },
    vin: {
      type: String,
      trim: true,
      default: null,
    },
    color: {
      type: String,
      trim: true,
      default: null,
    },
    odometerKm: {
      type: Number,
      min: 0,
      default: null,
    },
    lastServiceDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

export const VehicleModel: Model<IVehicle> =
  mongoose.models.Vehicle || mongoose.model<IVehicle>('Vehicle', VehicleSchema);

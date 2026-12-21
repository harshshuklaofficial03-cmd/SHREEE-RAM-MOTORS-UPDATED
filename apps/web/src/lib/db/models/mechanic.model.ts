import mongoose, { Schema, Model } from 'mongoose';

/**
 * Internal workshop technician roster — NO login accounts.
 * Managed internally by Manager/Supervisor and Admin.
 */
export interface IMechanic {
  fullName: string;
  specialization: string;
  phone?: string;
  assignedBay: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const MechanicSchema = new Schema<IMechanic>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    specialization: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: null },
    assignedBay: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const MechanicModel: Model<IMechanic> =
  mongoose.models.Mechanic || mongoose.model<IMechanic>('Mechanic', MechanicSchema);

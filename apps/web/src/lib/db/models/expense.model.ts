import mongoose, { Schema, Model } from 'mongoose';

export type ExpenseCategory =
  | 'parts'
  | 'supplier_payment'
  | 'salaries'
  | 'tools'
  | 'utilities'
  | 'rent'
  | 'consumables'
  | 'other';

export interface IExpense {
  expenseNumber: string;
  category: ExpenseCategory;
  categoryLabel?: string;
  title: string;
  amountPaise: number;
  date: Date;
  vendor?: string;
  paymentMethod: string;
  recordedBy?: mongoose.Types.ObjectId;
  recordedByName?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    expenseNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    category: {
      type: String,
      enum: [
        'parts',
        'supplier_payment',
        'salaries',
        'tools',
        'utilities',
        'rent',
        'consumables',
        'other',
      ],
      required: true,
      index: true,
    },
    categoryLabel: {
      type: String,
      trim: true,
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    vendor: {
      type: String,
      trim: true,
      default: null,
    },
    paymentMethod: {
      type: String,
      required: true,
      default: 'cash',
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recordedByName: {
      type: String,
      trim: true,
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

ExpenseSchema.index({ category: 1, date: -1 });
ExpenseSchema.index({ date: -1, createdAt: -1 });

export const ExpenseModel: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>('Expense', ExpenseSchema);

import mongoose, { Schema, Model } from 'mongoose';

export type StockLevel = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface IInventoryItem {
  partNumber: string;
  barcode?: string;
  quantityReserved?: number;
  name: string;
  description?: string;
  category: string;
  unitPricePaise: number;
  costPricePaise: number;
  quantityInStock: number;
  reorderLevel: number;
  stockLevel: StockLevel;
  supplier?: string;
  shelfLocation?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const InventoryItemSchema = new Schema<IInventoryItem>(
  {
    barcode: { type: String, trim: true, uppercase: true },
    quantityReserved: { type: Number, min: 0, default: 0 },
    partNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: null,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    unitPricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    costPricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    quantityInStock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    reorderLevel: {
      type: Number,
      required: true,
      min: 0,
      default: 5,
    },
    stockLevel: {
      type: String,
      enum: ['in_stock', 'low_stock', 'out_of_stock'],
      default: 'in_stock',
      index: true,
    },
    supplier: {
      type: String,
      trim: true,
      default: null,
    },
    shelfLocation: {
      type: String,
      trim: true,
      default: 'Rack A-1',
    },
  },
  {
    timestamps: true,
  },
);

InventoryItemSchema.index({ barcode: 1 }, {
  name: 'unique_registered_barcode', unique: true,
  partialFilterExpression: { barcode: { $type: 'string' } },
});

// Auto calculate stockLevel pre-save
InventoryItemSchema.pre('save', function () {
  if (this.quantityInStock <= 0) {
    this.stockLevel = 'out_of_stock';
  } else if (this.quantityInStock <= this.reorderLevel) {
    this.stockLevel = 'low_stock';
  } else {
    this.stockLevel = 'in_stock';
  }
});

export const InventoryItemModel: Model<IInventoryItem> =
  mongoose.models.InventoryItem ||
  mongoose.model<IInventoryItem>('InventoryItem', InventoryItemSchema);

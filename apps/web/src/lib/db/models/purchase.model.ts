import mongoose, { Schema, type Model } from 'mongoose';

interface PurchaseLine {
  _id: mongoose.Types.ObjectId;
  inventoryId: mongoose.Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  ratePaise: number;
  gstPercent: number;
  returnedQuantity: number;
}

interface PurchasePayment {
  reference: string;
  amountPaise: number;
  method: 'CASH' | 'UPI' | 'BANK';
  recordedAt: Date;
  actorId: string;
}

interface PurchaseReturn {
  lineId: mongoose.Types.ObjectId;
  reference: string;
  reason: string;
  quantity: number;
  creditPaise: number;
  recordedAt: Date;
  actorId: string;
}

export interface SupplierPurchase {
  supplier: string;
  supplierKey: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalPaise: number;
  receivedAt?: Date;
  receivedBy?: string;
  createdBy: string;
  createdAt?: Date;
  lines: PurchaseLine[];
  payments: PurchasePayment[];
  returns: PurchaseReturn[];
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: Buffer;
}

const line = new Schema<PurchaseLine>({
  inventoryId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  sku: { type: String, required: true },
  name: { type: String, required: true },
  quantity: { type: Number, min: 1, required: true },
  ratePaise: { type: Number, min: 0, required: true },
  gstPercent: { type: Number, min: 0, max: 100, required: true },
  returnedQuantity: { type: Number, min: 0, default: 0 },
});

const purchase = new Schema<SupplierPurchase>({
  supplier: { type: String, required: true },
  supplierKey: { type: String, required: true },
  invoiceNumber: { type: String, required: true },
  invoiceDate: { type: String, required: true },
  totalPaise: { type: Number, required: true, min: 0 },
  receivedAt: Date,
  receivedBy: String,
  createdBy: { type: String, required: true },
  lines: [line],
  payments: [{
    _id: false, reference: { type: String, required: true }, amountPaise: { type: Number, min: 1, required: true },
    method: { type: String, enum: ['CASH', 'UPI', 'BANK'], required: true }, recordedAt: Date, actorId: String,
  }],
  returns: [{
    _id: false, lineId: { type: Schema.Types.ObjectId, required: true }, reference: String, reason: String,
    quantity: { type: Number, min: 1, required: true }, creditPaise: { type: Number, min: 0 },
    recordedAt: Date, actorId: String,
  }],
  attachmentName: String,
  attachmentType: String,
  attachmentData: { type: Buffer, select: false },
}, { timestamps: true });
purchase.index({ supplierKey: 1, invoiceNumber: 1 }, { unique: true });
purchase.index({ createdAt: -1 });

export const SupplierPurchaseModel: Model<SupplierPurchase> =
  mongoose.models.SupplierPurchase || mongoose.model<SupplierPurchase>('SupplierPurchase', purchase);

import mongoose, { Schema, type Model } from 'mongoose';

export interface StockMovement {
  inventoryId: mongoose.Types.ObjectId;
  sku: string;
  name: string;
  kind: 'OPENING' | 'ADJUSTMENT' | 'ISSUE' | 'PURCHASE_RECEIPT' | 'PURCHASE_RETURN' | 'COUNTER_SALE' | 'COUNTER_RETURN';
  quantityChange: number;
  onHandAfter: number;
  reference: string;
  actorId: string;
  createdAt?: Date;
}

const movement = new Schema<StockMovement>({
  inventoryId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  sku: { type: String, required: true },
  name: { type: String, required: true },
  kind: { type: String, enum: ['OPENING', 'ADJUSTMENT', 'ISSUE', 'PURCHASE_RECEIPT', 'PURCHASE_RETURN', 'COUNTER_SALE', 'COUNTER_RETURN'], required: true },
  quantityChange: { type: Number, required: true },
  onHandAfter: { type: Number, min: 0, required: true },
  reference: String,
  actorId: String,
}, { timestamps: true });
movement.index({ inventoryId: 1, createdAt: -1 });
movement.index({ createdAt: -1 });

export const StockMovementModel: Model<StockMovement> =
  mongoose.models.StockMovement || mongoose.model<StockMovement>('StockMovement', movement);

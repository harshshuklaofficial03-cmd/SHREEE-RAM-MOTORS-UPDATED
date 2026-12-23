import mongoose from 'mongoose';
import type { SessionPayload } from '@/lib/auth/token';
import { requireStorageMode } from '@/lib/db/mongodb';
import { InventoryItemModel } from '@/lib/db/models/inventory.model';
import { SupplierPurchaseModel, type SupplierPurchase } from '@/lib/db/models/purchase.model';
import { StockMovementModel } from '@/lib/db/models/stock-movement.model';
import type { PurchaseDto, StockMovementDto, SupplierBalanceDto } from '@/lib/purchase-types';
import { escapeRegex } from '@/lib/utils';
import { validateMeaningfulName, validateMeaningfulText } from '@/lib/validation';
import { WorkshopOperationError } from './workshop-data';

async function requireMongo() {
  if (await requireStorageMode() !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Purchasing and stock history require MongoDB');
  }
}

function text(value: unknown, max: number) {
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
}

function amount(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}

const lineTotal = (quantity: number, rate: number, gst: number) =>
  quantity * rate + Math.round(quantity * rate * gst / 100);

function toPurchaseDto(doc: SupplierPurchase & { _id: mongoose.Types.ObjectId }): PurchaseDto {
  const lines = doc.lines.map(line => ({
    id: line._id.toString(), inventoryId: line.inventoryId.toString(), sku: line.sku,
    name: line.name, quantity: line.quantity, ratePaise: line.ratePaise, gstPercent: line.gstPercent,
    returnedQuantity: line.returnedQuantity,
    gstPaise: Math.round(line.quantity * line.ratePaise * line.gstPercent / 100),
  }));
  const subtotalPaise = lines.reduce((total, line) => total + line.ratePaise * line.quantity, 0);
  const paidPaise = doc.payments.reduce((total, payment) => total + payment.amountPaise, 0);
  const returnedPaise = doc.returns.reduce((total, returned) => total + returned.creditPaise, 0);
  const balance = doc.receivedAt ? doc.totalPaise - paidPaise - returnedPaise : 0;
  return {
    id: doc._id.toString(), supplier: doc.supplier, invoiceNumber: doc.invoiceNumber,
    invoiceDate: doc.invoiceDate, receivedAt: doc.receivedAt?.toISOString() || null, attachmentName: doc.attachmentName,
    lines, subtotalPaise, gstPaise: doc.totalPaise - subtotalPaise, totalPaise: doc.totalPaise, paidPaise, returnedPaise,
    outstandingPaise: Math.max(0, balance), supplierCreditPaise: Math.max(0, -balance),
    payments: doc.payments.map(payment => ({
      reference: payment.reference, amountPaise: payment.amountPaise, method: payment.method,
      recordedAt: payment.recordedAt.toISOString(),
    })),
    returns: doc.returns.map(returned => ({
      reference: returned.reference, reason: returned.reason, quantity: returned.quantity,
      sku: lines.find(line => line.id === returned.lineId.toString())?.sku || '',
      creditPaise: returned.creditPaise, recordedAt: returned.recordedAt.toISOString(),
    })),
  };
}

export async function listSupplierPurchases(query: string, page: number) {
  await requireMongo();
  const pattern = { $regex: escapeRegex(query), $options: 'i' };
  const search = query ? { $or: [{ supplier: pattern }, { invoiceNumber: pattern }] } : {};
  const limit = 20;
  const [docs, total, balances] = await Promise.all([
    SupplierPurchaseModel.find(search).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    SupplierPurchaseModel.countDocuments(search),
    SupplierPurchaseModel.aggregate<SupplierBalanceDto>([
      { $match: { receivedAt: { $type: 'date' } } },
      { $project: { supplierKey: 1, supplier: 1,
        balance: { $subtract: ['$totalPaise', { $add: [{ $sum: '$payments.amountPaise' }, { $sum: '$returns.creditPaise' }] }] },
      } },
      { $group: { _id: '$supplierKey', supplier: { $first: '$supplier' },
        outstandingPaise: { $sum: { $max: [0, '$balance'] } }, creditPaise: { $sum: { $max: [0, { $multiply: [-1, '$balance'] }] } },
      } },
      { $sort: { supplier: 1 } }, { $project: { _id: 0 } },
    ]),
  ]);
  return { items: docs.map(toPurchaseDto), page, hasMore: page * limit < total, balances };
}

export async function createSupplierPurchase(input: unknown, actor: SessionPayload, attachment?: { name: string; type: string; buffer: Buffer }) {
  await requireMongo();
  const body = input as Record<string, unknown> | null;
  const supplierRes = validateMeaningfulName(body?.supplier, {
    labelEn: 'Supplier name',
    minLen: 2,
    maxLen: 120,
  });
  const supplier = supplierRes.value;
  const invoiceNumber = text(body?.invoiceNumber, 80).toUpperCase();
  const invoiceDate = text(body?.invoiceDate, 10);
  const parsedDate = new Date(invoiceDate + 'T00:00:00Z');
  if (!supplierRes.valid || !invoiceNumber || !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ||
      !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== invoiceDate ||
      !Array.isArray(body?.lines) || !body.lines.length || body.lines.length > 100) {
    throw new WorkshopOperationError(
      400,
      'INVALID_PURCHASE',
      supplierRes.error || 'Enter the supplier, invoice number, valid date and 1–100 item lines',
    );
  }
  const lines = body.lines.map((line: Record<string, unknown> | null) => {
    const id = text(line?.inventoryId, 24).toLowerCase();
    const quantity = line?.quantity;
    const ratePaise = line?.ratePaise;
    const gstPercent = line?.gstPercent;
    if (!mongoose.isObjectIdOrHexString(id) || !amount(quantity, 1, 100000) || !amount(ratePaise, 0, 100000000) ||
        typeof gstPercent !== 'number' || !Number.isFinite(gstPercent) || gstPercent < 0 || gstPercent > 100 ||
        Math.abs(Math.round(gstPercent * 100) - gstPercent * 100) > 0.000001) {
      throw new WorkshopOperationError(400, 'INVALID_LINE', 'Select a product and enter a valid quantity, purchase rate and GST percent');
    }
    return { id, quantity, ratePaise, gstPercent };
  });
  if (new Set(lines.map(line => line.id)).size !== lines.length) {
    throw new WorkshopOperationError(400, 'DUPLICATE_ITEM', 'Enter each inventory product once per supplier invoice');
  }
  const products = await InventoryItemModel.find({ _id: { $in: lines.map(line => line.id) } }).select('partNumber name').lean();
  if (products.length !== lines.length) throw new WorkshopOperationError(400, 'UNKNOWN_PRODUCT', 'One or more products were not found');
  const map = new Map(products.map(product => [product._id.toString(), product]));
  await SupplierPurchaseModel.init();
  try {
    const doc = await SupplierPurchaseModel.create({
      createdBy: actor.userId,
      supplier, supplierKey: supplier.toLowerCase(), invoiceNumber, invoiceDate,
      totalPaise: lines.reduce((total, line) => total + lineTotal(line.quantity, line.ratePaise, line.gstPercent), 0),
      lines: lines.map(({ id, ...line }) => ({
        ...line, inventoryId: id, sku: map.get(id)!.partNumber, name: map.get(id)!.name,
      })),
      attachmentName: attachment?.name, attachmentType: attachment?.type, attachmentData: attachment?.buffer,
    });
    return toPurchaseDto(doc);
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      throw new WorkshopOperationError(409, 'DUPLICATE_PURCHASE', 'This supplier invoice number is already recorded');
    }
    throw error;
  }
}

export async function updateSupplierPurchase(id: string, input: Record<string, unknown>, actor: SessionPayload) {
  await requireMongo();
  if (!mongoose.isObjectIdOrHexString(id)) throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid purchase ID');
  return mongoose.connection.transaction(async session => {
    const purchase = await SupplierPurchaseModel.findById(id).session(session);
    if (!purchase) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Supplier invoice not found');
    const now = new Date();
    if (input.action === 'receive') {
      if (purchase.receivedAt) throw new WorkshopOperationError(409, 'ALREADY_RECEIVED', 'Goods receipt is already confirmed');
      for (const line of purchase.lines) {
        const product = await InventoryItemModel.findById(line.inventoryId).session(session);
        if (!product) throw new WorkshopOperationError(409, 'UNKNOWN_PRODUCT', 'A purchase product no longer exists');
        product.quantityInStock += line.quantity;
        product.costPricePaise = line.ratePaise;
        await product.save({ session });
        await StockMovementModel.create([{
          inventoryId: product._id, sku: product.partNumber, name: product.name, kind: 'PURCHASE_RECEIPT',
          quantityChange: line.quantity, onHandAfter: product.quantityInStock,
          reference: purchase.supplier + ' / ' + purchase.invoiceNumber, actorId: actor.userId,
        }], { session });
      }
      purchase.receivedAt = now;
      purchase.receivedBy = actor.userId;
    } else if (input.action === 'payment') {
      if (!purchase.receivedAt) throw new WorkshopOperationError(409, 'RECEIPT_REQUIRED', 'Confirm goods receipt before recording payment');
      const reference = text(input.reference, 100).toUpperCase();
      const method = input.method;
      const payment = input.amountPaise;
      if (!reference || (method !== 'CASH' && method !== 'UPI' && method !== 'BANK') || !amount(payment, 1, Number.MAX_SAFE_INTEGER)) {
        throw new WorkshopOperationError(400, 'INVALID_PAYMENT', 'Enter the payment amount, method and reference');
      }
      if (purchase.payments.some(entry => entry.reference === reference)) {
        throw new WorkshopOperationError(409, 'DUPLICATE_PAYMENT', 'This payment reference has already been recorded');
      }
      if (payment > toPurchaseDto(purchase).outstandingPaise) {
        throw new WorkshopOperationError(409, 'OVERPAYMENT', 'Payment exceeds the supplier invoice balance');
      }
      purchase.payments.push({ reference, amountPaise: payment, method, recordedAt: now, actorId: actor.userId });
    } else if (input.action === 'return') {
      if (!purchase.receivedAt) throw new WorkshopOperationError(409, 'RECEIPT_REQUIRED', 'Goods must be received before they can be returned');
      const line = purchase.lines.find(item => item._id.toString() === input.lineId);
      const quantity = input.quantity;
      const reference = text(input.reference, 100).toUpperCase();
      const reasonRes = validateMeaningfulText(input.reason, {
        labelEn: 'Return reason',
        minLen: 2,
        maxLen: 300,
        minLetters: 1,
      });
      const reason = reasonRes.value;
      if (!line || !reference || !reasonRes.valid || !amount(quantity, 1, 100000)) {
        throw new WorkshopOperationError(
          400,
          'INVALID_RETURN',
          reasonRes.error || 'Choose an item and enter quantity, return reference and reason',
        );
      }
      if (purchase.returns.some(entry => entry.reference === reference && entry.lineId.equals(line._id))) {
        throw new WorkshopOperationError(409, 'DUPLICATE_RETURN', 'This return has already been recorded for the item');
      }
      const remaining = line.quantity - line.returnedQuantity;
      if (quantity > remaining) throw new WorkshopOperationError(409, 'RETURN_EXCEEDS_RECEIPT', 'Return exceeds the remaining received quantity');
      const product = await InventoryItemModel.findById(line.inventoryId).session(session);
      if (!product || product.quantityInStock - (product.quantityReserved || 0) < quantity) {
        throw new WorkshopOperationError(409, 'INSUFFICIENT_AVAILABLE_STOCK', 'Unreserved stock is insufficient for this return');
      }
      product.quantityInStock -= quantity;
      await product.save({ session });
      line.returnedQuantity += quantity;
      const creditPaise = lineTotal(remaining, line.ratePaise, line.gstPercent) -
        lineTotal(remaining - quantity, line.ratePaise, line.gstPercent);
      purchase.returns.push({ lineId: line._id, reference, reason, quantity, creditPaise, recordedAt: now, actorId: actor.userId });
      await StockMovementModel.create([{
        inventoryId: product._id, sku: product.partNumber, name: product.name, kind: 'PURCHASE_RETURN',
        quantityChange: -quantity, onHandAfter: product.quantityInStock,
        reference: purchase.invoiceNumber + ' / ' + reference, actorId: actor.userId,
      }], { session });
    } else {
      throw new WorkshopOperationError(400, 'INVALID_ACTION', 'Unsupported purchase action');
    }
    await purchase.save({ session });
    return toPurchaseDto(purchase);
  });
}

export async function getSupplierAttachment(id: string) {
  await requireMongo();
  if (!mongoose.isObjectIdOrHexString(id)) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Attachment not found');
  const purchase = await SupplierPurchaseModel.findById(id).select('+attachmentData attachmentName attachmentType');
  if (!purchase?.attachmentData || !purchase.attachmentName || !purchase.attachmentType) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Attachment not found');
  }
  return { name: purchase.attachmentName, type: purchase.attachmentType, data: purchase.attachmentData };
}

export async function listStockMovements(sku: string, page: number): Promise<{ items: StockMovementDto[]; hasMore: boolean }> {
  await requireMongo();
  const limit = 30;
  const rows = await StockMovementModel.find(sku ? { sku: sku.toUpperCase() } : {})
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1).lean();
  return { hasMore: rows.length > limit, items: rows.slice(0, limit).map(row => ({
    id: row._id.toString(), sku: row.sku, name: row.name, kind: row.kind,
    quantityChange: row.quantityChange, onHandAfter: row.onHandAfter, reference: row.reference,
    createdAt: row.createdAt?.toISOString() || '',
  })) };
}

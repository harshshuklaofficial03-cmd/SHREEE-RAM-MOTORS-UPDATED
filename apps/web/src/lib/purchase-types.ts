// Leave room for multipart form metadata under Vercel's 4.5 MB request limit.
export const MAX_PURCHASE_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export interface PurchaseLineDto {
  id: string;
  inventoryId: string;
  sku: string;
  name: string;
  quantity: number;
  ratePaise: number;
  gstPercent: number;
  gstPaise: number;
  returnedQuantity: number;
}

export interface PurchaseDto {
  id: string;
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string;
  receivedAt: string | null;
  attachmentName?: string;
  lines: PurchaseLineDto[];
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  paidPaise: number;
  returnedPaise: number;
  outstandingPaise: number;
  supplierCreditPaise: number;
  payments: { reference: string; amountPaise: number; method: string; recordedAt: string }[];
  returns: { reference: string; reason: string; sku: string; quantity: number; creditPaise: number; recordedAt: string }[];
}

export interface SupplierBalanceDto {
  supplier: string;
  outstandingPaise: number;
  creditPaise: number;
}

export interface StockMovementDto {
  id: string;
  sku: string;
  name: string;
  kind: string;
  quantityChange: number;
  onHandAfter: number;
  reference: string;
  createdAt: string;
}

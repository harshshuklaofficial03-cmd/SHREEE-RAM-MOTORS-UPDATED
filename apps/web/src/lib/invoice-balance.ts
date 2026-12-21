import type { InvoiceDocumentLine, WorkshopInvoiceDto } from '@/lib/domain-types';

export function netInvoiceAmount(invoice: Pick<WorkshopInvoiceDto, 'totalAmountPaise' | 'creditAmountPaise'>) {
  return Math.max(0, invoice.totalAmountPaise - (invoice.creditAmountPaise || 0));
}

export function invoiceBalance(invoice: Pick<WorkshopInvoiceDto, 'totalAmountPaise' | 'creditAmountPaise' | 'paidAmountPaise'>) {
  return Math.max(0, netInvoiceAmount(invoice) - (invoice.paidAmountPaise || 0));
}

export function roundProportion(total: number, part: number, whole: number) {
  if (whole === 0) return 0;
  const divisor = BigInt(whole);
  const product = BigInt(total) * BigInt(part);
  return Number((product + divisor / BigInt(2)) / divisor);
}

export function counterReturnAmounts(line: InvoiceDocumentLine, quantity: number) {
  const before = line.returnedQuantity || 0;
  const after = before + quantity;
  const discount = line.discountPaise || 0;
  const gst = line.gstPaise || 0;
  const discountPaise = roundProportion(discount, after, line.quantity) - roundProportion(discount, before, line.quantity);
  const gstPaise = roundProportion(gst, after, line.quantity) - roundProportion(gst, before, line.quantity);
  return { creditPaise: quantity * line.unitPricePaise - discountPaise + gstPaise, gstPaise };
}

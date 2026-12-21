import { connectToDatabase } from '@/lib/db/mongodb';
import {
  DailyClosingModel,
  ExpenseModel,
  InventoryItemModel,
  InvoiceModel,
  PaymentModel,
  SalaryAdvanceModel,
  SupplierPurchaseModel,
} from '@/lib/db/models';
import type { SessionPayload } from '@/lib/auth/session';
import { getIstDateAndMinutes } from '@/lib/services/attendance';
import { recordAuditLog } from '@/lib/services/workshop-store';

function istDayRange(dateStr: string) {
  const start = new Date(`${dateStr}T00:00:00.000+05:30`);
  const end = new Date(`${dateStr}T23:59:59.999+05:30`);
  return { start, end };
}

function istMonthRange(monthStr: string) {
  const [y = 2026, m = 1] = monthStr.split('-').map(Number);
  const lastDay = String(new Date(y, m, 0).getDate()).padStart(2, '0');
  const start = new Date(`${monthStr}-01T00:00:00.000+05:30`);
  const end = new Date(`${monthStr}-${lastDay}T23:59:59.999+05:30`);
  return { start, end };
}

export async function getFinanceOverview(dateParam?: string, monthParam?: string) {
  await connectToDatabase();
  const { istDate } = getIstDateAndMinutes();
  const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : istDate;
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : date.slice(0, 7);

  const dayRange = istDayRange(date);
  const monthRange = istMonthRange(month);

  const [
    dayPayments,
    dayExpenses,
    dayAdvances,
    allPurchases,
    prevClosing,
    todayClosing,
    udhaarInvoices,
    monthInvoices,
    monthPayments,
    monthExpenses,
    inventoryItems,
  ] = await Promise.all([
    PaymentModel.find({
      status: { $in: ['paid', 'partial'] },
      paidAt: { $gte: dayRange.start, $lte: dayRange.end },
    }).lean(),
    ExpenseModel.find({
      date: { $gte: dayRange.start, $lte: dayRange.end },
      category: { $ne: 'supplier_payment' },
    }).lean(),
    SalaryAdvanceModel.find({ date, type: 'ISSUE' }).lean(),
    SupplierPurchaseModel.find({}).lean(),
    DailyClosingModel.findOne({ date: { $lt: date } }).sort({ date: -1 }).lean(),
    DailyClosingModel.findOne({ date }).lean(),
    InvoiceModel.find({
      status: { $ne: 'cancelled' },
      $expr: { $gt: ['$totalAmountPaise', '$paidAmountPaise'] },
    })
      .sort({ totalAmountPaise: -1 })
      .limit(100)
      .lean(),
    InvoiceModel.find({
      status: { $ne: 'cancelled' },
      createdAt: { $gte: monthRange.start, $lte: monthRange.end },
    })
      .sort({ createdAt: -1 })
      .lean(),
    PaymentModel.find({
      status: { $in: ['paid', 'partial'] },
      paidAt: { $gte: monthRange.start, $lte: monthRange.end },
    }).lean(),
    ExpenseModel.find({
      date: { $gte: monthRange.start, $lte: monthRange.end },
      category: { $ne: 'supplier_payment' },
    }).lean(),
    InventoryItemModel.find({}).lean(),
  ]);

  let cashInPaise = 0;
  let bankUpiInPaise = 0;
  const cashbookEntries: Array<{
    date: string;
    type: 'IN' | 'OUT';
    source: string;
    method: string;
    amountPaise: number;
    reference: string;
  }> = [];

  for (const p of dayPayments) {
    const isCash = p.paymentMethod === 'cash';
    if (isCash) cashInPaise += p.amountPaise;
    else bankUpiInPaise += p.amountPaise;
    cashbookEntries.push({
      date,
      type: 'IN',
      source: `Invoice ${p.invoiceNumber || ''} (${p.customerName || 'Customer'})`,
      method: p.paymentMethod,
      amountPaise: p.amountPaise,
      reference: p.transactionRef || p.paymentId || '',
    });
  }

  let cashOutPaise = 0;
  let bankUpiOutPaise = 0;

  for (const e of dayExpenses) {
    const isCash = e.paymentMethod === 'cash';
    if (isCash) cashOutPaise += e.amountPaise;
    else bankUpiOutPaise += e.amountPaise;
    cashbookEntries.push({
      date,
      type: 'OUT',
      source: `${e.category}: ${e.title}`,
      method: e.paymentMethod,
      amountPaise: e.amountPaise,
      reference: e.expenseNumber,
    });
  }

  for (const a of dayAdvances) {
    const isCash = a.method === 'cash';
    if (isCash) cashOutPaise += a.amountPaise;
    else bankUpiOutPaise += a.amountPaise;
    cashbookEntries.push({
      date,
      type: 'OUT',
      source: `Salary Advance: ${a.employeeName}`,
      method: a.method,
      amountPaise: a.amountPaise,
      reference: a.reference || 'ADVANCE',
    });
  }

  const supplierDues: Array<{
    purchaseNumber: string;
    supplierName: string;
    supplierInvoiceNumber: string;
    totalPaise: number;
    paidPaise: number;
    balancePaise: number;
  }> = [];
  const gstPurchaseRegister: Array<{
    purchaseNumber: string;
    supplierInvoiceNumber: string;
    supplierName: string;
    supplierGstin: string;
    date: string;
    taxablePaise: number;
    gstPaise: number;
    totalPaise: number;
  }> = [];
  let monthPurchasesPaise = 0;

  for (const pur of allPurchases) {
    const totalPaid = (pur.payments || []).reduce((s, p) => s + (p.amountPaise || 0), 0);
    const totalCredit = (pur.returns || []).reduce((s, r) => s + (r.creditPaise || 0), 0);
    const bal = Math.max(0, (pur.totalPaise || 0) - totalPaid - totalCredit);
    if (bal > 0) {
      supplierDues.push({
        purchaseNumber: pur._id.toString().slice(-6).toUpperCase(),
        supplierName: pur.supplier,
        supplierInvoiceNumber: pur.invoiceNumber || '',
        totalPaise: pur.totalPaise || 0,
        paidPaise: totalPaid,
        balancePaise: bal,
      });
    }

    if (pur.invoiceDate && pur.invoiceDate >= `${month}-01` && pur.invoiceDate <= `${month}-31`) {
      const taxable = (pur.lines || []).reduce(
        (s, l) => s + Math.round((l.quantity || 0) * (l.ratePaise || 0)),
        0,
      );
      const gst = Math.max(0, (pur.totalPaise || 0) - taxable);
      monthPurchasesPaise += Math.max(0, (pur.totalPaise || 0) - totalCredit);
      gstPurchaseRegister.push({
        purchaseNumber: pur._id.toString().slice(-6).toUpperCase(),
        supplierInvoiceNumber: pur.invoiceNumber || '',
        supplierName: pur.supplier,
        supplierGstin: '',
        date: pur.invoiceDate,
        taxablePaise: taxable,
        gstPaise: gst,
        totalPaise: pur.totalPaise || 0,
      });
    }

    for (const pay of pur.payments || []) {
      const paidAt = pay.recordedAt ? new Date(pay.recordedAt) : null;
      if (paidAt && paidAt >= dayRange.start && paidAt <= dayRange.end) {
        const isCash = pay.method === 'CASH';
        if (isCash) cashOutPaise += pay.amountPaise;
        else bankUpiOutPaise += pay.amountPaise;
        cashbookEntries.push({
          date,
          type: 'OUT',
          source: `Supplier Payment: ${pur.supplier} (${pur.invoiceNumber})`,
          method: pay.method.toLowerCase(),
          amountPaise: pay.amountPaise,
          reference: pay.reference || pur.invoiceNumber,
        });
      }
    }
  }

  const openingCashPaise = todayClosing
    ? todayClosing.openingCashPaise
    : prevClosing?.actualCountedCashPaise ?? 0;
  const expectedClosingCashPaise = openingCashPaise + cashInPaise - cashOutPaise;

  const gstSalesRegister = monthInvoices.map((inv) => ({
    invoiceNumber: inv.invoiceNumber,
    date: inv.issueDate || (inv.createdAt || new Date()).toISOString().slice(0, 10),
    customerName: inv.customerName || 'Customer',
    taxablePaise: Math.max(0, (inv.subtotalPaise || 0) - (inv.discountAmountPaise || 0)),
    gstPaise: inv.taxAmountPaise || 0,
    totalPaise: inv.totalAmountPaise || 0,
  }));

  const monthInvoicedRevenuePaise = monthInvoices.reduce(
    (s, i) => s + Math.max(0, (i.totalAmountPaise || 0) - (i.taxAmountPaise || 0)),
    0,
  );
  const monthCollectedPaise = monthPayments.reduce((s, p) => s + (p.amountPaise || 0), 0);
  const monthOperatingExpensesPaise = monthExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const monthSalariesPaise = monthExpenses
    .filter((e) => e.category === 'salaries')
    .reduce((s, e) => s + (e.amountPaise || 0), 0);

  const costById = new Map<string, number>();
  const costBySku = new Map<string, number>();
  let inventoryValuePaise = 0;
  for (const invItem of inventoryItems) {
    const cost = invItem.costPricePaise || 0;
    costById.set(invItem._id.toString(), cost);
    if (invItem.partNumber) costBySku.set(invItem.partNumber.toUpperCase(), cost);
    inventoryValuePaise += (invItem.quantityInStock || 0) * cost;
  }

  let cogsPaise = 0;
  for (const inv of monthInvoices) {
    for (const item of inv.items || []) {
      if (item.isLabor || item.customerSupplied) continue;
      const netQty = Math.max(0, (item.quantity || 0) - (item.returnedQuantity || 0));
      const unitCost =
        (item.inventoryId ? costById.get(item.inventoryId.toString()) : undefined) ??
        (item.sku ? costBySku.get(item.sku.toUpperCase()) : undefined) ??
        0;
      cogsPaise += netQty * unitCost;
    }
  }

  const grossProfitPaise = monthInvoicedRevenuePaise - cogsPaise;

  const pnl = {
    month,
    invoicedRevenueExGstPaise: monthInvoicedRevenuePaise,
    cogsPaise,
    grossProfitPaise,
    inventoryValuePaise,
    collectedPaymentsPaise: monthCollectedPaise,
    operatingExpensesPaise: monthOperatingExpensesPaise,
    salariesPaidPaise: monthSalariesPaise,
    purchasesTotalPaise: monthPurchasesPaise,
    netProfitPaise: grossProfitPaise - monthOperatingExpensesPaise,
  };

  return {
    date,
    month,
    cashbook: {
      openingCashPaise,
      cashInPaise,
      cashOutPaise,
      expectedClosingCashPaise,
      bankUpiInPaise,
      bankUpiOutPaise,
      closed: todayClosing
        ? {
            actualCountedCashPaise: todayClosing.actualCountedCashPaise,
            variancePaise: todayClosing.variancePaise,
            notes: todayClosing.notes,
            closedAt: todayClosing.closedAt.toISOString(),
          }
        : null,
      entries: cashbookEntries,
    },
    udhaar: udhaarInvoices.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      customerName: i.customerName || 'Customer',
      customerPhone: i.customerPhone || '',
      totalPaise: i.totalAmountPaise || 0,
      paidPaise: i.paidAmountPaise || 0,
      balancePaise: Math.max(0, (i.totalAmountPaise || 0) - (i.paidAmountPaise || 0)),
    })),
    supplierDues,
    pnl,
    gstSalesRegister,
    gstPurchaseRegister,
  };
}

export async function closeDailyCashbook(
  input: {
    date: string;
    openingCashPaise?: number;
    actualCountedCashPaise: number;
    notes?: string;
  },
  session: SessionPayload,
) {
  await connectToDatabase();
  const overview = await getFinanceOverview(input.date);
  const openingCashPaise =
    typeof input.openingCashPaise === 'number'
      ? Math.round(input.openingCashPaise)
      : overview.cashbook.openingCashPaise;
  const expectedClosingCashPaise =
    openingCashPaise + overview.cashbook.cashInPaise - overview.cashbook.cashOutPaise;
  const actualCountedCashPaise = Math.round(input.actualCountedCashPaise);
  const variancePaise = actualCountedCashPaise - expectedClosingCashPaise;

  const closing = await DailyClosingModel.findOneAndUpdate(
    { date: input.date },
    {
      $set: {
        openingCashPaise,
        cashInPaise: overview.cashbook.cashInPaise,
        cashOutPaise: overview.cashbook.cashOutPaise,
        expectedClosingCashPaise,
        actualCountedCashPaise,
        variancePaise,
        bankUpiInPaise: overview.cashbook.bankUpiInPaise,
        bankUpiOutPaise: overview.cashbook.bankUpiOutPaise,
        notes: (input.notes || '').trim(),
        closedByUserId: session.userId,
        closedAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );

  await recordAuditLog({
    actor: session,
    action: 'DAILY_CASHBOOK_CLOSED',
    resourceType: 'DailyClosing',
    resourceId: closing._id.toString(),
    summary: `Closed cashbook for ${input.date}: counted ₹${(actualCountedCashPaise / 100).toFixed(2)}, variance ₹${(variancePaise / 100).toFixed(2)}`,
  });

  return closing.toObject();
}

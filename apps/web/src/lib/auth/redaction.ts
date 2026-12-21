import { netInvoiceAmount } from '@/lib/invoice-balance';
import type { UserRole } from './permissions';
import type {
  WorkshopInventoryRecord,
  WorkshopCustomerRecord,
  WorkshopInvoiceDto,
  WorkshopExpenseDto,
} from '@/lib/domain-types';

export interface InventoryItemDto {
  barcode?: string;
  quantityReserved?: number;
  id: string;
  partNumber: string;
  name: string;
  category: WorkshopInventoryRecord['category'];
  quantityInStock: number;
  reorderLevel: number;
  unitPricePaise: number;
  supplier: string;
  shelfLocation: string;
  stockLevel: WorkshopInventoryRecord['stockLevel'];
  // Confidential Admin-only fields — omitted from server response for Manager
  costPricePaise?: number;
  unitMarginPaise?: number;
  marginPercent?: number;
}

export interface CustomerDto {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehiclesCount: number;
  lastVisit: string;
  status: WorkshopCustomerRecord['status'];
  // Confidential Admin-only field — omitted for Manager
  totalSpentPaise?: number;
}

/**
 * Strip confidential cost price and profit margin from inventory items for Manager (SUPERVISOR).
 */
export function redactInventoryForRole(
  item: WorkshopInventoryRecord,
  role: UserRole,
): InventoryItemDto {
  const base: InventoryItemDto = {
    id: item.id,
    partNumber: item.partNumber,
    barcode: item.barcode,
    quantityReserved: item.quantityReserved || 0,
    name: item.name,
    category: item.category,
    quantityInStock: item.quantityInStock,
    reorderLevel: item.reorderLevel,
    unitPricePaise: item.unitPricePaise,
    supplier: item.supplier,
    shelfLocation: item.shelfLocation,
    stockLevel: item.stockLevel,
  };

  if (role === 'OWNER') {
    const unitMarginPaise = item.unitPricePaise - item.costPricePaise;
    const marginPercent =
      item.unitPricePaise > 0
        ? Math.round((unitMarginPaise / item.unitPricePaise) * 100)
        : 0;
    base.costPricePaise = item.costPricePaise;
    base.unitMarginPaise = unitMarginPaise;
    base.marginPercent = marginPercent;
  }

  return base;
}

/**
 * Strip lifetime spend revenue metric from customer directory for Manager (SUPERVISOR).
 */
export function redactCustomerForRole(
  customer: WorkshopCustomerRecord,
  role: UserRole,
): CustomerDto {
  const base: CustomerDto = {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    vehiclesCount: customer.vehiclesCount,
    lastVisit: customer.lastVisit,
    status: customer.status,
  };

  if (role === 'OWNER') {
    base.totalSpentPaise = customer.totalSpentPaise;
  }

  return base;
}

export interface DiscountCheckResult {
  allowed: boolean;
  requiresApproval: boolean;
  percentOfSubtotal: number;
  reason?: string;
}

/**
 * Enforce owner-configured Manager discount limits on the server.
 */
export function evaluateDiscountPolicy(params: {
  role: UserRole;
  subtotalPaise: number;
  discountPaise: number;
  managerMaxDiscountPercent: number;
  managerMaxDiscountPaise: number;
}): DiscountCheckResult {
  const {
    role,
    subtotalPaise,
    discountPaise,
    managerMaxDiscountPercent,
    managerMaxDiscountPaise,
  } = params;

  if (discountPaise <= 0) {
    return { allowed: true, requiresApproval: false, percentOfSubtotal: 0 };
  }

  const percentOfSubtotal =
    subtotalPaise > 0 ? Math.round((discountPaise / subtotalPaise) * 1000) / 10 : 100;

  if (role === 'OWNER') {
    return { allowed: true, requiresApproval: false, percentOfSubtotal };
  }

  const exceedsPercent = percentOfSubtotal > managerMaxDiscountPercent;
  const exceedsFlat = discountPaise > managerMaxDiscountPaise;

  if (exceedsPercent || exceedsFlat) {
    return {
      allowed: false,
      requiresApproval: true,
      percentOfSubtotal,
      reason: `Discount exceeds Manager cap (${managerMaxDiscountPercent}% or ₹${Math.round(
        managerMaxDiscountPaise / 100,
      ).toLocaleString('en-IN')}). Sent for Admin approval.`,
    };
  }

  return { allowed: true, requiresApproval: false, percentOfSubtotal };
}

export interface AdminFinancialReportDto {
  scope: 'full';
  totalInvoicedPaise: number;
  paidRevenuePaise: number;
  totalExpensesPaise: number;
  supplierPaymentsPaise: number;
  salariesPaise: number;
  netOperatingProfitPaise: number;
  inventoryCostValuePaise: number;
  inventoryRetailValuePaise: number;
  expenseByCategory: Array<{ category: string; amountPaise: number; pct: number }>;
  invoiceStatusSummary: Array<{
    status: WorkshopInvoiceDto['status'];
    count: number;
    totalPaise: number;
  }>;
}

export interface ManagerDailyOpsReportDto {
  scope: 'daily_ops';
  date: string;
  todaysBookingsCount: number;
  pendingBookingsCount: number;
  activeJobCardsCount: number;
  qualityCheckCount: number;
  readyForDeliveryCount: number;
  completedJobsCount: number;
  lowStockPartsCount: number;
  outOfStockPartsCount: number;
  jobCardsByStatus: Array<{ status: string; count: number }>;
  paymentsCollectedTodayCount: number;
}

export function buildFinancialReportForAdmin(params: {
  invoices: WorkshopInvoiceDto[];
  expenses: WorkshopExpenseDto[];
  inventory: WorkshopInventoryRecord[];
}): AdminFinancialReportDto {
  const { invoices, expenses, inventory } = params;
  const issuedInvoices = invoices.filter(invoice => invoice.status !== 'DRAFT');
  const totalInvoicedPaise = issuedInvoices.reduce((sum, invoice) => sum + netInvoiceAmount(invoice), 0);
  const paidRevenuePaise = issuedInvoices.reduce((sum, invoice) =>
    sum + (invoice.status === 'PAID' ? netInvoiceAmount(invoice) : invoice.paidAmountPaise || 0), 0);
  const totalExpensesPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);

  const supplierPaymentsPaise = expenses
    .filter((e) => e.category === 'Supplier Payments' || e.category === 'Vendor Invoices')
    .reduce((sum, e) => sum + e.amountPaise, 0);
  const salariesPaise = expenses
    .filter((e) => e.category === 'Staff Salaries' || e.category === 'Staff Welfare')
    .reduce((sum, e) => sum + e.amountPaise, 0);

  const inventoryCostValuePaise = inventory.reduce(
    (sum, i) => sum + i.costPricePaise * i.quantityInStock,
    0,
  );
  const inventoryRetailValuePaise = inventory.reduce(
    (sum, i) => sum + i.unitPricePaise * i.quantityInStock,
    0,
  );

  const grouped = new Map<string, number>();
  for (const exp of expenses) {
    grouped.set(exp.category, (grouped.get(exp.category) || 0) + exp.amountPaise);
  }
  const expenseByCategory = Array.from(grouped.entries()).map(([category, amountPaise]) => ({
    category,
    amountPaise,
    pct: totalExpensesPaise > 0 ? Math.round((amountPaise / totalExpensesPaise) * 100) : 0,
  }));

  const invoiceStatusSummary = (['PAID', 'SENT', 'DRAFT', 'OVERDUE'] as const).map((status) => {
    const matching = invoices.filter((i) => i.status === status);
    return {
      status,
      count: matching.length,
      totalPaise: matching.reduce((s, c) => s + netInvoiceAmount(c), 0),
    };
  });

  return {
    scope: 'full',
    totalInvoicedPaise,
    paidRevenuePaise,
    totalExpensesPaise,
    supplierPaymentsPaise,
    salariesPaise,
    netOperatingProfitPaise: paidRevenuePaise - totalExpensesPaise,
    inventoryCostValuePaise,
    inventoryRetailValuePaise,
    expenseByCategory,
    invoiceStatusSummary,
  };
}

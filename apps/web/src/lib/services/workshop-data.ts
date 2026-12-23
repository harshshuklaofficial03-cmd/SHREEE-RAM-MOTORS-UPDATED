import type { ArrivalMode } from '@/lib/intake';
import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  hasPermission,
  PERMISSIONS,
  getRoleDisplayLabel,
  type UserRole,
} from '@/lib/auth/permissions';
import type { SessionPayload } from '@/lib/auth/token';
import {
  buildFinancialReportForAdmin,
  evaluateDiscountPolicy,
  redactCustomerForRole,
  redactInventoryForRole,
  type AdminFinancialReportDto,
  type CustomerDto,
  type InventoryItemDto,
  type ManagerDailyOpsReportDto,
} from '@/lib/auth/redaction';
import {
  type AdminProfitabilityReportDto,
  type CustomerProfileDto,
  type CustomerVehicleHistoryDto,
  type CustomerVisitRecordDto,
  type DateProfitSummaryDto,
  type InvoiceProfitLineDto,
  type InvoiceProfitRowDto,
  type RepairEstimate,
  type WorkshopBookingDto,
  type WorkshopCustomerRecord,
  type WorkshopExpenseDto,
  type WorkshopInventoryRecord,
  type WorkshopInvoiceDto,
  type WorkshopJobCardDto,
  type WorkshopPaymentDto,
  type WorkshopVehicleDto,
} from '@/lib/domain-types';
import { connectToDatabase, DB_QUERY_TIMEOUT_MS, requireStorageMode } from '@/lib/db/mongodb';
import { BookingModel, type BookingStatus } from '@/lib/db/models/booking.model';
import { BusinessSettingsModel, type IBusinessSettings } from '@/lib/db/models/settings.model';
import { getSessionSecret } from '@/lib/auth/edge-token';
import { CustomerModel } from '@/lib/db/models/customer.model';
import { EstimateModel, type IEstimate } from '@/lib/db/models/estimate.model';
import { ExpenseModel, type ExpenseCategory } from '@/lib/db/models/expense.model';
import { StockMovementModel } from '@/lib/db/models/stock-movement.model';
import { SupplierPurchaseModel } from '@/lib/db/models/purchase.model';
import { InventoryItemModel, type StockLevel } from '@/lib/db/models/inventory.model';
import { InvoiceModel, type IInvoice, type InvoiceStatus } from '@/lib/db/models/invoice.model';
import { JobCardModel, type IJobCardReservation, type JobCardStatus } from '@/lib/db/models/job-card.model';
import { CustomerFeedbackModel } from '@/lib/db/models/feedback.model';
import { PaymentModel, type PaymentMethod } from '@/lib/db/models/payment.model';
import { VehicleModel, type FuelType } from '@/lib/db/models/vehicle.model';
import {
  getBusinessSettings,
  getDemoStore,
  listAuditLogs,
  listMechanics,
  recordAuditLog,
} from '@/lib/services/workshop-store';
import { counterReturnAmounts, invoiceBalance, netInvoiceAmount, roundProportion } from '@/lib/invoice-balance';
import { escapeRegex } from '@/lib/utils';
import {
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
  validateMeaningfulText,
  validateVehicleRegistration,
} from '@/lib/validation';

export class WorkshopOperationError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'WorkshopOperationError';
    this.status = status;
    this.code = code;
  }
}

export function normalizePhone10(raw: string): string {
  const res = validateIndianMobile(raw, { required: true });
  return res.valid ? res.value : '';
}

export function formatDisplayPhone(raw: string): string {
  const clean = normalizePhone10(raw);
  if (clean) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  const trimmed = String(raw || '').trim();
  return trimmed || 'On File';
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export function normalizePagination(pagination?: PaginationParams): {
  page: number;
  limit: number;
  skip: number;
} {
  const rawPage = Number(pagination?.page);
  const rawLimit = Number(pagination?.limit);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 100) : 50;
  return { page, limit, skip: (page - 1) * limit };
}

function paginateArray<T>(all: T[], page: number, limit: number): PaginatedResult<T> {
  const total = all.length;
  const skip = (page - 1) * limit;
  const items = all.slice(skip, skip + limit);
  return {
    items,
    total,
    page,
    limit,
    hasMore: skip + items.length < total,
  };
}

function computeStockLevelUpper(
  qty: number,
  reorder: number,
): WorkshopInventoryRecord['stockLevel'] {
  if (qty <= 0) return 'OUT_OF_STOCK';
  if (qty <= reorder) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function computeStockLevelLower(qty: number, reorder: number): StockLevel {
  if (qty <= 0) return 'out_of_stock';
  if (qty <= reorder) return 'low_stock';
  return 'in_stock';
}

const BOOKING_DB_TO_UI: Record<BookingStatus, WorkshopBookingDto['status']> = {
  pending: 'PENDING',
  confirmed: 'CONFIRMED',
  in_progress: 'IN_PROGRESS',
  completed: 'COMPLETED',
  cancelled: 'CANCELLED',
};

const BOOKING_UI_TO_DB: Record<WorkshopBookingDto['status'], BookingStatus> = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const JOB_STATUS_DB_TO_UI: Record<JobCardStatus, WorkshopJobCardDto['status']> = {
  created: 'DRAFT',
  diagnosis: 'INSPECTION',
  waiting_for_parts: 'WAITING_PARTS',
  in_progress: 'IN_PROGRESS',
  quality_check: 'QUALITY_CHECK',
  completed: 'READY_FOR_DELIVERY',
  delivered: 'COMPLETED',
};

const JOB_STATUS_UI_TO_DB: Record<WorkshopJobCardDto['status'], JobCardStatus> = {
  DRAFT: 'created',
  INSPECTION: 'diagnosis',
  WAITING_PARTS: 'waiting_for_parts',
  IN_PROGRESS: 'in_progress',
  QUALITY_CHECK: 'quality_check',
  READY_FOR_DELIVERY: 'completed',
  COMPLETED: 'delivered',
};

const INVOICE_DB_TO_UI: Record<InvoiceStatus, WorkshopInvoiceDto['status']> = {
  draft: 'DRAFT',
  issued: 'SENT',
  paid: 'PAID',
  overdue: 'OVERDUE',
  cancelled: 'OVERDUE',
};

const INVOICE_UI_TO_DB: Record<WorkshopInvoiceDto['status'], InvoiceStatus> = {
  DRAFT: 'draft',
  SENT: 'issued',
  PAID: 'paid',
  OVERDUE: 'overdue',
};

const PAYMENT_METHOD_UI_TO_DB: Record<WorkshopPaymentDto['paymentMethod'], PaymentMethod> = {
  UPI: 'upi',
  CASH: 'cash',
  CARD: 'card',
  NET_BANKING: 'bank_transfer',
};

const PAYMENT_METHOD_DB_TO_UI: Record<PaymentMethod, WorkshopPaymentDto['paymentMethod']> = {
  upi: 'UPI',
  cash: 'CASH',
  card: 'CARD',
  bank_transfer: 'NET_BANKING',
};

const EXPENSE_UI_TO_DB: Record<WorkshopExpenseDto['category'], ExpenseCategory> = {
  'Workshop Rent': 'rent',
  'Electricity & Utilities': 'utilities',
  'Equipment Maintenance': 'tools',
  'Consumables & Shop Supplies': 'consumables',
  'Supplier Payments': 'supplier_payment',
  'Staff Salaries': 'salaries',
  'Vendor Invoices': 'parts',
  'Staff Welfare': 'other',
};

const EXPENSE_DB_TO_UI: Record<ExpenseCategory, WorkshopExpenseDto['category']> = {
  rent: 'Workshop Rent',
  utilities: 'Electricity & Utilities',
  tools: 'Equipment Maintenance',
  consumables: 'Consumables & Shop Supplies',
  supplier_payment: 'Supplier Payments',
  salaries: 'Staff Salaries',
  parts: 'Vendor Invoices',
  other: 'Staff Welfare',
};

function mapBookingDoc(doc: {
  arrivalMode?: ArrivalMode;
  pickupAddress?: string;
  pickupPersonId?: string;
  pickupPersonName?: string;
  _id: { toString(): string };
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  serviceCategory: string;
  preferredDate: string;
  preferredTimeSlot: string;
  notes?: string | null;
  status: BookingStatus;
  createdAt?: Date;
}): WorkshopBookingDto {
  return {
    id: doc._id.toString(),
    arrivalMode: doc.arrivalMode || 'SELF_DROP_OFF',
    pickupAddress: doc.pickupAddress || '',
    pickupPersonId: doc.pickupPersonId || '',
    pickupPersonName: doc.pickupPersonName || '',
    bookingCode: doc.bookingCode,
    customerName: doc.customerName,
    customerPhone: formatDisplayPhone(doc.customerPhone),
    registrationNumber: doc.registrationNumber,
    carModel: doc.carModel,
    serviceCategory: doc.serviceCategory,
    preferredDate: doc.preferredDate,
    preferredTimeSlot: doc.preferredTimeSlot,
    notes: doc.notes || '',
    status: BOOKING_DB_TO_UI[doc.status] || 'PENDING',
    createdAt: (doc.createdAt ? new Date(doc.createdAt) : new Date()).toISOString(),
  };
}

function mapVehicleDoc(doc: {
  _id: { toString(): string };
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  color?: string | null;
  odometerKm?: number | null;
  lastServiceDate?: Date | null;
  createdAt?: Date;
  customerId?: { fullName?: string; phone?: string } | mongoose.Types.ObjectId | null;
}): WorkshopVehicleDto {
  const populatedCustomer =
    doc.customerId && typeof doc.customerId === 'object' && 'fullName' in doc.customerId
      ? (doc.customerId as { fullName?: string; phone?: string })
      : null;

  return {
    id: doc._id.toString(),
    registrationNumber: doc.registrationNumber,
    make: doc.make,
    model: doc.model,
    year: doc.year,
    fuelType: doc.fuelType,
    color: doc.color || 'Standard',
    odometerKm: doc.odometerKm || 0,
    ownerName: populatedCustomer?.fullName || 'Workshop Customer',
    ownerPhone: populatedCustomer?.phone ? formatDisplayPhone(populatedCustomer.phone) : 'On File',
    lastServiceDate: doc.lastServiceDate
      ? new Date(doc.lastServiceDate).toISOString().slice(0, 10)
      : (doc.createdAt ? new Date(doc.createdAt) : new Date()).toISOString().slice(0, 10),
  };
}

function mapJobCardDoc(doc: {
  reservations?: IJobCardReservation[];
  _id: { toString(): string };
  jobCardNumber: string;
  registrationNumber?: string | null;
  carModel?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  odometerIn?: number | null;
  odometerOut?: number | null;
  bayNumber?: string | null;
  status: JobCardStatus;
  complaintNotes?: string | null;
  diagnosisNotes?: string | null;
  workPerformed?: string | null;
  items?: Array<{
    _id?: { toString(): string };
    customerSupplied?: boolean;
    partNumber?: string | null;
    description: string;
    quantity: number;
    hours?: number | null;
    unitPricePaise: number;
    isLabor: boolean;
  }>;
  supervisorName?: string | null;
  assignedMechanicName?: string | null;
  gstEnabled?: boolean | null;
  estimateStatus?: 'none' | 'sent' | 'approved' | 'rejected';
  estimatedCompletion?: Date | null;
  estimatedCompletionLabel?: string | null;
  createdAt?: Date;
  customerId?: { fullName?: string; phone?: string } | mongoose.Types.ObjectId | null;
  vehicleId?: { registrationNumber?: string; make?: string; model?: string; year?: number } | mongoose.Types.ObjectId | null;
}): WorkshopJobCardDto {
  const popCust =
    doc.customerId && typeof doc.customerId === 'object' && 'fullName' in doc.customerId
      ? (doc.customerId as { fullName?: string; phone?: string })
      : null;
  const popVeh =
    doc.vehicleId && typeof doc.vehicleId === 'object' && 'registrationNumber' in doc.vehicleId
      ? (doc.vehicleId as { registrationNumber?: string; make?: string; model?: string; year?: number })
      : null;

  const items = doc.items || [];
  const partsUsed = items
    .filter((item) => !item.isLabor)
    .map((item) => ({
      customerSupplied: item.customerSupplied || false,
      name: item.description,
      partNumber: item.partNumber || 'PART',
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
    }));

  const laborItems = items
    .filter((item) => item.isLabor)
    .map((item) => ({
      id: item._id ? item._id.toString() : undefined,
      description: item.description,
      hours: item.hours ?? null,
      amountPaise: item.unitPricePaise * item.quantity,
    }));

  return {
    id: doc._id.toString(),
    cardNumber: doc.jobCardNumber,
    reservations: (doc.reservations || []).map(part => ({
      revision: part.revision, inventoryId: part.inventoryItemId.toString(), partNumber: part.partNumber,
      name: part.description, quantity: part.quantity, unitPricePaise: part.unitPricePaise,
    })),
    registrationNumber: doc.registrationNumber || popVeh?.registrationNumber || '',
    carModel:
      doc.carModel ||
      `${popVeh?.make || ''} ${popVeh?.model || ''}`.trim() ||
      'Passenger Vehicle',
    customerName: doc.customerName || popCust?.fullName || 'Workshop Customer',
    customerPhone: formatDisplayPhone(doc.customerPhone || popCust?.phone || ''),
    odometerIn: doc.odometerIn ?? 0,
    odometerOut: doc.odometerOut ?? null,
    bayNumber: doc.bayNumber || 'Bay 1 (Mechanical Lift)',
    status: JOB_STATUS_DB_TO_UI[doc.status] || 'INSPECTION',
    complaintNotes: doc.complaintNotes || '',
    diagnosisNotes: doc.diagnosisNotes || 'Pending technician inspection checklist.',
    workPerformed: doc.workPerformed || '',
    partsUsed,
    laborItems,
    supervisorName: doc.supervisorName || 'Workshop Manager',
    assignedMechanicName: doc.assignedMechanicName || undefined,
    hasCustomerLink: Boolean(doc.customerId),
    hasVehicleLink: Boolean(doc.vehicleId),
    gstEnabled: typeof doc.gstEnabled === 'boolean' ? doc.gstEnabled : undefined,
    estimateStatus: doc.estimateStatus || 'none',
    estimatedCompletion:
      doc.estimatedCompletionLabel ||
      (doc.estimatedCompletion ? new Date(doc.estimatedCompletion).toISOString().slice(0, 10) : 'Today 17:30'),
    createdAt: (doc.createdAt ? new Date(doc.createdAt) : new Date()).toISOString(),
  };
}

function mapInventoryDoc(doc: {
  barcode?: string;
  quantityReserved?: number;
  _id: { toString(): string };
  partNumber: string;
  name: string;
  category: string;
  quantityInStock: number;
  reorderLevel: number;
  unitPricePaise: number;
  costPricePaise: number;
  supplier?: string | null;
  shelfLocation?: string | null;
  stockLevel: StockLevel;
}): WorkshopInventoryRecord {
  return {
    id: doc._id.toString(),
    partNumber: doc.partNumber,
    barcode: doc.barcode,
    quantityReserved: doc.quantityReserved || 0,
    name: doc.name,
    category: doc.category as WorkshopInventoryRecord['category'],
    quantityInStock: doc.quantityInStock,
    reorderLevel: doc.reorderLevel,
    unitPricePaise: doc.unitPricePaise,
    costPricePaise: doc.costPricePaise,
    supplier: doc.supplier || 'Primary Vendor',
    shelfLocation: doc.shelfLocation || 'Rack A-1',
    stockLevel: computeStockLevelUpper(doc.quantityInStock, doc.reorderLevel),
  };
}

function mapInvoiceDoc(doc: {
  saleSource?: 'counter';
  creditAmountPaise?: number;
  counterReturns?: IInvoice['counterReturns'];
  items?: IInvoice['items'];
  gstEnabled?: boolean;
  gstRatePercent?: number;
  gstin?: string;
  workshopName?: string;
  workshopAddress?: string;
  invoiceTerms?: string;
  estimateRevision?: number;
  _id: { toString(): string };
  invoiceNumber: string;
  jobCardNumber?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  registrationNumber?: string | null;
  carModel?: string | null;
  issueDate?: string | null;
  dueDate?: Date | null;
  subtotalPaise: number;
  taxAmountPaise: number;
  discountAmountPaise: number;
  discountApprovalStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  requestedDiscountPaise?: number;
  totalAmountPaise: number;
  paidAmountPaise: number;
  status: InvoiceStatus;
  createdAt?: Date;
}): WorkshopInvoiceDto {
  const issue =
    doc.issueDate || (doc.createdAt ? new Date(doc.createdAt) : new Date()).toISOString().slice(0, 10);
  const due = doc.dueDate ? new Date(doc.dueDate).toISOString().slice(0, 10) : issue;

  return {
    id: doc._id.toString(),
    invoiceNumber: doc.invoiceNumber,
    saleSource: doc.saleSource,
    creditAmountPaise: doc.creditAmountPaise || 0,
    counterReturns: doc.counterReturns?.map(entry => ({
      reference: 'RET-' + entry.requestKey.toUpperCase(), sku: entry.sku, description: entry.description,
      quantity: entry.quantity, creditPaise: entry.creditPaise, gstPaise: entry.gstPaise,
      refundPaise: entry.refundPaise, restocked: entry.restocked, recordedAt: entry.recordedAt.toISOString(),
    })),
    items: doc.items?.map(item => ({ id: item._id?.toString(), sku: item.sku, returnedQuantity: item.returnedQuantity,
      discountPaise: item.discountPaise, gstPaise: item.gstPaise, description: item.description, quantity: item.quantity, unitPricePaise: item.unitPricePaise,
      isLabor: item.isLabor, customerSupplied: item.customerSupplied, hours: item.hours || undefined })),
    gstEnabled: doc.gstEnabled, gstRatePercent: doc.gstRatePercent, gstin: doc.gstin,
    workshopName: doc.workshopName, workshopAddress: doc.workshopAddress, invoiceTerms: doc.invoiceTerms,
    estimateRevision: doc.estimateRevision,
    jobCardNumber: doc.jobCardNumber || '-',
    customerName: doc.customerName || 'Workshop Customer',
    customerPhone: formatDisplayPhone(doc.customerPhone || ''),
    registrationNumber: doc.registrationNumber || '-',
    carModel: doc.carModel || 'Passenger Vehicle',
    issueDate: issue,
    dueDate: due,
    subtotalPaise: doc.subtotalPaise,
    gstPaise: doc.taxAmountPaise,
    discountPaise: doc.discountAmountPaise,
    discountApprovalStatus: doc.discountApprovalStatus || 'none',
    requestedDiscountPaise:
      doc.discountApprovalStatus === 'pending' ? doc.requestedDiscountPaise : undefined,
    totalAmountPaise: doc.totalAmountPaise,
    paidAmountPaise: doc.paidAmountPaise || 0,
    status: INVOICE_DB_TO_UI[doc.status] || 'SENT',
  };
}

function mapPaymentDoc(doc: {
  _id: { toString(): string };
  paymentId?: string | null;
  invoiceNumber?: string | null;
  customerName?: string | null;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  transactionRef?: string | null;
  status: string;
  paidAt?: Date;
  createdAt?: Date;
}): WorkshopPaymentDto {
  return {
    id: doc._id.toString(),
    paymentId: doc.paymentId || `SRM-PAY-${doc._id.toString().slice(-6).toUpperCase()}`,
    invoiceNumber: doc.invoiceNumber || '-',
    customerName: doc.customerName || 'Workshop Customer',
    amountPaise: doc.amountPaise,
    paymentMethod: PAYMENT_METHOD_DB_TO_UI[doc.paymentMethod] || 'UPI',
    transactionReference: doc.transactionRef || '-',
    status: doc.status === 'refunded' ? 'REFUNDED' : doc.status === 'failed' ? 'FAILED' : doc.status === 'pending' ? 'PENDING' : 'SUCCESS',
    paidAt: (doc.paidAt || doc.createdAt || new Date()).toISOString(),
  };
}

function mapExpenseDoc(doc: {
  _id: { toString(): string };
  expenseNumber: string;
  category: ExpenseCategory;
  categoryLabel?: string | null;
  title: string;
  amountPaise: number;
  date: Date;
  vendor?: string | null;
  recordedByName?: string | null;
}): WorkshopExpenseDto {
  return {
    id: doc._id.toString(),
    title: doc.title,
    category: (doc.categoryLabel as WorkshopExpenseDto['category']) || EXPENSE_DB_TO_UI[doc.category] || 'Consumables & Shop Supplies',
    amountPaise: doc.amountPaise,
    date: new Date(doc.date).toISOString().slice(0, 10),
    vendorOrRecipient: doc.vendor || '-',
    invoiceOrReceiptRef: doc.expenseNumber,
    recordedBy: doc.recordedByName || 'Admin (Owner)',
  };
}

// ── BOOKINGS ────────────────────────────────────────────────

export async function listDashboardBookings(params: {
  statusFilter?: string;
  q?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<WorkshopBookingDto>> {
  const mode = await requireStorageMode();
  const statusFilter = params.statusFilter?.toUpperCase();
  const q = params.q?.trim() || '';
  const { page, limit, skip } = normalizePagination({
    page: params.page,
    limit: params.limit,
  });

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (
      statusFilter &&
      statusFilter !== 'ALL' &&
      statusFilter in BOOKING_UI_TO_DB
    ) {
      filter.status = BOOKING_UI_TO_DB[statusFilter as WorkshopBookingDto['status']];
    }
    if (q) {
      const safe = escapeRegex(q);
      filter.$or = [
        { bookingCode: { $regex: safe, $options: 'i' } },
        { customerName: { $regex: safe, $options: 'i' } },
        { registrationNumber: { $regex: safe, $options: 'i' } },
        { carModel: { $regex: safe, $options: 'i' } },
      ];
    }
    const [docs, total] = await Promise.all([
      BookingModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      BookingModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    const items = docs.map(mapBookingDoc);
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  const qLower = q.toLowerCase();
  const filtered = getDemoStore().bookings.filter((b) => {
    if (statusFilter && statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (qLower) {
      return (
        b.bookingCode.toLowerCase().includes(qLower) ||
        b.customerName.toLowerCase().includes(qLower) ||
        b.registrationNumber.toLowerCase().includes(qLower) ||
        b.carModel.toLowerCase().includes(qLower)
      );
    }
    return true;
  });
  return paginateArray(filtered, page, limit);
}

export async function createWalkInBooking(
  input: {
    arrivalMode: ArrivalMode;
    pickupAddress: string;
    customerName: string;
    customerPhoneRaw: string;
    registrationNumber: string;
    carModel: string;
    serviceCategory: string;
    preferredDate: string;
    preferredTimeSlot: string;
    notes: string;
  },
  actor: SessionPayload,
): Promise<WorkshopBookingDto> {
  const cleanPhone = normalizePhone10(input.customerPhoneRaw);
  if (!cleanPhone) {
    throw new WorkshopOperationError(
      400,
      'VALIDATION_FAILED',
      'Valid 10-digit Indian mobile number is required',
    );
  }

  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();

    const existingActive = await BookingModel.findOne({
      registrationNumber: input.registrationNumber,
      preferredDate: input.preferredDate,
      preferredTimeSlot: input.preferredTimeSlot,
      status: { $in: ['pending', 'confirmed'] },
    })
      .maxTimeMS(DB_QUERY_TIMEOUT_MS)
      .lean();
    if (existingActive) {
      throw new WorkshopOperationError(
        409,
        'DUPLICATE_BOOKING',
        `An active booking (${existingActive.bookingCode}) already exists for ${input.registrationNumber} on ${input.preferredDate} (${input.preferredTimeSlot}).`,
      );
    }

    let customer = await CustomerModel.findOne({ phone: cleanPhone }).maxTimeMS(DB_QUERY_TIMEOUT_MS);
    if (!customer) {
      customer = await CustomerModel.create({
        fullName: input.customerName,
        phone: cleanPhone,
        lastVisit: new Date(),
        status: 'ACTIVE',
      });
    } else {
      customer.lastVisit = new Date();
      await customer.save();
    }

    let vehicle = await VehicleModel.findOne({ registrationNumber: input.registrationNumber });
    if (!vehicle) {
      const [makePart, ...rest] = input.carModel.split(/\s+/);
      vehicle = await VehicleModel.create({
        customerId: customer._id,
        registrationNumber: input.registrationNumber,
        make: makePart || 'Vehicle',
        model: rest.join(' ') || input.carModel,
        year: new Date().getFullYear(),
        fuelType: 'PETROL',
        color: 'Standard',
        odometerKm: 0,
        lastServiceDate: new Date(),
      });
    }

    let bookingCode = `SRM-WI-${crypto.randomInt(100000, 999999)}`;
    for (let i = 0; i < 5; i++) {
      if (!(await BookingModel.exists({ bookingCode }))) break;
      bookingCode = `SRM-WI-${crypto.randomInt(100000, 999999)}`;
    }

    const createdDoc = await BookingModel.create({
      arrivalMode: input.arrivalMode,
      pickupAddress: input.pickupAddress,
      bookingCode,
      customerId: customer._id,
      vehicleId: vehicle._id,
      customerName: input.customerName,
      customerPhone: cleanPhone,
      registrationNumber: input.registrationNumber,
      carModel: input.carModel,
      fuelType: vehicle.fuelType || 'PETROL',
      serviceCategory: input.serviceCategory,
      preferredDate: input.preferredDate,
      preferredTimeSlot: input.preferredTimeSlot,
      notes: input.notes || 'Walk-in / Manager desk intake',
      status: 'confirmed',
      confirmedBy: mongoose.Types.ObjectId.isValid(actor.userId)
        ? actor.userId
        : undefined,
    });

    await recordAuditLog({
      actor,
      action: 'WALKIN_BOOKING_CREATED',
      resourceType: 'Booking',
      resourceId: createdDoc.bookingCode,
      summary: `Registered ${createdDoc.bookingCode} (${input.customerName} — ${input.registrationNumber}).`,
    });

    return mapBookingDoc(createdDoc);
  }

  const store = getDemoStore();
  const duplicateDemo = store.bookings.find(
    (b) =>
      b.registrationNumber === input.registrationNumber &&
      b.preferredDate === input.preferredDate &&
      b.preferredTimeSlot === input.preferredTimeSlot &&
      (b.status === 'PENDING' || b.status === 'CONFIRMED'),
  );
  if (duplicateDemo) {
    throw new WorkshopOperationError(
      409,
      'DUPLICATE_BOOKING',
      `An active booking (${duplicateDemo.bookingCode}) already exists for ${input.registrationNumber} on ${input.preferredDate} (${input.preferredTimeSlot}).`,
    );
  }

  const formattedPhone = formatDisplayPhone(cleanPhone);
  const created: WorkshopBookingDto = {
    arrivalMode: input.arrivalMode,
    pickupAddress: input.pickupAddress,
    id: `bk-${Date.now()}`,
    bookingCode: `SRM-WI-${Math.floor(1000 + Math.random() * 9000)}`,
    customerName: input.customerName,
    customerPhone: formattedPhone,
    registrationNumber: input.registrationNumber,
    carModel: input.carModel,
    serviceCategory: input.serviceCategory,
    preferredDate: input.preferredDate,
    preferredTimeSlot: input.preferredTimeSlot,
    notes: input.notes || 'Walk-in / Manager desk intake',
    status: 'CONFIRMED',
    createdAt: new Date().toISOString(),
  };

  store.bookings.unshift(created);
  if (!store.customers.some((c) => c.phone.replace(/\D/g, '').endsWith(cleanPhone))) {
    store.customers.unshift({
      id: `cust-${Date.now()}`,
      name: input.customerName,
      phone: formattedPhone,
      email: '',
      vehiclesCount: 1,
      totalSpentPaise: 0,
      lastVisit: input.preferredDate,
      status: 'ACTIVE',
    });
  }
  if (!store.vehicles.some((v) => v.registrationNumber === input.registrationNumber)) {
    const [makePart, ...restModel] = input.carModel.split(' ');
    store.vehicles.unshift({
      id: `veh-${Date.now()}`,
      registrationNumber: input.registrationNumber,
      make: makePart || 'Vehicle',
      model: restModel.join(' ') || input.carModel,
      year: new Date().getFullYear(),
      fuelType: 'PETROL',
      color: 'Standard',
      odometerKm: 0,
      ownerName: input.customerName,
      ownerPhone: formattedPhone,
      lastServiceDate: input.preferredDate,
    });
  }

  await recordAuditLog({
    actor,
    action: 'WALKIN_BOOKING_CREATED',
    resourceType: 'Booking',
    resourceId: created.bookingCode,
    summary: `Registered ${created.bookingCode} (${input.customerName} — ${input.registrationNumber}).`,
  });

  return created;
}

export async function assignPickupPerson(id: string, personId: string, actor: SessionPayload) {
  const person = personId ? (await listMechanics()).find(p => p.id === personId && p.isActive) : null;
  if (personId && !person) throw new WorkshopOperationError(400, 'INVALID_PERSON', 'Select active workshop personnel');
  const assignment = { pickupPersonId: personId, pickupPersonName: person?.fullName || '' };
  let booking: WorkshopBookingDto | undefined;
  if (await requireStorageMode() === 'mongodb') {
    if (!mongoose.isObjectIdOrHexString(id)) throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid booking ID');
    const doc = await BookingModel.findOneAndUpdate(
      { _id: id, arrivalMode: 'HOME_PICKUP', status: { $in: ['pending', 'confirmed'] } },
      { $set: assignment }, { new: true },
    );
    if (doc) booking = mapBookingDoc(doc);
  } else {
    booking = getDemoStore().bookings.find(b => b.id === id && b.arrivalMode === 'HOME_PICKUP' && ['PENDING','CONFIRMED'].includes(b.status));
    if (booking) Object.assign(booking, assignment);
  }
  if (!booking) throw new WorkshopOperationError(409, 'PICKUP_UNAVAILABLE', 'Only pending or confirmed home pickups can be assigned');
  await recordAuditLog({ actor, action: 'PICKUP_ASSIGNMENT', resourceType: 'Booking', resourceId: booking.bookingCode,
    summary: person ? 'Assigned pickup to ' + person.fullName : 'Cleared pickup assignment' });
  return booking;
}

export async function updateDashboardBookingStatus(
  id: string,
  status: WorkshopBookingDto['status'],
  actor: SessionPayload,
): Promise<WorkshopBookingDto> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { bookingCode: id.toUpperCase() };

    const update: Record<string, unknown> = { status: BOOKING_UI_TO_DB[status] };
    if (status === 'CONFIRMED' && mongoose.Types.ObjectId.isValid(actor.userId)) {
      update.confirmedBy = actor.userId;
    }

    const updated = await BookingModel.findOneAndUpdate(
      filter,
      { $set: update },
      { new: true },
    );
    if (!updated) {
      throw new WorkshopOperationError(404, 'NOT_FOUND', 'Booking not found');
    }

    await recordAuditLog({
      actor,
      action: 'BOOKING_STATUS_UPDATED',
      resourceType: 'Booking',
      resourceId: updated.bookingCode,
      summary: `Updated booking ${updated.bookingCode} to ${status}.`,
    });

    return mapBookingDoc(updated);
  }

  const target = getDemoStore().bookings.find((b) => b.id === id);
  if (!target) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Booking not found');
  }
  target.status = status;

  await recordAuditLog({
    actor,
    action: 'BOOKING_STATUS_UPDATED',
    resourceType: 'Booking',
    resourceId: target.bookingCode,
    summary: `Updated booking ${target.bookingCode} to ${status}.`,
  });

  return target;
}

// ── CUSTOMERS ───────────────────────────────────────────────

function parseIstDateBounds(from?: string, to?: string): { start?: Date; end?: Date } {
  const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from)
    ? new Date(`${from}T00:00:00.000+05:30`)
    : undefined;
  const end = to && /^\d{4}-\d{2}-\d{2}$/.test(to)
    ? new Date(`${to}T23:59:59.999+05:30`)
    : undefined;
  return {
    start: start && Number.isFinite(start.getTime()) ? start : undefined,
    end: end && Number.isFinite(end.getTime()) ? end : undefined,
  };
}

export async function listDashboardCustomers(
  query: string,
  role: UserRole,
  pagination?: PaginationParams & { from?: string; to?: string },
): Promise<PaginatedResult<CustomerDto>> {
  const mode = await requireStorageMode();
  const q = query.trim();
  const { page, limit, skip } = normalizePagination(pagination);
  const { start, end } = parseIstDateBounds(pagination?.from, pagination?.to);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const andClauses: Record<string, unknown>[] = [];
    if (q) {
      const safe = escapeRegex(q);
      const digits = q.replace(/\D/g, '');
      const regCompact = q.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const vehicleOr: Record<string, unknown>[] = [
        { registrationNumber: { $regex: safe, $options: 'i' } },
      ];
      if (regCompact.length >= 2) {
        const compactRegex = new RegExp(
          regCompact.split('').map(escapeRegex).join('[\\s-]*'),
          'i',
        );
        vehicleOr.push({ registrationNumber: compactRegex });
      }
      const matchingVehicleCustomerIds = await VehicleModel.find({ $or: vehicleOr })
        .distinct('customerId')
        .maxTimeMS(DB_QUERY_TIMEOUT_MS);

      const orClauses: Record<string, unknown>[] = [
        { fullName: { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } },
      ];
      if (digits) {
        orClauses.push({ phone: { $regex: escapeRegex(digits), $options: 'i' } });
      }
      if (matchingVehicleCustomerIds.length > 0) {
        orClauses.push({ _id: { $in: matchingVehicleCustomerIds } });
      }
      andClauses.push({ $or: orClauses });
    }

    if (start || end) {
      const dateRange: Record<string, Date> = {};
      if (start) dateRange.$gte = start;
      if (end) dateRange.$lte = end;
      andClauses.push({
        $or: [
          { lastVisit: dateRange },
          { lastVisit: { $exists: false }, createdAt: dateRange },
          { lastVisit: null, createdAt: dateRange },
        ],
      });
    }

    const filter: Record<string, unknown> =
      andClauses.length === 1 ? andClauses[0]! : andClauses.length > 1 ? { $and: andClauses } : {};

    const [docs, total] = await Promise.all([
      CustomerModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      CustomerModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    if (docs.length === 0) {
      return { items: [], total, page, limit, hasMore: false };
    }

    const customerIds = docs.map((d) => d._id);
    const vehicleCountsRaw = await VehicleModel.aggregate<{
      _id: mongoose.Types.ObjectId;
      count: number;
    }>([
      { $match: { customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS });
    const vehicleCounts = new Map(
      vehicleCountsRaw.map((row) => [row._id.toString(), row.count]),
    );

    const spendMap = new Map<string, number>();
    if (role === 'OWNER') {
      const spendRaw = await InvoiceModel.aggregate<{
        _id: mongoose.Types.ObjectId;
        total: number;
      }>([
        {
          $match: {
            customerId: { $in: customerIds },
            $or: [{ status: 'paid' }, { paidAmountPaise: { $gt: 0 } }],
          },
        },
        {
          $group: {
            _id: '$customerId',
            total: {
              $sum: {
                $cond: [
                  { $gt: ['$paidAmountPaise', 0] },
                  '$paidAmountPaise',
                  { $cond: [{ $eq: ['$status', 'paid'] }, '$totalAmountPaise', 0] },
                ],
              },
            },
          },
        },
      ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS });
      for (const row of spendRaw) {
        spendMap.set(row._id.toString(), row.total);
      }
    }

    const items = docs.map((c) => {
      const rec: WorkshopCustomerRecord = {
        id: c._id.toString(),
        name: c.fullName,
        phone: formatDisplayPhone(c.phone),
        email: c.email || '',
        vehiclesCount: vehicleCounts.get(c._id.toString()) || 0,
        totalSpentPaise: spendMap.get(c._id.toString()) || 0,
        lastVisit: (c.lastVisit || c.createdAt || new Date()).toISOString().slice(0, 10),
        status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      };
      return redactCustomerForRole(rec, role);
    });
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  const qLower = q.toLowerCase();
  const filtered = getDemoStore().customers.filter((c) => {
    if (!qLower) return true;
    return (
      c.name.toLowerCase().includes(qLower) ||
      c.phone.toLowerCase().includes(qLower) ||
      c.email.toLowerCase().includes(qLower)
    );
  });
  return paginateArray(
    filtered.map((c) => redactCustomerForRole(c, role)),
    page,
    limit,
  );
}

export async function getDashboardCustomerProfile(
  customerId: string,
  role: UserRole,
  options?: { from?: string; to?: string },
): Promise<CustomerProfileDto> {
  if (!mongoose.isObjectIdOrHexString(customerId)) {
    throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid customer ID');
  }
  if ((await requireStorageMode()) !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Customer profile history requires MongoDB');
  }
  await connectToDatabase();

  const customer = await CustomerModel.findById(customerId).maxTimeMS(DB_QUERY_TIMEOUT_MS).lean();
  if (!customer) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Customer not found');
  }

  const { start, end } = parseIstDateBounds(options?.from, options?.to);
  const jobCardFilter: Record<string, unknown> = { customerId: customer._id };
  if (start || end) {
    const range: Record<string, Date> = {};
    if (start) range.$gte = start;
    if (end) range.$lte = end;
    jobCardFilter.createdAt = range;
  }

  const [vehicles, jobCards, allCustomerInvoices] = await Promise.all([
    VehicleModel.find({ customerId: customer._id })
      .sort({ lastServiceDate: -1, createdAt: -1 })
      .maxTimeMS(DB_QUERY_TIMEOUT_MS)
      .lean(),
    JobCardModel.find(jobCardFilter)
      .populate('customerId', 'fullName phone')
      .populate('vehicleId', 'registrationNumber make model year')
      .sort({ createdAt: -1 })
      .limit(200)
      .maxTimeMS(DB_QUERY_TIMEOUT_MS)
      .lean(),
    InvoiceModel.find({ customerId: customer._id, status: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .limit(200)
      .maxTimeMS(DB_QUERY_TIMEOUT_MS)
      .lean(),
  ]);

  const jobCardIds = jobCards.map((j) => j._id);
  const estimates = jobCardIds.length
    ? await EstimateModel.find({ jobCardId: { $in: jobCardIds }, revision: { $gt: 0 } })
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean()
    : [];

  const estimateByJobId = new Map(estimates.map((e) => [String(e.jobCardId), repairEstimateDto(e)]));
  const invoiceByJobId = new Map<string, WorkshopInvoiceDto>();
  for (const inv of allCustomerInvoices) {
    if (inv.jobCardId) {
      invoiceByJobId.set(String(inv.jobCardId), mapInvoiceDoc(inv));
    }
  }

  const toVisitRecord = (jc: (typeof jobCards)[number]): CustomerVisitRecordDto => {
    const mappedCard = mapJobCardDoc(jc);
    const estimate = estimateByJobId.get(jc._id.toString()) || null;
    const invoice = invoiceByJobId.get(jc._id.toString()) || null;
    let paymentStatus: CustomerVisitRecordDto['paymentStatus'] = 'NO_INVOICE';
    if (invoice) {
      const bal = invoiceBalance(invoice);
      if (bal <= 0 || invoice.status === 'PAID') paymentStatus = 'PAID';
      else if ((invoice.paidAmountPaise || 0) > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'UNPAID';
    }
    return { jobCard: mappedCard, estimate, invoice, paymentStatus };
  };

  const visitsByVehicleId = new Map<string, CustomerVisitRecordDto[]>();
  const unlinkedVisits: CustomerVisitRecordDto[] = [];

  for (const jc of jobCards) {
    const visit = toVisitRecord(jc);
    const rawVehId =
      jc.vehicleId && typeof jc.vehicleId === 'object' && '_id' in jc.vehicleId
        ? String((jc.vehicleId as { _id: unknown })._id)
        : jc.vehicleId
          ? String(jc.vehicleId)
          : '';
    if (rawVehId && vehicles.some((v) => v._id.toString() === rawVehId)) {
      const list = visitsByVehicleId.get(rawVehId) || [];
      list.push(visit);
      visitsByVehicleId.set(rawVehId, list);
    } else {
      const matchedVeh = vehicles.find(
        (v) => v.registrationNumber.toUpperCase() === (jc.registrationNumber || '').toUpperCase(),
      );
      if (matchedVeh) {
        const list = visitsByVehicleId.get(matchedVeh._id.toString()) || [];
        list.push(visit);
        visitsByVehicleId.set(matchedVeh._id.toString(), list);
      } else {
        unlinkedVisits.push(visit);
      }
    }
  }

  const vehicleHistories: CustomerVehicleHistoryDto[] = vehicles.map((v) => ({
    vehicle: {
      id: v._id.toString(),
      registrationNumber: v.registrationNumber,
      make: v.make,
      model: v.model,
      year: v.year,
      fuelType: (v.fuelType || 'PETROL') as WorkshopVehicleDto['fuelType'],
      color: v.color || '',
      odometerKm: v.odometerKm || 0,
      ownerName: customer.fullName,
      ownerPhone: formatDisplayPhone(customer.phone),
      lastServiceDate: (v.lastServiceDate || v.createdAt || new Date()).toISOString().slice(0, 10),
    },
    visits: visitsByVehicleId.get(v._id.toString()) || [],
  }));

  let adminSummary: CustomerProfileDto['adminSummary'];
  if (role === 'OWNER') {
    let lifetimeSpendPaise = 0;
    let outstandingBalancePaise = 0;
    let totalBilledPaise = 0;
    let paidInvoicesCount = 0;
    let unpaidInvoicesCount = 0;

    for (const invDoc of allCustomerInvoices) {
      const inv = mapInvoiceDoc(invDoc);
      const net = netInvoiceAmount(inv);
      const bal = invoiceBalance(inv);
      totalBilledPaise += net;
      if ((inv.paidAmountPaise || 0) > 0) {
        lifetimeSpendPaise += inv.paidAmountPaise || 0;
      } else if (inv.status === 'PAID') {
        lifetimeSpendPaise += net;
      }
      if (inv.status !== 'DRAFT' && bal > 0) {
        outstandingBalancePaise += bal;
        unpaidInvoicesCount += 1;
      } else if (inv.status === 'PAID' || (inv.status !== 'DRAFT' && bal <= 0)) {
        paidInvoicesCount += 1;
      }
    }

    adminSummary = {
      lifetimeSpendPaise,
      outstandingBalancePaise,
      totalBilledPaise,
      totalVisits: jobCards.length,
      paidInvoicesCount,
      unpaidInvoicesCount,
    };
  }

  return {
    customer: {
      id: customer._id.toString(),
      name: customer.fullName,
      phone: formatDisplayPhone(customer.phone),
      email: customer.email || '',
      lastVisit: (customer.lastVisit || customer.createdAt || new Date()).toISOString().slice(0, 10),
      status: customer.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    },
    vehicles: vehicleHistories,
    unlinkedVisits,
    ...(adminSummary ? { adminSummary } : {}),
  };
}

export async function createDashboardCustomer(
  input: { name: string; phoneRaw: string; email: string },
  actor: SessionPayload,
): Promise<CustomerDto> {
  const nameRes = validateMeaningfulName(input.name, { labelEn: 'Full name', minLen: 2, maxLen: 100 });
  if (!nameRes.valid) {
    throw new WorkshopOperationError(400, 'VALIDATION_FAILED', nameRes.error || 'Customer name is required');
  }
  const digits = normalizePhone10(input.phoneRaw);
  if (!digits) {
    throw new WorkshopOperationError(
      400,
      'VALIDATION_FAILED',
      'Valid 10-digit Indian mobile number is required',
    );
  }
  const emailRes = validateEmailAddress(input.email, { required: false });
  if (!emailRes.valid) {
    throw new WorkshopOperationError(400, 'VALIDATION_FAILED', emailRes.error || 'Invalid email address');
  }
  input = { name: nameRes.value, phoneRaw: digits, email: emailRes.value };

  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const existing = await CustomerModel.findOne({ phone: digits });
    if (existing) {
      throw new WorkshopOperationError(
        409,
        'DUPLICATE_PHONE',
        'Customer with this phone number already exists',
      );
    }

    const doc = await CustomerModel.create({
      fullName: input.name,
      phone: digits,
      email: input.email || undefined,
      status: 'ACTIVE',
      lastVisit: new Date(),
    });

    const record: WorkshopCustomerRecord = {
      id: doc._id.toString(),
      name: doc.fullName,
      phone: formatDisplayPhone(doc.phone),
      email: doc.email || '',
      vehiclesCount: 0,
      totalSpentPaise: 0,
      lastVisit: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
    };

    await recordAuditLog({
      actor,
      action: 'CUSTOMER_REGISTERED',
      resourceType: 'Customer',
      resourceId: record.id,
      summary: `Registered walk-in customer ${record.name} (${record.phone}).`,
    });

    return redactCustomerForRole(record, actor.role);
  }

  const store = getDemoStore();
  if (store.customers.some((c) => c.phone.replace(/\D/g, '').endsWith(digits))) {
    throw new WorkshopOperationError(
      409,
      'DUPLICATE_PHONE',
      'Customer with this phone number already exists',
    );
  }

  const created: WorkshopCustomerRecord = {
    id: `cust-${Date.now()}`,
    name: input.name,
    phone: formatDisplayPhone(digits),
    email: input.email,
    vehiclesCount: 1,
    totalSpentPaise: 0,
    lastVisit: new Date().toISOString().slice(0, 10),
    status: 'ACTIVE',
  };
  store.customers.unshift(created);

  await recordAuditLog({
    actor,
    action: 'CUSTOMER_REGISTERED',
    resourceType: 'Customer',
    resourceId: created.id,
    summary: `Registered walk-in customer ${created.name} (${created.phone}).`,
  });

  return redactCustomerForRole(created, actor.role);
}

// ── VEHICLES ────────────────────────────────────────────────

export async function listDashboardVehicles(
  query: string,
  pagination?: PaginationParams,
): Promise<PaginatedResult<WorkshopVehicleDto>> {
  const mode = await requireStorageMode();
  const q = query.trim();
  const { page, limit, skip } = normalizePagination(pagination);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (q) {
      const safe = escapeRegex(q);
      const matchingCustomers = await CustomerModel.find(
        { fullName: { $regex: safe, $options: 'i' } },
        '_id',
      )
        .limit(100)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean();
      const customerIds = matchingCustomers.map((c) => c._id);
      filter.$or = [
        { registrationNumber: { $regex: safe, $options: 'i' } },
        { make: { $regex: safe, $options: 'i' } },
        { model: { $regex: safe, $options: 'i' } },
        ...(customerIds.length > 0 ? [{ customerId: { $in: customerIds } }] : []),
      ];
    }

    const [docs, total] = await Promise.all([
      VehicleModel.find(filter)
        .populate('customerId', 'fullName phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      VehicleModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    const items = docs.map(mapVehicleDoc);
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  const qLower = q.toLowerCase();
  const filtered = getDemoStore().vehicles.filter((v) => {
    if (!qLower) return true;
    return (
      v.registrationNumber.toLowerCase().includes(qLower) ||
      v.make.toLowerCase().includes(qLower) ||
      v.model.toLowerCase().includes(qLower) ||
      v.ownerName.toLowerCase().includes(qLower)
    );
  });
  return paginateArray(filtered, page, limit);
}

export async function createDashboardVehicle(
  input: {
    registrationNumber: string;
    make: string;
    model: string;
    year: number;
    fuelType: WorkshopVehicleDto['fuelType'];
    color: string;
    odometerKm: number;
    ownerName: string;
    ownerPhone: string;
  },
  actor: SessionPayload,
): Promise<WorkshopVehicleDto> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const existing = await VehicleModel.findOne({
      registrationNumber: input.registrationNumber,
    });
    if (existing) {
      throw new WorkshopOperationError(
        409,
        'DUPLICATE_VEHICLE',
        'Vehicle already registered',
      );
    }

    const cleanPhone = normalizePhone10(input.ownerPhone);
    let customer = cleanPhone ? await CustomerModel.findOne({ phone: cleanPhone }) : null;
    if (!customer && !cleanPhone) {
      customer = await CustomerModel.findOne({
        fullName: { $regex: `^${escapeRegex(input.ownerName)}$`, $options: 'i' },
      });
    }
    if (!customer) {
      if (!cleanPhone) {
        throw new WorkshopOperationError(
          400,
          'VALIDATION_FAILED',
          'Owner 10-digit mobile number is required to register a vehicle for a new customer',
        );
      }
      customer = await CustomerModel.create({
        fullName: input.ownerName,
        phone: cleanPhone,
        status: 'ACTIVE',
        lastVisit: new Date(),
      });
    }

    const doc = await VehicleModel.create({
      customerId: customer._id,
      registrationNumber: input.registrationNumber,
      make: input.make,
      model: input.model,
      year: input.year,
      fuelType: input.fuelType,
      color: input.color,
      odometerKm: input.odometerKm,
      lastServiceDate: new Date(),
    });

    const dto: WorkshopVehicleDto = {
      id: doc._id.toString(),
      registrationNumber: doc.registrationNumber,
      make: doc.make,
      model: doc.model,
      year: doc.year,
      fuelType: doc.fuelType,
      color: doc.color || 'Standard',
      odometerKm: doc.odometerKm || 0,
      ownerName: customer.fullName,
      ownerPhone: formatDisplayPhone(customer.phone),
      lastServiceDate: new Date().toISOString().slice(0, 10),
    };

    await recordAuditLog({
      actor,
      action: 'VEHICLE_REGISTERED',
      resourceType: 'Vehicle',
      resourceId: dto.registrationNumber,
      summary: `Added vehicle ${dto.registrationNumber} (${dto.make} ${dto.model}) for ${dto.ownerName}.`,
    });

    return dto;
  }

  const store = getDemoStore();
  if (store.vehicles.some((v) => v.registrationNumber === input.registrationNumber)) {
    throw new WorkshopOperationError(409, 'DUPLICATE_VEHICLE', 'Vehicle already registered');
  }

  const created: WorkshopVehicleDto = {
    id: `veh-${Date.now()}`,
    registrationNumber: input.registrationNumber,
    make: input.make,
    model: input.model,
    year: input.year,
    fuelType: input.fuelType,
    color: input.color,
    odometerKm: input.odometerKm,
    ownerName: input.ownerName,
    ownerPhone: input.ownerPhone ? formatDisplayPhone(input.ownerPhone) : 'Counter Registered',
    lastServiceDate: new Date().toISOString().slice(0, 10),
  };

  store.vehicles.unshift(created);
  await recordAuditLog({
    actor,
    action: 'VEHICLE_REGISTERED',
    resourceType: 'Vehicle',
    resourceId: created.registrationNumber,
    summary: `Added vehicle ${created.registrationNumber} (${input.make} ${input.model}) for ${input.ownerName}.`,
  });

  return created;
}

// ── JOB CARDS & ESTIMATES ───────────────────────────────────

export async function listDashboardJobCards(params: {
  statusFilter?: string;
  role: UserRole;
  page?: number;
  limit?: number;
}): Promise<{
  items: WorkshopJobCardDto[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  mechanics: Awaited<ReturnType<typeof listMechanics>>;
  partsCatalog: InventoryItemDto[];
}> {
  const mode = await requireStorageMode();
  const statusFilter = params.statusFilter?.toUpperCase();
  const mechanics = await listMechanics();
  const { page, limit, skip } = normalizePagination({
    page: params.page,
    limit: params.limit,
  });

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (
      statusFilter &&
      statusFilter !== 'ALL' &&
      statusFilter in JOB_STATUS_UI_TO_DB
    ) {
      filter.status = JOB_STATUS_UI_TO_DB[statusFilter as WorkshopJobCardDto['status']];
    }

    const [jobDocs, total, invDocs] = await Promise.all([
      JobCardModel.find(filter)
        .populate('customerId', 'fullName phone')
        .populate('vehicleId', 'registrationNumber make model year')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      JobCardModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
      InventoryItemModel.find().sort({ name: 1 }).limit(200).maxTimeMS(DB_QUERY_TIMEOUT_MS).lean(),
    ]);

    const items = jobDocs.map(mapJobCardDoc);
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
      mechanics,
      partsCatalog: invDocs.map((i) => redactInventoryForRole(mapInventoryDoc(i), params.role)),
    };
  }

  const store = getDemoStore();
  const filtered = store.jobCards.filter((jc) => {
    if (statusFilter && statusFilter !== 'ALL' && jc.status !== statusFilter) return false;
    return true;
  });
  const paged = paginateArray(filtered, page, limit);
  const partsCatalog = store.inventory.map((i) => redactInventoryForRole(i, params.role));
  return { ...paged, mechanics, partsCatalog };
}

async function resolveCustomerAndVehicle(params: {
  registrationNumber: string;
  carModel: string;
  customerName: string;
  customerPhone: string;
  odometerIn?: number;
  existingCustomerId?: mongoose.Types.ObjectId | null;
  existingVehicleId?: mongoose.Types.ObjectId | null;
}): Promise<{
  customerId: mongoose.Types.ObjectId;
  vehicleId: mongoose.Types.ObjectId;
  cleanPhone: string;
  registrationNumber: string;
  customerName: string;
}> {
  const regUpper = params.registrationNumber.trim().toUpperCase();
  const regRes = validateVehicleRegistration(regUpper, { required: true });
  const regCompact = regRes.valid ? regRes.value : regUpper.replace(/[^A-Z0-9]/g, '');
  if (!regCompact || !regRes.valid) {
    throw new WorkshopOperationError(
      400,
      'VALIDATION_FAILED',
      regRes.error || 'Valid vehicle registration number is required',
    );
  }

  let vehicleDoc = params.existingVehicleId
    ? await VehicleModel.findById(params.existingVehicleId).populate('customerId')
    : await VehicleModel.findOne({ registrationNumber: regUpper }).populate('customerId');

  if (!vehicleDoc && regCompact) {
    const compactRegex = new RegExp(`^${regCompact.split('').map(escapeRegex).join('[\\s-]*')}$`, 'i');
    vehicleDoc = await VehicleModel.findOne({ registrationNumber: compactRegex }).populate('customerId');
  }

  const rawInputPhone = (params.customerPhone || '').trim();
  const inputPhone10 = normalizePhone10(rawInputPhone);
  if (rawInputPhone && !inputPhone10) {
    throw new WorkshopOperationError(
      400,
      'VALIDATION_FAILED',
      'Enter a valid 10-digit customer mobile number (starting with 6–9)',
    );
  }

  const vehicleOwner = vehicleDoc?.customerId as unknown as {
    _id?: mongoose.Types.ObjectId;
    phone?: string;
    fullName?: string;
  } | null;

  const cleanPhone = inputPhone10 || normalizePhone10(vehicleOwner?.phone || '');
  if (!cleanPhone && !params.existingCustomerId && !vehicleOwner?._id) {
    throw new WorkshopOperationError(
      400,
      'VALIDATION_FAILED',
      'Enter a valid 10-digit customer mobile number (starting with 6–9)',
    );
  }

  let customer = cleanPhone ? await CustomerModel.findOne({ phone: cleanPhone }) : null;
  if (!customer && params.existingCustomerId) {
    customer = await CustomerModel.findById(params.existingCustomerId);
  }
  if (!customer && vehicleOwner?._id) {
    customer = await CustomerModel.findById(vehicleOwner._id);
  }

  const resolvedName = (params.customerName || customer?.fullName || vehicleOwner?.fullName || '').trim();
  if (!customer) {
    if (!resolvedName) {
      throw new WorkshopOperationError(400, 'VALIDATION_FAILED', 'Customer name is required');
    }
    customer = await CustomerModel.create({
      fullName: resolvedName,
      phone: cleanPhone,
      lastVisit: new Date(),
      status: 'ACTIVE',
    });
  } else {
    customer.lastVisit = new Date();
    await customer.save();
  }

  if (!vehicleDoc) {
    const modelText = (params.carModel || '').trim();
    if (!modelText) {
      throw new WorkshopOperationError(400, 'VALIDATION_FAILED', 'Car model is required');
    }
    const [makePart, ...restModel] = modelText.split(/\s+/);
    vehicleDoc = await VehicleModel.create({
      customerId: customer._id,
      registrationNumber: regUpper,
      make: makePart || 'Vehicle',
      model: restModel.join(' ') || modelText,
      year: new Date().getFullYear(),
      fuelType: 'PETROL',
      odometerKm: Math.max(0, Number(params.odometerIn) || 0),
      lastServiceDate: new Date(),
    });
  } else if (!vehicleDoc.customerId) {
    vehicleDoc.customerId = customer._id;
    await vehicleDoc.save();
  }

  return {
    customerId: customer._id,
    vehicleId: vehicleDoc._id,
    cleanPhone: cleanPhone || normalizePhone10(customer.phone),
    registrationNumber: vehicleDoc.registrationNumber || regUpper,
    customerName: resolvedName || customer.fullName,
  };
}

export async function repairJobCardLinks(
  cardId: string,
  input: {
    customerName?: string;
    customerPhone?: string;
    registrationNumber?: string;
    carModel?: string;
  },
  actor: SessionPayload,
): Promise<WorkshopJobCardDto> {
  if (!mongoose.isObjectIdOrHexString(cardId)) {
    throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid job card ID');
  }
  const mode = await requireStorageMode();
  if (mode !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Linking requires MongoDB');
  }
  await connectToDatabase();
  const jc = await JobCardModel.findById(cardId);
  if (!jc) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Job card not found');
  }

  const linked = await resolveCustomerAndVehicle({
    registrationNumber: input.registrationNumber || jc.registrationNumber || '',
    carModel: input.carModel || jc.carModel || '',
    customerName: input.customerName || jc.customerName || '',
    customerPhone: input.customerPhone || (jc.customerPhone && jc.customerPhone !== 'On File' ? jc.customerPhone : ''),
    odometerIn: jc.odometerIn,
    existingCustomerId: jc.customerId || null,
    existingVehicleId: jc.vehicleId || null,
  });

  if (!jc.customerId) jc.customerId = linked.customerId;
  if (!jc.vehicleId) jc.vehicleId = linked.vehicleId;
  if (linked.cleanPhone) jc.customerPhone = linked.cleanPhone;
  if (!jc.customerName || jc.customerName === 'Workshop Customer') jc.customerName = linked.customerName;
  if (!jc.registrationNumber) jc.registrationNumber = linked.registrationNumber;
  if (!jc.carModel && input.carModel) jc.carModel = input.carModel;
  await jc.save();

  await recordAuditLog({
    actor,
    action: 'JOB_CARD_LINKS_REPAIRED',
    resourceType: 'JobCard',
    resourceId: jc.jobCardNumber,
    summary: `Linked customer & vehicle on ${jc.jobCardNumber} (${jc.registrationNumber}).`,
  });

  const populated = await JobCardModel.findById(jc._id)
    .populate('customerId', 'fullName phone')
    .populate('vehicleId', 'registrationNumber make model year')
    .lean();
  return mapJobCardDoc(populated || jc);
}

export async function createDashboardJobCard(
  input: {
    bookingId?: string;
    diagnosisNotes?: string;
    registrationNumber: string;
    carModel: string;
    customerName: string;
    customerPhone: string;
    odometerIn: number;
    bayNumber: string;
    complaintNotes: string;
    assignedMechanicName?: string;
  },
  actor: SessionPayload,
): Promise<WorkshopJobCardDto> {
  if (
    input.assignedMechanicName &&
    !hasPermission(actor.role, PERMISSIONS.MECHANICS_ASSIGN, actor.permissions)
  ) {
    throw new WorkshopOperationError(403, 'FORBIDDEN', 'Missing permission: mechanics:assign');
  }

  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();

    if (input.bookingId && !mongoose.isObjectIdOrHexString(input.bookingId)) {
      throw new WorkshopOperationError(400, 'INVALID_BOOKING', 'Invalid booking ID');
    }
    const openBooking = input.bookingId === ''
      ? null
      : await BookingModel.findOne({
          ...(input.bookingId ? { _id: input.bookingId } : { registrationNumber: input.registrationNumber }),
          status: { $in: ['pending', 'confirmed'] },
        }).sort({ createdAt: -1 });
    if (openBooking && await JobCardModel.exists({ bookingId: openBooking._id })) {
      throw new WorkshopOperationError(409, 'BOOKING_CONVERTED', 'This booking already has a job card');
    }
    if (input.bookingId && !openBooking) {
      throw new WorkshopOperationError(409, 'BOOKING_UNAVAILABLE', 'This booking is no longer available for conversion');
    }
    if (openBooking) {
      input = { ...input, registrationNumber: openBooking.registrationNumber, carModel: openBooking.carModel,
        customerName: openBooking.customerName, customerPhone: openBooking.customerPhone };
    }
    const linked = await resolveCustomerAndVehicle({
      registrationNumber: input.registrationNumber,
      carModel: input.carModel,
      customerName: input.customerName,
      customerPhone: input.customerPhone || openBooking?.customerPhone || '',
      odometerIn: input.odometerIn,
      existingCustomerId: openBooking?.customerId || null,
      existingVehicleId: openBooking?.vehicleId || null,
    });

    const settings = await getBusinessSettings();
    const totalCount = await JobCardModel.countDocuments();
    let seq = 90 + totalCount;
    let cardNumber = `SRM-JC-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
    for (let i = 0; i < 8; i++) {
      if (!(await JobCardModel.exists({ jobCardNumber: cardNumber }))) break;
      seq += 1;
      cardNumber = `SRM-JC-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
    }

    // The unique card number also prevents concurrent conversion of the same booking.
    if (openBooking) cardNumber = openBooking.bookingCode.replace(/^SRM-(?:BK|WI)-/, 'SRM-JC-BOOKING-')
      + '-' + openBooking._id.toString();
    const doc = await JobCardModel.create({
      jobCardNumber: cardNumber,
      bookingId: openBooking?._id || undefined,
      vehicleId: linked.vehicleId,
      customerId: linked.customerId,
      registrationNumber: linked.registrationNumber,
      carModel: input.carModel,
      customerName: linked.customerName,
      customerPhone: linked.cleanPhone || input.customerPhone || 'On File',
      assignedSupervisorId: mongoose.Types.ObjectId.isValid(actor.userId)
        ? actor.userId
        : undefined,
      supervisorName: actor.fullName,
      assignedMechanicName: input.assignedMechanicName || undefined,
      bayNumber: input.bayNumber,
      status: 'diagnosis',
      complaintNotes: input.complaintNotes || 'Walk-in inspection requested',
      diagnosisNotes: input.diagnosisNotes || 'Pending technician inspection checklist.',
      gstEnabled: settings.gstEnabled,
      estimateStatus: 'none',
      odometerIn: input.odometerIn,
      odometerOut: undefined,
      estimatedCompletionLabel: 'Today 17:30',
      items: [],
    });

    if (openBooking) {
      openBooking.status = 'in_progress';
      if (!openBooking.customerId) openBooking.customerId = linked.customerId;
      if (!openBooking.vehicleId) openBooking.vehicleId = linked.vehicleId;
      await openBooking.save();
    }

    await recordAuditLog({
      actor,
      action: 'JOB_CARD_CREATED',
      resourceType: 'JobCard',
      resourceId: doc.jobCardNumber,
      summary: `Opened ${doc.jobCardNumber} (${input.registrationNumber})${
        input.assignedMechanicName ? `, assigned to ${input.assignedMechanicName}` : ''
      }.`,
    });

    return mapJobCardDoc(doc);
  }

  const store = getDemoStore();
  const booking = input.bookingId ? store.bookings.find(b => b.id === input.bookingId && ['PENDING', 'CONFIRMED'].includes(b.status)) : undefined;
  if (input.bookingId && !booking) throw new WorkshopOperationError(409, 'BOOKING_UNAVAILABLE', 'This booking is no longer available for conversion');
  if (booking) input = { ...input, registrationNumber: booking.registrationNumber, carModel: booking.carModel,
    customerName: booking.customerName, customerPhone: booking.customerPhone };
  const cardNumber = `SRM-JC-2026-${String(90 + store.jobCards.length).padStart(3, '0')}`;
  const created: WorkshopJobCardDto = {
    id: `jc-${Date.now()}`,
    cardNumber,
    registrationNumber: input.registrationNumber,
    carModel: input.carModel,
    customerName: input.customerName,
    customerPhone: input.customerPhone || 'On File',
    odometerIn: input.odometerIn,
    odometerOut: null,
    bayNumber: input.bayNumber,
    status: 'INSPECTION',
    complaintNotes: input.complaintNotes || 'Walk-in inspection requested',
    diagnosisNotes: input.diagnosisNotes || 'Pending technician inspection checklist.',
    partsUsed: [],
    laborItems: [],
    supervisorName: actor.fullName,
    assignedMechanicName: input.assignedMechanicName,
    hasCustomerLink: true,
    hasVehicleLink: true,
    estimateStatus: 'none',
    estimatedCompletion: 'Today 17:30',
    createdAt: new Date().toISOString(),
  };

  store.jobCards.unshift(created);
  if (booking) booking.status = 'IN_PROGRESS';

  await recordAuditLog({
    actor,
    action: 'JOB_CARD_CREATED',
    resourceType: 'JobCard',
    resourceId: created.cardNumber,
    summary: `Opened ${created.cardNumber} (${input.registrationNumber})${
      input.assignedMechanicName ? `, assigned to ${input.assignedMechanicName}` : ''
    }.`,
  });

  return created;
}

export async function searchJobCardParts(query: string) {
  const mode = await requireStorageMode();
  const settings = await getBusinessSettings();
  const gstRatePercent = settings.gstEnabled ? settings.gstRatePercent : 0;
  if (mode !== 'mongodb') return { items: [], gstRatePercent, configuredGstRatePercent: settings.gstRatePercent, defaultGstEnabled: settings.gstEnabled };
  const pattern = { $regex: escapeRegex(query), $options: 'i' };
  const matches = await InventoryItemModel.find(query ? {
    $or: [{ barcode: query.toUpperCase() }, { partNumber: pattern }, { name: pattern }],
  } : {}).select('barcode partNumber name quantityInStock quantityReserved unitPricePaise shelfLocation')
    .sort({ name: 1, _id: 1 }).limit(30).maxTimeMS(DB_QUERY_TIMEOUT_MS).lean();
  // An exact barcode scan takes priority even when many names match.
  const exact = query && await InventoryItemModel.findOne({ barcode: query.toUpperCase() })
    .select('barcode partNumber name quantityInStock quantityReserved unitPricePaise shelfLocation').lean();
  const items = exact ? [exact, ...matches.filter(item => !item._id.equals(exact._id))] : matches;
  return { gstRatePercent, configuredGstRatePercent: settings.gstRatePercent, defaultGstEnabled: settings.gstEnabled, items: items.map(item => ({
    id: item._id.toString(), barcode: item.barcode, partNumber: item.partNumber, name: item.name,
    quantityInStock: item.quantityInStock,
    quantityAvailable: Math.max(0, item.quantityInStock - (item.quantityReserved || 0)),
    unitPricePaise: item.unitPricePaise, shelfLocation: item.shelfLocation || '',
  })) };
}

export function repairEstimateDto(estimate: IEstimate): RepairEstimate {
  return {
    estimateNumber: estimate.estimateNumber, revision: estimate.revision || 0, status: estimate.status,
    items: estimate.items.map(item => ({
      description: item.description, quantity: item.quantity, unitPricePaise: item.unitPricePaise,
      isLabor: item.isLabor, customerSupplied: item.customerSupplied, hours: item.hours || undefined,
    })),
    subtotalPaise: estimate.subtotalPaise, discountPaise: estimate.discountPaise || 0,
    gstRatePercent: estimate.gstRatePercent || 0, taxAmountPaise: estimate.taxAmountPaise,
    totalAmountPaise: estimate.totalAmountPaise, validUntil: estimate.validUntil?.toISOString(),
  };
}

const approvalDigest = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export async function getRepairEstimate(cardId: string) {
  if (!mongoose.isObjectIdOrHexString(cardId)) throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid job card');
  if (await requireStorageMode() !== 'mongodb') return null;
  const estimate = await EstimateModel.findOne({ jobCardId: cardId, revision: { $gt: 0 } }).lean();
  return estimate ? repairEstimateDto(estimate) : null;
}

export async function publishRepairEstimate(cardId: string, discountPaise: number, actor: SessionPayload) {
  if (!mongoose.isObjectIdOrHexString(cardId) || !Number.isSafeInteger(discountPaise) || discountPaise < 0) {
    throw new WorkshopOperationError(400, 'INVALID_ESTIMATE', 'Enter a valid discount and job card');
  }
  if (await requireStorageMode() !== 'mongodb') throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Estimates require MongoDB');
  const settings = await getBusinessSettings();
  const token = crypto.randomBytes(32).toString('base64url');
  const data = await mongoose.connection.transaction(async session => {
    const card = await JobCardModel.findById(cardId).session(session);
    if (!card?.customerId || !card.vehicleId) {
      throw new WorkshopOperationError(409, 'CUSTOMER_REQUIRED', 'Link a customer and vehicle before preparing an estimate');
    }
    if (['completed', 'delivered'].includes(card.status)) throw new WorkshopOperationError(409, 'CARD_CLOSED', 'This job card is closed');
    const items = [
      ...card.items.map(item => ({
        description: item.description, quantity: item.quantity, unitPricePaise: item.unitPricePaise,
        isLabor: item.isLabor, customerSupplied: Boolean(item.customerSupplied), hours: item.hours || undefined,
      })),
      ...card.reservations.map(part => ({
        description: part.description, quantity: part.quantity, unitPricePaise: part.unitPricePaise,
        isLabor: false, customerSupplied: false,
      })),
    ];
    if (!items.length) throw new WorkshopOperationError(400, 'EMPTY_ESTIMATE', 'Add parts or labour before preparing an estimate');
    const subtotalPaise = items.reduce((total, item) => total + item.quantity * item.unitPricePaise, 0);
    if (discountPaise > subtotalPaise) throw new WorkshopOperationError(400, 'INVALID_DISCOUNT', 'Discount cannot exceed subtotal');
    if (!evaluateDiscountPolicy({ role: actor.role, subtotalPaise, discountPaise,
      managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
      managerMaxDiscountPercent: settings.managerMaxDiscountPercent }).allowed) {
      throw new WorkshopOperationError(403, 'DISCOUNT_LIMIT', 'Ask an Admin to publish an estimate above your discount limit');
    }
    const jobGstEnabled = typeof card.gstEnabled === 'boolean' ? card.gstEnabled : settings.gstEnabled;
    const gstRatePercent = jobGstEnabled ? settings.gstRatePercent : 0;
    const taxAmountPaise = Math.round((subtotalPaise - discountPaise) * gstRatePercent / 100);
    const estimate = await EstimateModel.findOneAndUpdate({ jobCardId: card._id }, {
      $set: { items, customerId: card.customerId, vehicleId: card.vehicleId, subtotalPaise,
        discountPaise, gstRatePercent, taxAmountPaise, totalAmountPaise: subtotalPaise - discountPaise + taxAmountPaise,
        status: 'sent', validUntil: new Date(Date.now() + 7 * 86400000), approvalDigest: approvalDigest(token) },
      $inc: { revision: 1 },
      $unset: { decisionSource: 1, decisionNote: 1, decidedAt: 1 },
      $setOnInsert: { estimateNumber: 'EST-' + card.jobCardNumber },
    }, { session, upsert: true, new: true });
    card.estimateRevision = estimate.revision;
    card.estimateStatus = 'sent';
    await card.save({ session });
    return repairEstimateDto(estimate);
  });
  await recordAuditLog({ actor, action: 'REPAIR_ESTIMATE_PUBLISHED', resourceType: 'Estimate',
    resourceId: data.estimateNumber, summary: 'Published revision ' + data.revision });
  return { estimate: data, token };
}

export async function decideRepairEstimate(params: {
  cardId?: string; revision?: number; token?: string; decision?: 'approved' | 'rejected';
  note?: string; actor?: SessionPayload;
}) {
  const byLink = typeof params.token === 'string';
  if (byLink ? !/^[A-Za-z0-9_-]{43}$/.test(params.token || '') :
    !params.cardId || !mongoose.isObjectIdOrHexString(params.cardId) || !Number.isSafeInteger(params.revision) ||
    !params.decision || !params.note || params.note.length > 500 || !params.actor) {
    throw new WorkshopOperationError(400, 'INVALID_APPROVAL', 'Enter a valid approval request');
  }
  if (await requireStorageMode() !== 'mongodb') throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Estimates require MongoDB');
  const filter = byLink
    ? { approvalDigest: approvalDigest(params.token!), validUntil: { $gt: new Date() } }
    : { jobCardId: params.cardId, revision: params.revision, validUntil: { $gt: new Date() } };
  if (!params.decision) {
    const estimate = await EstimateModel.findOne(filter).lean();
    if (!estimate) throw new WorkshopOperationError(404, 'LINK_UNAVAILABLE', 'This estimate link is unavailable or expired');
    return repairEstimateDto(estimate);
  }
  const result = await mongoose.connection.transaction(async session => {
    const estimate = await EstimateModel.findOne({ ...filter, status: 'sent' }).session(session);
    if (!estimate) throw new WorkshopOperationError(409, 'APPROVAL_UNAVAILABLE', 'This revision is no longer awaiting a decision');
    const card = await JobCardModel.findById(estimate.jobCardId).session(session);
    const revisionMatches = card && (card.estimateRevision === undefined || card.estimateRevision === estimate.revision);
    if (!card || !revisionMatches || card.estimateStatus !== 'sent' ||
        ['completed', 'delivered'].includes(card.status)) {
      throw new WorkshopOperationError(409, 'APPROVAL_UNAVAILABLE', 'This revision is no longer awaiting a decision');
    }
    estimate.status = params.decision!;
    estimate.decisionSource = byLink ? 'link' : 'in_person';
    estimate.decisionNote = params.note;
    estimate.decidedAt = new Date();
    card.estimateRevision = estimate.revision;
    card.estimateStatus = params.decision!;
    if (params.decision === 'rejected' && card.reservations.length > 0) {
      for (const part of card.reservations) {
        const stock = await InventoryItemModel.findById(part.inventoryItemId).session(session);
        if (stock) {
          stock.quantityReserved = Math.max(0, (stock.quantityReserved || 0) - part.quantity);
          await stock.save({ session });
        }
      }
      card.reservations = [];
    }
    await estimate.save({ session });
    await card.save({ session });
    return repairEstimateDto(estimate);
  });
  await recordAuditLog({ actor: params.actor || { userId: 'customer-self-service', email: 'customer-track@shreerammotors.in',
    fullName: 'Estimate Link Customer', role: 'SUPERVISOR' }, action: 'REPAIR_ESTIMATE_DECIDED',
    resourceType: 'Estimate', resourceId: result.estimateNumber,
    summary: 'Revision ' + result.revision + ' ' + result.status + ' via ' + (byLink ? 'customer link' : 'in person') });
  return result;
}

export async function updateJobCardPlan(id: string, action: Record<string, unknown>, actor: SessionPayload) {
  const kind = String(action.kind || '');
  if (!['reserve', 'issue', 'release', 'directPurchase', 'labor', 'editLabor', 'removeLabor', 'customerPart', 'toggleGst'].includes(kind)) {
    throw new WorkshopOperationError(400, 'INVALID_ACTION', 'Invalid planning action');
  }
  const stockAction = kind === 'reserve' || kind === 'issue' || kind === 'release' || kind === 'directPurchase';
  if (stockAction && !hasPermission(actor.role, PERMISSIONS.INVENTORY_CONSUME, actor.permissions)) {
    throw new WorkshopOperationError(403, 'FORBIDDEN', 'Stock issue permission required');
  }
  if (await requireStorageMode() !== 'mongodb') {
    throw new WorkshopOperationError(503, 'PERSISTENCE_REQUIRED', 'Job card planning requires MongoDB');
  }
  if (!mongoose.isObjectIdOrHexString(id)) throw new WorkshopOperationError(400, 'INVALID_ID', 'Invalid job card ID');

  const quantity = Number(action.quantity);
  const description = typeof action.description === 'string' ? action.description.trim() : '';
  const rawAmount = action.amountPaise !== undefined ? action.amountPaise : action.unitPricePaise;
  const amountPaise = Number(rawAmount);
  const hasHours = action.hours !== undefined && action.hours !== null && action.hours !== '';
  const hours = hasHours ? Number(action.hours) : undefined;
  const itemId = typeof action.itemId === 'string' ? action.itemId : '';
  if (kind === 'reserve' || kind === 'customerPart') {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) {
      throw new WorkshopOperationError(400, 'INVALID_QUANTITY', 'Enter a whole quantity from 1 to 10,000');
    }
  }
  if (kind === 'labor' || kind === 'editLabor' || kind === 'customerPart') {
    const descRes = validateMeaningfulText(action.description, {
      labelEn: 'Description',
      minLen: 2,
      maxLen: 200,
      minLetters: 1,
    });
    if (!descRes.valid) {
      throw new WorkshopOperationError(400, 'INVALID_DESCRIPTION', descRes.error || 'Enter a meaningful description');
    }
  }
  if (kind === 'labor' || kind === 'editLabor') {
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 0 || amountPaise > 100000000) {
      throw new WorkshopOperationError(400, 'INVALID_LABOR', 'Enter a valid nonnegative fixed labour amount');
    }
    if (hours !== undefined && (!Number.isFinite(hours) || hours <= 0 || hours > 999)) {
      throw new WorkshopOperationError(400, 'INVALID_LABOR', 'Enter valid working hours (greater than 0) or leave blank');
    }
  }
  if ((kind === 'editLabor' || kind === 'removeLabor') && !mongoose.isObjectIdOrHexString(itemId)) {
    throw new WorkshopOperationError(400, 'INVALID_ITEM', 'Select a valid labour entry');
  }

  const result = await mongoose.connection.transaction(async session => {
    const card = await JobCardModel.findById(id).session(session);
    if (!card) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Job card not found');
    if (card.invoiceId || (kind !== 'release' && ['completed', 'delivered'].includes(card.status))) {
      throw new WorkshopOperationError(409, 'CARD_CLOSED', 'This job card is closed');
    }
    if (kind === 'directPurchase') {
      const nameRes = validateMeaningfulText(action.name, { labelEn: 'Product name', minLen: 2, maxLen: 120, minLetters: 1 });
      const name = nameRes.value;
      const brand = typeof action.brand === 'string' ? action.brand.trim() : '';
      const partNumber = typeof action.partNumber === 'string' ? action.partNumber.trim().toUpperCase() : '';
      const barcode = typeof action.barcode === 'string' && action.barcode.trim()
        ? action.barcode.trim().toUpperCase()
        : undefined;
      const supplierRes = validateMeaningfulName(action.supplier, { labelEn: 'Supplier name', minLen: 2, maxLen: 120 });
      const supplier = supplierRes.value;
      const purchasePricePaise = Number(action.purchasePricePaise);
      const sellingPricePaise = Number(action.sellingPricePaise);
      const purchaseQty = Number(action.purchaseQuantity);
      const reserveQty = action.reserveQuantity !== undefined ? Number(action.reserveQuantity) : purchaseQty;
      const paymentStatus = action.paymentStatus === 'PAID' ? 'PAID' : 'CREDIT';
      const paymentMethod = action.paymentMethod === 'UPI' || action.paymentMethod === 'BANK' ? action.paymentMethod : 'CASH';
      const idempotencyKey = typeof action.idempotencyKey === 'string' ? action.idempotencyKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : '';
      const manualInv = typeof action.invoiceNumber === 'string' ? action.invoiceNumber.trim().toUpperCase() : '';
      const invoiceNumber = manualInv || (`JC-${card.jobCardNumber}-${idempotencyKey || crypto.randomUUID().slice(0, 8)}`).toUpperCase();

      if (!nameRes.valid || !partNumber || partNumber.length > 60 || !supplierRes.valid) {
        throw new WorkshopOperationError(400, 'INVALID_PURCHASE', nameRes.error || supplierRes.error || 'Enter valid product name, SKU, and supplier');
      }
      if (!Number.isSafeInteger(purchasePricePaise) || purchasePricePaise < 0 || purchasePricePaise > 100000000 ||
          !Number.isSafeInteger(sellingPricePaise) || sellingPricePaise < 0 || sellingPricePaise > 100000000) {
        throw new WorkshopOperationError(400, 'INVALID_PRICE', 'Enter valid nonnegative purchase and selling prices');
      }
      if (!Number.isSafeInteger(purchaseQty) || purchaseQty < 1 || purchaseQty > 100000 ||
          !Number.isSafeInteger(reserveQty) || reserveQty < 1 || reserveQty > purchaseQty) {
        throw new WorkshopOperationError(400, 'INVALID_QUANTITY', 'Reserve quantity must be between 1 and purchase quantity');
      }

      const supplierKey = supplier.toLowerCase();
      const existingPurchase = await SupplierPurchaseModel.findOne({ supplierKey, invoiceNumber }).session(session);
      if (existingPurchase) {
        if (!manualInv && idempotencyKey) {
          return mapJobCardDoc(card);
        }
        throw new WorkshopOperationError(409, 'DUPLICATE_PURCHASE', 'This supplier invoice number is already recorded');
      }

      const byBarcode = barcode ? await InventoryItemModel.findOne({ barcode }).session(session) : null;
      const bySku = await InventoryItemModel.findOne({ partNumber }).session(session);
      if (byBarcode && bySku && !byBarcode._id.equals(bySku._id)) {
        throw new WorkshopOperationError(409, 'DUPLICATE_BARCODE', 'This barcode is already registered to a different SKU');
      }
      if (byBarcode && !bySku && byBarcode.partNumber !== partNumber) {
        throw new WorkshopOperationError(409, 'DUPLICATE_BARCODE', `Barcode already belongs to SKU ${byBarcode.partNumber}`);
      }

      let product = bySku || byBarcode;
      if (!product) {
        const created = await InventoryItemModel.create([{
          partNumber,
          ...(barcode ? { barcode } : {}),
          name,
          category: brand || 'Spare Parts',
          description: brand ? `Brand: ${brand}` : undefined,
          unitPricePaise: sellingPricePaise,
          costPricePaise: purchasePricePaise,
          quantityInStock: 0,
          quantityReserved: 0,
          reorderLevel: 5,
          supplier,
        }], { session });
        product = created[0]!;
      } else {
        if (barcode && !product.barcode) product.barcode = barcode;
        product.unitPricePaise = sellingPricePaise;
        product.costPricePaise = purchasePricePaise;
        product.supplier = supplier;
      }

      product.quantityInStock += purchaseQty;
      product.quantityReserved = (product.quantityReserved || 0) + reserveQty;
      await product.save({ session });

      const now = new Date();
      const totalPaise = purchaseQty * purchasePricePaise;
      await SupplierPurchaseModel.create([{
        createdBy: actor.userId,
        receivedBy: actor.userId,
        receivedAt: now,
        supplier,
        supplierKey,
        invoiceNumber,
        invoiceDate: now.toISOString().slice(0, 10),
        totalPaise,
        lines: [{
          inventoryId: product._id,
          sku: product.partNumber,
          name: product.name,
          quantity: purchaseQty,
          ratePaise: purchasePricePaise,
          gstPercent: 0,
        }],
        payments: paymentStatus === 'PAID' && totalPaise > 0
          ? [{
              reference: `PAY-${invoiceNumber}`,
              amountPaise: totalPaise,
              method: paymentMethod,
              recordedAt: now,
              actorId: actor.userId,
            }]
          : [],
      }], { session });

      await StockMovementModel.create([{
        inventoryId: product._id,
        sku: product.partNumber,
        name: product.name,
        kind: 'PURCHASE_RECEIPT',
        quantityChange: purchaseQty,
        onHandAfter: product.quantityInStock,
        reference: `${supplier} / ${invoiceNumber} (${card.jobCardNumber})`,
        actorId: actor.userId,
      }], { session });

      const existingRes = card.reservations.find(p => p.inventoryItemId.equals(product!._id));
      const nextResQty = (existingRes?.quantity || 0) + reserveQty;
      const planned = {
        revision: crypto.randomUUID(),
        inventoryItemId: product._id,
        partNumber: product.partNumber,
        description: product.name,
        quantity: nextResQty,
        unitPricePaise: product.unitPricePaise,
      };
      card.reservations = [...card.reservations.filter(p => !p.inventoryItemId.equals(product!._id)), planned];
    } else if (stockAction) {
      const inventoryId = action.inventoryId;
      if (typeof inventoryId !== 'string' || !mongoose.isObjectIdOrHexString(inventoryId)) {
        throw new WorkshopOperationError(400, 'INVALID_PART', 'Select an inventory item');
      }
      const stock = await InventoryItemModel.findById(inventoryId).session(session);
      if (!stock) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Inventory item not found');
      const reservation = card.reservations.find(part => part.inventoryItemId.equals(stock._id));
      const reserved = stock.quantityReserved || 0;
      if (kind === 'reserve') {
        const increase = quantity - (reservation?.quantity || 0);
        if (increase > stock.quantityInStock - reserved) {
          throw new WorkshopOperationError(409, 'OUT_OF_STOCK', 'Insufficient unreserved stock');
        }
        if (increase === 0) return mapJobCardDoc(card);
        const planned = { revision: crypto.randomUUID(), inventoryItemId: stock._id,
          partNumber: stock.partNumber, description: stock.name, quantity, unitPricePaise: stock.unitPricePaise };
        card.reservations = [...card.reservations.filter(part => part !== reservation), planned];
        stock.quantityReserved = reserved + increase;
      } else {
        if (!reservation || reservation.revision !== action.revision) {
          throw new WorkshopOperationError(409, 'PLAN_CHANGED', 'Reservation changed. Reload the job card and retry.');
        }
        if (reserved < reservation.quantity || stock.quantityInStock < reservation.quantity) {
          throw new WorkshopOperationError(409, 'STOCK_CONFLICT', 'Stock no longer covers this reservation');
        }
        stock.quantityReserved = reserved - reservation.quantity;
        card.reservations = card.reservations.filter(part => part !== reservation);
        if (kind === 'issue') {
          const approved = card.estimateRevision && card.estimateStatus === 'approved' &&
            await EstimateModel.exists({ jobCardId: card._id, revision: card.estimateRevision, status: 'approved' }).session(session);
          if (!approved) throw new WorkshopOperationError(409, 'APPROVAL_REQUIRED', 'Approve the current estimate before issuing parts');
          stock.quantityInStock -= reservation.quantity;
          card.items.push({
            inventoryItemId: stock._id, partNumber: reservation.partNumber, description: reservation.description,
            quantity: reservation.quantity, unitPricePaise: reservation.unitPricePaise,
            costPricePaise: stock.costPricePaise, isLabor: false,
          });
        }
      }
      await stock.save({ session });
      if (kind === 'issue' && reservation) {
        await StockMovementModel.create([{
          inventoryId: stock._id, sku: stock.partNumber, name: stock.name, kind: 'ISSUE',
          quantityChange: -reservation.quantity, onHandAfter: stock.quantityInStock,
          reference: card.jobCardNumber, actorId: actor.userId,
        }], { session });
      }
    } else if (kind === 'toggleGst') {
      card.gstEnabled = Boolean(action.gstEnabled);
    } else if (kind === 'editLabor') {
      const target = card.items.find(
        item => item.isLabor && (item as { _id?: { toString(): string } })._id?.toString() === itemId,
      );
      if (!target) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Labour entry not found');
      target.description = description;
      target.quantity = 1;
      target.hours = hours;
      target.unitPricePaise = amountPaise;
    } else if (kind === 'removeLabor') {
      const beforeLen = card.items.length;
      card.items = card.items.filter(
        item => !(item.isLabor && (item as { _id?: { toString(): string } })._id?.toString() === itemId),
      );
      if (card.items.length === beforeLen) {
        throw new WorkshopOperationError(404, 'NOT_FOUND', 'Labour entry not found');
      }
    } else {
      const isLabor = kind === 'labor';
      card.items.push({
        description, isLabor, customerSupplied: !isLabor, quantity: isLabor ? 1 : quantity,
        hours: isLabor ? hours : undefined, unitPricePaise: isLabor ? amountPaise : 0,
      });
    }
    if (kind !== 'issue' && card.estimateRevision) {
      await EstimateModel.updateOne({ jobCardId: card._id, revision: card.estimateRevision },
        { $set: { status: 'draft' }, $unset: { approvalDigest: 1 } }, { session });
      card.estimateStatus = 'none';
    }
    await card.save({ session });
    return mapJobCardDoc(card);
  });
  await recordAuditLog({ actor, action: 'JOB_CARD_PLAN_UPDATED', resourceType: 'JobCard',
    resourceId: result.cardNumber, summary: 'Job card planning action: ' + kind });
  return result;
}

export async function updateDashboardJobCard(
  body: Record<string, unknown>,
  actor: SessionPayload,
): Promise<WorkshopJobCardDto> {
  const id = typeof body.id === 'string' ? body.id : '';
  if ('estimateStatus' in body || 'consumePart' in body) {
    throw new WorkshopOperationError(409, 'USE_JOB_CARD_PLAN', 'Use the job card estimate and approved reservations to record decisions or issue stock');
  }
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { jobCardNumber: id.toUpperCase() };
    const jc = await JobCardModel.findOne(filter);
    if (!jc) {
      throw new WorkshopOperationError(404, 'NOT_FOUND', 'Job card not found');
    }

    const updatesSummary: string[] = [];

    if (typeof body.status === 'string') {
      const nextUiStatus = body.status.toUpperCase() as WorkshopJobCardDto['status'];
      if (!(nextUiStatus in JOB_STATUS_UI_TO_DB)) {
        throw new WorkshopOperationError(400, 'VALIDATION_FAILED', 'Invalid job card status');
      }
      const finishing = nextUiStatus === 'COMPLETED' || nextUiStatus === 'READY_FOR_DELIVERY';
      if (jc.invoiceId && nextUiStatus !== 'COMPLETED' && JOB_STATUS_UI_TO_DB[nextUiStatus] !== jc.status) {
        throw new WorkshopOperationError(409, 'CARD_INVOICED', 'An invoiced job card cannot return to workshop stages');
      }
      if (nextUiStatus !== 'COMPLETED' && JOB_STATUS_UI_TO_DB[nextUiStatus] !== jc.status) {
        jc.$where = { invoiceId: null };
      }
      if (!finishing && jc.qualityCheckedAt) jc.qualityCheckedAt = undefined;
      if (finishing) {
        if (!jc.qualityCheckedAt && jc.status !== 'quality_check') {
          throw new WorkshopOperationError(409, 'QUALITY_CHECK_REQUIRED', 'Complete quality check before marking the vehicle ready or delivered');
        }
        jc.qualityCheckedAt ||= new Date();
        if (jc.reservations.length) throw new WorkshopOperationError(409, 'PARTS_RESERVED', 'Issue or release reserved parts before closing this job card');
        jc.$where = { ...jc.$where, 'reservations.0': { $exists: false } };
      }
      jc.status = JOB_STATUS_UI_TO_DB[nextUiStatus];
      if (nextUiStatus === 'COMPLETED') {
        if (jc.odometerOut === null || jc.odometerOut === undefined) {
          jc.odometerOut = (jc.odometerIn || 0) + 4;
        }
        jc.actualCompletion = new Date();
      }
      updatesSummary.push(`status -> ${nextUiStatus}`);
    }

    if (typeof body.assignedMechanicName === 'string') {
      if (!hasPermission(actor.role, PERMISSIONS.MECHANICS_ASSIGN, actor.permissions)) {
        throw new WorkshopOperationError(403, 'FORBIDDEN', 'Missing permission: mechanics:assign');
      }
      jc.assignedMechanicName = body.assignedMechanicName.trim() || undefined;
      updatesSummary.push(`mechanic -> ${jc.assignedMechanicName || 'Unassigned'}`);
    }

    if (typeof body.bayNumber === 'string' && body.bayNumber.trim()) {
      jc.bayNumber = body.bayNumber.trim();
      updatesSummary.push(`bay -> ${jc.bayNumber}`);
    }

    if (typeof body.diagnosisNotes === 'string') {
      jc.diagnosisNotes = body.diagnosisNotes.trim();
      updatesSummary.push('diagnosis updated');
    }

    await jc.save();
    if (body.status === 'COMPLETED' || (typeof body.status === 'string' && body.status.toUpperCase() === 'COMPLETED')) {
        if (jc.vehicleId) {
          await VehicleModel.findByIdAndUpdate(jc.vehicleId, {
            $set: {
              lastServiceDate: new Date(),
              ...(jc.odometerOut ? { odometerKm: jc.odometerOut } : {}),
            },
          });
        }
        if (jc.bookingId) {
          await BookingModel.findByIdAndUpdate(jc.bookingId, { $set: { status: 'completed' } });
        }
    }

    await recordAuditLog({
      actor,
      action: 'JOB_CARD_UPDATED',
      resourceType: 'JobCard',
      resourceId: jc.jobCardNumber,
      summary: `Updated ${jc.jobCardNumber}: ${updatesSummary.join(', ') || 'details saved'}.`,
    });

    const populated = await JobCardModel.findById(jc._id)
      .populate('customerId', 'fullName phone')
      .populate('vehicleId', 'registrationNumber make model year')
      .lean();
    return mapJobCardDoc(populated || jc);
  }

  // Demo mode handler
  const store = getDemoStore();
  const jc = store.jobCards.find((j) => j.id === id);
  if (!jc) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Job card not found');
  }

  const updatesSummary: string[] = [];

  if (typeof body.status === 'string') {
    const nextStatus = body.status.toUpperCase() as WorkshopJobCardDto['status'];
    if (!(nextStatus in JOB_STATUS_UI_TO_DB)) {
      throw new WorkshopOperationError(400, 'VALIDATION_FAILED', 'Invalid job card status');
    }
    jc.status = nextStatus;
    if (nextStatus === 'COMPLETED' && jc.odometerOut === null) {
      jc.odometerOut = jc.odometerIn + 4;
    }
    updatesSummary.push(`status -> ${nextStatus}`);
  }

  if (typeof body.assignedMechanicName === 'string') {
    if (!hasPermission(actor.role, PERMISSIONS.MECHANICS_ASSIGN, actor.permissions)) {
      throw new WorkshopOperationError(403, 'FORBIDDEN', 'Missing permission: mechanics:assign');
    }
    jc.assignedMechanicName = body.assignedMechanicName.trim() || undefined;
    updatesSummary.push(`mechanic -> ${jc.assignedMechanicName || 'Unassigned'}`);
  }

  if (typeof body.bayNumber === 'string' && body.bayNumber.trim()) {
    jc.bayNumber = body.bayNumber.trim();
    updatesSummary.push(`bay -> ${jc.bayNumber}`);
  }

  if (typeof body.diagnosisNotes === 'string') {
    jc.diagnosisNotes = body.diagnosisNotes.trim();
    updatesSummary.push('diagnosis updated');
  }

  await recordAuditLog({
    actor,
    action: 'JOB_CARD_UPDATED',
    resourceType: 'JobCard',
    resourceId: jc.cardNumber,
    summary: `Updated ${jc.cardNumber}: ${updatesSummary.join(', ') || 'details saved'}.`,
  });

  return jc;
}

// ── INVENTORY ───────────────────────────────────────────────

export async function listDashboardInventory(
  query: string,
  role: UserRole,
  pagination?: PaginationParams,
): Promise<PaginatedResult<InventoryItemDto>> {
  const mode = await requireStorageMode();
  const q = query.trim();
  const { page, limit, skip } = normalizePagination(pagination);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (q) {
      const safe = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { partNumber: { $regex: safe, $options: 'i' } },
        { category: { $regex: safe, $options: 'i' } },
        { barcode: q.toUpperCase() },
      ];
    }
    const [docs, total] = await Promise.all([
      InventoryItemModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      InventoryItemModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    const items = docs.map((doc) => redactInventoryForRole(mapInventoryDoc(doc), role));
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  const qLower = q.toLowerCase();
  const filtered = getDemoStore().inventory.filter((item) => {
    if (!qLower) return true;
    return (
      item.name.toLowerCase().includes(qLower) ||
      item.partNumber.toLowerCase().includes(qLower) ||
      item.barcode?.toLowerCase() === qLower ||
      item.category.toLowerCase().includes(qLower)
    );
  });
  return paginateArray(
    filtered.map((item) => redactInventoryForRole(item, role)),
    page,
    limit,
  );
}

export async function createDashboardInventoryItem(
  input: {
    barcode?: string;
    partNumber: string;
    name: string;
    category: string;
    quantityInStock: number;
    reorderLevel: number;
    unitPricePaise: number;
    costPricePaise: number;
    supplier: string;
    shelfLocation: string;
  },
  actor: SessionPayload,
): Promise<InventoryItemDto> {
  const mode = await requireStorageMode();

  if (input.quantityInStock !== 0) throw new WorkshopOperationError(409, 'RECEIPT_REQUIRED', 'Register the product at zero stock, then confirm a purchase receipt');
  if (mode === 'mongodb') {
    await connectToDatabase();
    await InventoryItemModel.init();
    if (input.barcode && await InventoryItemModel.exists({ barcode: input.barcode.toUpperCase() })) {
      throw new WorkshopOperationError(409, 'DUPLICATE_BARCODE', 'Barcode already belongs to a product');
    }
    const existing = await InventoryItemModel.findOne({ partNumber: input.partNumber });
    if (existing) {
      throw new WorkshopOperationError(409, 'DUPLICATE_SKU', 'Part number already exists');
    }
    const createdDoc = await InventoryItemModel.create({
      barcode: input.barcode || undefined,
      partNumber: input.partNumber,
      name: input.name,
      category: input.category,
      quantityInStock: input.quantityInStock,
      reorderLevel: input.reorderLevel,
      unitPricePaise: input.unitPricePaise,
      costPricePaise: input.costPricePaise,
      supplier: input.supplier,
      shelfLocation: input.shelfLocation,
      stockLevel: computeStockLevelLower(input.quantityInStock, input.reorderLevel),
    });

    await recordAuditLog({
      actor,
      action: 'INVENTORY_SKU_CREATED',
      resourceType: 'InventoryItem',
      resourceId: createdDoc.partNumber,
      summary: `Added SKU ${createdDoc.partNumber} (${createdDoc.name}), qty ${createdDoc.quantityInStock}.`,
    });

    return redactInventoryForRole(mapInventoryDoc(createdDoc), actor.role);
  }

  const store = getDemoStore();
  if (store.inventory.some((i) => i.partNumber === input.partNumber)) {
    throw new WorkshopOperationError(409, 'DUPLICATE_SKU', 'Part number already exists');
  }

  const created: WorkshopInventoryRecord = {
    id: `inv-${Date.now()}`,
    barcode: input.barcode || undefined,
    partNumber: input.partNumber,
    name: input.name,
    category: input.category as WorkshopInventoryRecord['category'],
    quantityInStock: input.quantityInStock,
    reorderLevel: input.reorderLevel,
    unitPricePaise: input.unitPricePaise,
    costPricePaise: input.costPricePaise,
    supplier: input.supplier,
    shelfLocation: input.shelfLocation,
    stockLevel: computeStockLevelUpper(input.quantityInStock, input.reorderLevel),
  };

  store.inventory.unshift(created);

  await recordAuditLog({
    actor,
    action: 'INVENTORY_SKU_CREATED',
    resourceType: 'InventoryItem',
    resourceId: created.partNumber,
    summary: `Added SKU ${created.partNumber} (${created.name}), qty ${created.quantityInStock}.`,
  });

  return redactInventoryForRole(created, actor.role);
}

export async function consumeDashboardInventoryItem(
  input: { id: string; quantity: number; jobCardNumber: string },
  actor: SessionPayload,
): Promise<InventoryItemDto> {
  if (!hasPermission(actor.role, PERMISSIONS.JOB_CARDS_MANAGE, actor.permissions)) {
    throw new WorkshopOperationError(403, 'FORBIDDEN', 'Job card permission required');
  }
  if (await requireStorageMode() !== 'mongodb') {
    throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Approved parts issue requires MongoDB');
  }
  const card = await JobCardModel.findOne({ jobCardNumber: input.jobCardNumber.toUpperCase() }).lean();
  const part = card?.reservations?.find(line => line.inventoryItemId.toString() === input.id ||
    line.partNumber === input.id.toUpperCase());
  if (!card || !part || part.quantity !== input.quantity) {
    throw new WorkshopOperationError(409, 'RESERVATION_REQUIRED', 'Issue the full approved reservation from the job card');
  }
  await updateJobCardPlan(card._id.toString(), { kind: 'issue', inventoryId: part.inventoryItemId.toString(),
    revision: part.revision }, actor);
  const updated = await InventoryItemModel.findById(part.inventoryItemId).lean();
  if (!updated) throw new WorkshopOperationError(404, 'NOT_FOUND', 'Part not found');
  return redactInventoryForRole(mapInventoryDoc(updated), actor.role);
}

export async function updateDashboardInventoryItem(
  input: {
    id: string;
    costPricePaise?: number;
    unitPricePaise?: number;
  },
  actor: SessionPayload,
): Promise<InventoryItemDto> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter = mongoose.Types.ObjectId.isValid(input.id)
      ? { _id: input.id }
      : { partNumber: input.id.toUpperCase() };
    const item = await InventoryItemModel.findOne(filter);
    if (!item) {
      throw new WorkshopOperationError(404, 'NOT_FOUND', 'Part not found');
    }

    if (typeof input.costPricePaise === 'number' && input.costPricePaise >= 0) {
      item.costPricePaise = Math.round(input.costPricePaise);
    }
    if (typeof input.unitPricePaise === 'number' && input.unitPricePaise >= 0) {
      item.unitPricePaise = Math.round(input.unitPricePaise);
    }

    await item.save();

    await recordAuditLog({
      actor,
      action: 'INVENTORY_UPDATED_BY_ADMIN',
      resourceType: 'InventoryItem',
      resourceId: item.partNumber,
      summary: `Admin updated pricing/stock for ${item.partNumber} (Qty: ${item.quantityInStock}).`,
    });

    return redactInventoryForRole(mapInventoryDoc(item), actor.role);
  }

  const item = getDemoStore().inventory.find((i) => i.id === input.id);
  if (!item) {
    throw new WorkshopOperationError(404, 'NOT_FOUND', 'Part not found');
  }

  if (typeof input.costPricePaise === 'number' && input.costPricePaise >= 0) {
    item.costPricePaise = Math.round(input.costPricePaise);
  }
  if (typeof input.unitPricePaise === 'number' && input.unitPricePaise >= 0) {
    item.unitPricePaise = Math.round(input.unitPricePaise);
  }
  item.stockLevel = computeStockLevelUpper(item.quantityInStock, item.reorderLevel);

  await recordAuditLog({
    actor,
    action: 'INVENTORY_UPDATED_BY_ADMIN',
    resourceType: 'InventoryItem',
    resourceId: item.partNumber,
    summary: `Admin updated pricing/stock for ${item.partNumber} (Qty: ${item.quantityInStock}).`,
  });

  return redactInventoryForRole(item, actor.role);
}

// ── INVOICES ────────────────────────────────────────────────

function recalculateInvoiceTotals(params: {
  subtotalPaise: number;
  discountPaise: number;
  gstEnabled: boolean;
  gstRatePercent: number;
}) {
  const safeDiscount = Math.min(
    params.subtotalPaise,
    Math.max(0, Math.round(params.discountPaise)),
  );
  const taxable = Math.max(0, params.subtotalPaise - safeDiscount);
  const gstPaise = params.gstEnabled
    ? Math.round(taxable * (params.gstRatePercent / 100))
    : 0;
  return {
    discountPaise: safeDiscount,
    gstPaise,
    totalAmountPaise: taxable + gstPaise,
  };
}

export async function listDashboardInvoices(
  statusFilter?: string,
  pagination?: PaginationParams,
) {
  const mode = await requireStorageMode();
  const settings = await getBusinessSettings();
  const filterKey = statusFilter?.toUpperCase();
  const { page, limit, skip } = normalizePagination(pagination);

  let paged: PaginatedResult<WorkshopInvoiceDto>;
  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (filterKey === 'PENDING_DISCOUNT') {
      filter.discountApprovalStatus = 'pending';
    } else if (filterKey && filterKey !== 'ALL' && filterKey in INVOICE_UI_TO_DB) {
      filter.status = INVOICE_UI_TO_DB[filterKey as WorkshopInvoiceDto['status']];
    }
    const [docs, total] = await Promise.all([
      InvoiceModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      InvoiceModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    const items = docs.map(mapInvoiceDoc);
    paged = {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  } else {
    const filtered = getDemoStore().invoices.filter((inv) => {
      if (filterKey === 'PENDING_DISCOUNT') {
        return inv.discountApprovalStatus === 'pending';
      }
      if (filterKey && filterKey !== 'ALL' && inv.status !== filterKey) {
        return false;
      }
      return true;
    });
    paged = paginateArray(filtered, page, limit);
  }

  return {
    ...paged,
    discountPolicy: {
      managerMaxDiscountPercent: settings.managerMaxDiscountPercent,
      managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
      gstEnabled: settings.gstEnabled,
      gstRatePercent: settings.gstRatePercent,
    },
  };
}

function configuredGstin(value: string) {
  const gstin = (value || '').trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return '';
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let sum = 0;
  for (let index = 0; index < 14; index++) {
    const product = digits.indexOf(gstin[index]!) * (index % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return digits[(36 - sum % 36) % 36] === gstin[14] ? gstin : '';
}

async function nextInvoiceNumber(settings: IBusinessSettings, session: mongoose.ClientSession) {
  const prefix = settings.invoicePrefix.trim().toUpperCase();
  if (!/^[A-Z0-9/-]{1,13}$/.test(prefix)) {
    throw new WorkshopOperationError(409, 'INVALID_INVOICE_PREFIX', 'Configure an invoice prefix with up to 13 letters, digits, dashes or slashes');
  }
  let floor = 89;
  if (settings.billingSerial === undefined) {
    const previous = await InvoiceModel.find({ invoiceNumber: { $regex: '^' + escapeRegex(prefix) + '[0-9]+$' } })
      .select('invoiceNumber').session(session).lean();
    for (const invoice of previous) floor = Math.max(floor, Number(invoice.invoiceNumber.slice(prefix.length)));
  }
  if (settings.billingSerial === undefined) {
    await BusinessSettingsModel.updateOne({ key: 'default' }, { $set: { billingSerial: floor } }, { session });
  }
  const next = await BusinessSettingsModel.findOneAndUpdate({ key: 'default' },
    { $inc: { billingSerial: 1 } }, { session, new: true });
  const number = prefix + String(next?.billingSerial).padStart(3, '0');
  if (!next || number.length > 16) throw new WorkshopOperationError(409, 'SERIES_EXHAUSTED', 'Configure an available invoice series');
  return number;
}

export async function listInvoiceJobCards() {
  if (await requireStorageMode() !== 'mongodb') return [];
  const cards = await JobCardModel.find({ qualityCheckedAt: { $exists: true }, estimateStatus: 'approved',
    status: { $in: ['completed', 'delivered'] }, $or: [{ invoiceId: { $exists: false } }, { invoiceId: null }],
    'reservations.0': { $exists: false } })
    .select('jobCardNumber customerName registrationNumber').sort({ updatedAt: -1 }).limit(100).lean();
  return cards.map(card => ({ jobCardNumber: card.jobCardNumber, customerName: card.customerName,
    registrationNumber: card.registrationNumber }));
}

function counterKey(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/i.test(value)) {
    throw new WorkshopOperationError(400, 'INVALID_REQUEST_ID', 'Invalid counter request ID');
  }
  return value.toLowerCase();
}

function counterText(value: unknown, max: number) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || value.trim().length > max) {
    throw new WorkshopOperationError(400, 'INVALID_COUNTER_INPUT', 'A counter sale field is invalid or too long');
  }
  return value.trim();
}

function counterMoney(value: unknown) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new WorkshopOperationError(400, 'INVALID_AMOUNT', 'Enter a valid nonnegative amount');
  }
  return value;
}

function counterHash(value: object) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export async function createCounterSale(input: Record<string, unknown>, actor: SessionPayload) {
  if (await requireStorageMode() !== 'mongodb') throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Counter sales require MongoDB');
  const key = counterKey(input.requestKey);
  const rawCustomerName = counterText(input.customerName, 100);
  const custNameRes = rawCustomerName
    ? validateMeaningfulName(rawCustomerName, { labelEn: 'Customer name', minLen: 2, maxLen: 100 })
    : { valid: true, value: '' };
  if (!custNameRes.valid) throw new WorkshopOperationError(400, 'INVALID_CUSTOMER', custNameRes.error || 'Enter a valid customer name');
  const customerName = custNameRes.value;
  const rawPhone = counterText(input.customerPhone, 25);
  const customerPhone = normalizePhone10(rawPhone);
  if (rawPhone && !customerPhone) throw new WorkshopOperationError(400, 'INVALID_PHONE', 'Enter a valid customer mobile number');
  const discountPaise = counterMoney(input.discountPaise);
  const paidAmountPaise = counterMoney(input.paidAmountPaise);
  const expectedTotalPaise = counterMoney(input.expectedTotalPaise);
  const method = input.method;
  const credit = input.creditAuthorized === true;
  const paymentReference = counterText(input.reference, 100).toUpperCase();
  if ((method !== 'CASH' && method !== 'UPI') || (paidAmountPaise > 0 && method === 'UPI' && !paymentReference)) {
    throw new WorkshopOperationError(400, 'INVALID_TENDER', 'Choose cash or UPI and enter the UPI transaction reference');
  }
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 50) {
    throw new WorkshopOperationError(400, 'INVALID_CART', 'Add 1–50 products to the cart');
  }
  const lines = input.lines.map((line: Record<string, unknown> | null) => {
    const id = counterText(line?.id, 24).toLowerCase();
    const quantity = counterMoney(line?.quantity);
    if (!mongoose.isObjectIdOrHexString(id) || quantity < 1 || quantity > 10000) {
      throw new WorkshopOperationError(400, 'INVALID_LINE', 'Select a product and a whole quantity from 1 to 10,000');
    }
    return { id, quantity };
  }).sort((a, b) => a.id.localeCompare(b.id));
  if (new Set(lines.map(line => line.id)).size !== lines.length) {
    throw new WorkshopOperationError(400, 'DUPLICATE_PRODUCT', 'Combine quantities for each product in one cart line');
  }
  const hash = counterHash({ actor: actor.userId, customerName, customerPhone, discountPaise, paidAmountPaise,
    expectedTotalPaise, method, credit, paymentReference, lines });
  await InvoiceModel.init();
  await getBusinessSettings();

  function replay(invoice: IInvoice & { _id: mongoose.Types.ObjectId }) {
    if (invoice.counterRequestHash !== hash) {
      throw new WorkshopOperationError(409, 'REQUEST_CHANGED', 'This checkout was already completed with different details. Check the invoice list.');
    }
    return { invoice: mapInvoiceDoc(invoice), replayed: true };
  }

  const create = () => mongoose.connection.transaction(async session => {
    const existing = await InvoiceModel.findOne({ counterRequestKey: key }).session(session);
    if (existing) return replay(existing);
    const settings = await BusinessSettingsModel.findOne({ key: 'default' }).session(session).lean();
    if (!settings) throw new WorkshopOperationError(409, 'SETTINGS_REQUIRED', 'Business settings are missing');
    const gstin = configuredGstin(settings.gstin);
    if (settings.gstEnabled && !gstin) {
      throw new WorkshopOperationError(409, 'GSTIN_REQUIRED', 'Configure a valid workshop GSTIN before completing taxable counter sales');
    }
    const products = await InventoryItemModel.find({ _id: { $in: lines.map(line => line.id) } }).session(session);
    const byId = new Map(products.map(product => [product._id.toString(), product]));
    const cart = lines.map(line => {
      const product = byId.get(line.id);
      if (!product || !Number.isSafeInteger(product.unitPricePaise) || product.unitPricePaise < 0 || product.unitPricePaise > 100000000) {
        throw new WorkshopOperationError(409, 'PRODUCT_UNAVAILABLE', 'A product or its selling price is unavailable');
      }
      if (product.quantityInStock - (product.quantityReserved || 0) < line.quantity) {
        throw new WorkshopOperationError(409, 'INSUFFICIENT_AVAILABLE_STOCK', 'Insufficient unreserved stock for ' + product.partNumber);
      }
      return { product, quantity: line.quantity, subtotal: line.quantity * product.unitPricePaise };
    });
    const subtotalPaise = cart.reduce((sum, line) => sum + line.subtotal, 0);
    if (discountPaise > subtotalPaise) throw new WorkshopOperationError(400, 'INVALID_DISCOUNT', 'Discount exceeds the subtotal');
    if (!evaluateDiscountPolicy({ role: actor.role, subtotalPaise, discountPaise,
      managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
      managerMaxDiscountPercent: settings.managerMaxDiscountPercent }).allowed) {
      throw new WorkshopOperationError(403, 'DISCOUNT_LIMIT', 'Ask an Admin to complete this discount');
    }
    const rate = settings.gstEnabled ? settings.gstRatePercent : 0;
    const totals = recalculateInvoiceTotals({ subtotalPaise, discountPaise,
      gstEnabled: settings.gstEnabled, gstRatePercent: rate });
    if (expectedTotalPaise !== totals.totalAmountPaise) {
      throw new WorkshopOperationError(409, 'TOTAL_CHANGED', 'The total changed. Reload the catalogue and review the amount before checkout');
    }
    if (paidAmountPaise > totals.totalAmountPaise) {
      throw new WorkshopOperationError(400, 'OVERPAYMENT', 'Payment exceeds the sale total');
    }
    const outstanding = totals.totalAmountPaise - paidAmountPaise;
    if (outstanding > 0 && (!credit || actor.role !== 'OWNER')) {
      throw new WorkshopOperationError(403, 'CREDIT_APPROVAL_REQUIRED', 'An Admin must authorize an unpaid balance');
    }
    if (outstanding > 0 && !customerPhone) {
      throw new WorkshopOperationError(400, 'CUSTOMER_REQUIRED', 'A customer mobile number is required for credit sales');
    }
    let customer = customerPhone ? await CustomerModel.findOne({ phone: customerPhone }).session(session) : null;
    if (outstanding > 0 && customer?.status === 'INACTIVE') {
      throw new WorkshopOperationError(409, 'CUSTOMER_INACTIVE', 'This customer is inactive and cannot take credit');
    }
    if (!customer && customerPhone && customerName && hasPermission(actor.role, PERMISSIONS.CUSTOMERS_MANAGE, actor.permissions)) {
      const [created] = await CustomerModel.create([{ fullName: customerName, phone: customerPhone }], { session });
      customer = created!;
    }
    if (outstanding > 0 && !customer) {
      throw new WorkshopOperationError(400, 'CUSTOMER_REQUIRED', 'Enter the name of the new credit customer');
    }
    const transactionRef = paymentReference || 'POS-' + key.toUpperCase();
    if (paidAmountPaise > 0 && method === 'UPI' && await PaymentModel.exists({
      paymentMethod: 'upi', transactionRef, status: { $in: ['paid', 'partial'] },
    }).session(session)) {
      throw new WorkshopOperationError(409, 'DUPLICATE_PAYMENT', 'That UPI reference already records a payment');
    }
    const invoiceNumber = await nextInvoiceNumber(settings, session);
    let grossSoFar = 0;
    let discountSoFar = 0;
    let taxableSoFar = 0;
    let taxSoFar = 0;
    const items = cart.map(({ product, quantity, subtotal }) => {
      grossSoFar += subtotal;
      const cumulativeDiscount = roundProportion(discountPaise, grossSoFar, subtotalPaise);
      const lineDiscount = cumulativeDiscount - discountSoFar;
      discountSoFar = cumulativeDiscount;
      taxableSoFar += subtotal - lineDiscount;
      const cumulativeTax = roundProportion(totals.gstPaise, taxableSoFar, subtotalPaise - discountPaise);
      const lineTax = cumulativeTax - taxSoFar;
      taxSoFar = cumulativeTax;
      return { inventoryId: product._id, description: product.name, sku: product.partNumber, quantity,
        unitPricePaise: product.unitPricePaise, costPricePaise: product.costPricePaise,
        discountPaise: lineDiscount, gstPaise: lineTax, returnedQuantity: 0, isLabor: false };
    });
    const now = new Date();
    const [invoice] = await InvoiceModel.create([{
      invoiceNumber, saleSource: 'counter', counterRequestKey: key, counterRequestHash: hash,
      customerId: customer?._id, customerName: customer?.fullName || customerName || 'Counter customer', customerPhone,
      creditAuthorizedBy: outstanding ? actor.userId : undefined, creditAmountPaise: 0,
      issueDate: now.toISOString().slice(0, 10), dueDate: now, items, subtotalPaise,
      taxAmountPaise: totals.gstPaise, discountAmountPaise: discountPaise, totalAmountPaise: totals.totalAmountPaise,
      paidAmountPaise, status: outstanding ? 'issued' : 'paid', gstEnabled: settings.gstEnabled, gstRatePercent: rate, gstin,
      workshopName: settings.workshopName, workshopAddress: settings.address, invoiceTerms: settings.invoiceTerms,
    }], { session });
    for (const { product, quantity } of cart) {
      product.quantityInStock -= quantity;
      await product.save({ session });
      await StockMovementModel.create([{
        inventoryId: product._id, sku: product.partNumber, name: product.name, kind: 'COUNTER_SALE',
        quantityChange: -quantity, onHandAfter: product.quantityInStock, reference: invoiceNumber, actorId: actor.userId,
      }], { session });
    }
    if (paidAmountPaise) {
      await writeInvoicePayment(invoice!, paidAmountPaise, method, transactionRef, 'paid', actor, session);
    }
    return { invoice: mapInvoiceDoc(invoice!), replayed: false };
  });

  let result;
  try { result = await create(); }
  catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
    const existing = await InvoiceModel.findOne({ counterRequestKey: key });
    if (!existing) throw error;
    result = replay(existing);
  }
  if (!result.replayed) await recordAuditLog({ actor, action: 'COUNTER_SALE_CREATED', resourceType: 'Invoice',
    resourceId: result.invoice.invoiceNumber, summary: 'Counter sale posted to billing and stock history' });
  return result;
}

export async function returnCounterItem(input: Record<string, unknown>, actor: SessionPayload) {
  if (actor.role !== 'OWNER') throw new WorkshopOperationError(403, 'FORBIDDEN', 'An Admin must record counter returns');
  if (await requireStorageMode() !== 'mongodb') throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Counter returns require MongoDB');
  const key = counterKey(input.requestKey);
  const invoiceId = counterText(input.id, 24);
  const itemId = counterText(input.itemId, 24);
  const quantity = counterMoney(input.quantity);
  const reasonRes = validateMeaningfulText(input.reason, { labelEn: 'Return reason', minLen: 2, maxLen: 300, minLetters: 1 });
  const reason = reasonRes.value;
  const restocked = input.restock === true;
  const refundMethod = input.refundMethod;
  const refundRef = counterText(input.refundReference, 100).toUpperCase();
  const expectedRefundPaise = counterMoney(input.expectedRefundPaise);
  if (!mongoose.isObjectIdOrHexString(invoiceId) || !mongoose.isObjectIdOrHexString(itemId) || !quantity || !reasonRes.valid) {
    throw new WorkshopOperationError(400, 'INVALID_RETURN', reasonRes.error || 'Choose a sold item and enter quantity and reason');
  }
  const hash = counterHash({ invoiceId, itemId, quantity, reason, restocked, refundMethod, refundRef,
    expectedRefundPaise, confirmed: input.refundConfirmed === true });
  const result = await mongoose.connection.transaction(async session => {
    const invoice = await InvoiceModel.findOne({ _id: invoiceId, saleSource: 'counter', status: { $in: ['issued', 'overdue', 'paid'] } }).session(session);
    if (!invoice) throw new WorkshopOperationError(404, 'SALE_NOT_FOUND', 'Counter sale not found');
    const previous = invoice.counterReturns?.find(entry => entry.requestKey === key);
    if (previous) {
      if (previous.requestHash !== hash) throw new WorkshopOperationError(409, 'REQUEST_CHANGED', 'This return was already recorded with different details');
      return { invoice: mapInvoiceDoc(invoice), replayed: true };
    }
    const line = invoice.items.find(item => item._id?.equals(itemId));
    if (!line?.inventoryId || quantity > line.quantity - (line.returnedQuantity || 0)) {
      throw new WorkshopOperationError(409, 'RETURN_EXCEEDS_SALE', 'Return exceeds the remaining sold quantity');
    }
    const { creditPaise, gstPaise } = counterReturnAmounts(line, quantity);
    const netTotal = netInvoiceAmount(invoice) - creditPaise;
    const paid = invoice.paidAmountPaise || 0;
    const refundPaise = Math.max(0, paid - netTotal);
    if (expectedRefundPaise !== refundPaise) {
      throw new WorkshopOperationError(409, 'REFUND_CHANGED', 'The refund amount changed. Reopen the invoice and review the current balance');
    }
    if (refundPaise && (input.refundConfirmed !== true || (refundMethod !== 'CASH' && refundMethod !== 'UPI') ||
        (refundMethod === 'UPI' && !refundRef))) {
      throw new WorkshopOperationError(400, 'REFUND_REQUIRED', 'Confirm the refund already paid and provide its tender details');
    }
    if (refundPaise && refundRef && await PaymentModel.exists({
      invoiceId: invoice._id, status: 'refunded', transactionRef: refundRef,
    }).session(session)) throw new WorkshopOperationError(409, 'DUPLICATE_REFUND', 'This refund reference is already recorded');

    if (restocked) {
      const product = await InventoryItemModel.findById(line.inventoryId).session(session);
      if (!product) throw new WorkshopOperationError(409, 'PRODUCT_UNAVAILABLE', 'Returned product is no longer registered');
      product.quantityInStock += quantity;
      await product.save({ session });
      await StockMovementModel.create([{
        inventoryId: product._id, sku: product.partNumber, name: product.name, kind: 'COUNTER_RETURN',
        quantityChange: quantity, onHandAfter: product.quantityInStock, reference: invoice.invoiceNumber, actorId: actor.userId,
      }], { session });
    }
    if (refundPaise && (refundMethod === 'CASH' || refundMethod === 'UPI')) {
      await writeInvoicePayment(invoice, refundPaise, refundMethod, refundRef || 'RET-' + key.toUpperCase(), 'refunded', actor, session);
    }
    line.returnedQuantity = (line.returnedQuantity || 0) + quantity;
    invoice.creditAmountPaise = (invoice.creditAmountPaise || 0) + creditPaise;
    invoice.paidAmountPaise = paid - refundPaise;
    invoice.status = invoice.paidAmountPaise >= netTotal ? 'paid' : invoice.status === 'overdue' ? 'overdue' : 'issued';
    invoice.counterReturns ||= [];
    invoice.counterReturns.push({ requestKey: key, requestHash: hash, itemId: line._id!, sku: line.sku || '',
      description: line.description, quantity, creditPaise, gstPaise, refundPaise, restocked, reason,
      actorId: actor.userId, recordedAt: new Date() });
    await invoice.save({ session });
    return { invoice: mapInvoiceDoc(invoice), replayed: false };
  });
  if (!result.replayed) await recordAuditLog({ actor, action: 'COUNTER_RETURN_RECORDED', resourceType: 'Invoice',
    resourceId: result.invoice.invoiceNumber, summary: 'Counter return posted against the original invoice' });
  return result;
}

export async function createDashboardInvoice(jobCardNumber: string, actor: SessionPayload, issueDraftId?: string) {
  if (await requireStorageMode() !== 'mongodb') throw new WorkshopOperationError(503, 'MONGODB_REQUIRED', 'Invoicing requires MongoDB');
  await getBusinessSettings();
  if (issueDraftId && !mongoose.isObjectIdOrHexString(issueDraftId)) {
    throw new WorkshopOperationError(400, 'INVALID_INVOICE', 'Invalid invoice ID');
  }
  const invoice = await mongoose.connection.transaction(async session => {
    const draft = issueDraftId ? await InvoiceModel.findById(issueDraftId).session(session) : null;
    if (issueDraftId && (draft?.status !== 'draft' || (draft.paidAmountPaise || 0) > 0)) {
      throw new WorkshopOperationError(409, 'NOT_DRAFT', 'This invoice is no longer a draft');
    }
    const card = await JobCardModel.findOne(draft?.jobCardId
      ? { _id: draft.jobCardId } : { jobCardNumber: jobCardNumber.toUpperCase() }).session(session);
    if (!card) throw new WorkshopOperationError(404, 'JOB_CARD_NOT_FOUND', 'Job card not found');
    if (card.invoiceId && (!draft || !card.invoiceId.equals(draft._id))) {
      throw new WorkshopOperationError(409, 'INVOICE_EXISTS', 'This job card already has an invoice');
    }
    const already = await InvoiceModel.findOne({ $or: [{ jobCardId: card._id }, { jobCardNumber: card.jobCardNumber }] })
      .select('_id').session(session).lean();
    if (already && (!draft || !already._id.equals(draft._id))) {
      throw new WorkshopOperationError(409, 'INVOICE_EXISTS', 'This job card already has an invoice');
    }
    if (!card.qualityCheckedAt || !['completed', 'delivered'].includes(card.status) || card.reservations.length) {
      throw new WorkshopOperationError(409, 'QUALITY_CHECK_REQUIRED', 'Complete quality check and issue or release all reserved parts before invoicing');
    }
    const estimate = card.estimateStatus === 'approved' && card.estimateRevision
      ? await EstimateModel.findOne({ jobCardId: card._id, revision: card.estimateRevision, status: 'approved' }).session(session) : null;
    if (!estimate || !card.customerId || !card.vehicleId) {
      throw new WorkshopOperationError(409, 'APPROVAL_REQUIRED', 'Approve the current estimate and link a customer and vehicle before invoicing');
    }
    if (draft?.discountApprovalStatus === 'pending') {
      if (!hasPermission(actor.role, PERMISSIONS.DISCOUNT_APPROVE, actor.permissions)) {
        throw new WorkshopOperationError(403, 'DISCOUNT_APPROVAL_REQUIRED', 'An Admin must review this existing discount request');
      }
      if (draft.requestedDiscountPaise !== estimate.discountPaise) {
        throw new WorkshopOperationError(409, 'DISCOUNT_REAPPROVAL_REQUIRED', 'The pending discount differs from the customer-approved estimate');
      }
    }
    const settings = await BusinessSettingsModel.findOne({ key: 'default' }).session(session).lean();
    if (!settings) throw new WorkshopOperationError(409, 'SETTINGS_REQUIRED', 'Business settings are missing');
    const jobGstEnabled = typeof card.gstEnabled === 'boolean' ? card.gstEnabled : settings.gstEnabled;
    const rate = jobGstEnabled ? settings.gstRatePercent : 0;
    if (rate !== estimate.gstRatePercent) {
      throw new WorkshopOperationError(409, 'GST_CHANGED', 'GST changed since approval. Obtain approval for a new estimate');
    }
    const gstin = configuredGstin(settings.gstin);
    if (issueDraftId && jobGstEnabled && !gstin) {
      throw new WorkshopOperationError(409, 'GSTIN_REQUIRED', 'Configure a valid workshop GSTIN before issuing the tax invoice');
    }
    const subtotalPaise = card.items.reduce((sum, item) => sum + item.quantity * item.unitPricePaise, 0);
    if (!card.items.length) throw new WorkshopOperationError(409, 'EMPTY_INVOICE', 'This job card has no actual work or parts');
    const totals = recalculateInvoiceTotals({ subtotalPaise, discountPaise: estimate.discountPaise || 0,
      gstEnabled: jobGstEnabled, gstRatePercent: rate });
    const canIssue = !jobGstEnabled || !!gstin;
    const invoiceNumber = canIssue ? await nextInvoiceNumber(settings, session) : 'DRAFT-' + card._id.toString();
    const today = new Date();
    const data = {
      invoiceNumber, jobCardId: card._id, jobCardNumber: card.jobCardNumber, customerId: card.customerId,
      vehicleId: card.vehicleId, customerName: card.customerName, customerPhone: card.customerPhone,
      registrationNumber: card.registrationNumber, carModel: card.carModel, issueDate: today.toISOString().slice(0, 10),
      dueDate: today, items: card.items.map(item => ({
        inventoryId: item.inventoryItemId,
        sku: item.partNumber,
        description: item.description, quantity: item.quantity, unitPricePaise: item.unitPricePaise,
        costPricePaise: item.costPricePaise,
        isLabor: item.isLabor, customerSupplied: item.customerSupplied, hours: item.hours || undefined,
      })),
      subtotalPaise, discountAmountPaise: totals.discountPaise, taxAmountPaise: totals.gstPaise,
      totalAmountPaise: totals.totalAmountPaise, paidAmountPaise: 0, estimateRevision: estimate.revision,
      gstEnabled: jobGstEnabled, gstRatePercent: rate, gstin, workshopName: settings.workshopName,
      workshopAddress: settings.address, invoiceTerms: settings.invoiceTerms,
      discountApprovalStatus: draft?.discountApprovalStatus === 'pending' ? 'approved' as const : 'none' as const,
      requestedDiscountPaise: 0,
      discountApprovedBy: draft?.discountApprovalStatus === 'pending' ? actor.fullName : undefined,
      status: canIssue ? (totals.totalAmountPaise === 0 ? 'paid' as const : 'issued' as const) : 'draft' as const,
    };
    const saved = draft ? await draft.set(data).save({ session }) : (await InvoiceModel.create([data], { session }))[0]!;
    if (!card.invoiceId) {
      card.invoiceId = saved._id;
      await card.save({ session });
    }
    return mapInvoiceDoc(saved);
  });
  await recordAuditLog({ actor, action: invoice.status === 'DRAFT' ? 'INVOICE_DRAFT_CREATED' : 'INVOICE_CREATED',
    resourceType: 'Invoice', resourceId: invoice.invoiceNumber, summary: 'Invoice from job card ' + invoice.jobCardNumber });
  return { invoice, gstinRequired: invoice.status === 'DRAFT' };
}

export async function rejectPendingInvoiceDiscount(id: string, actor: SessionPayload) {
  if (!mongoose.isObjectIdOrHexString(id) || await requireStorageMode() !== 'mongodb') {
    throw new WorkshopOperationError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }
  const invoice = await InvoiceModel.findOneAndUpdate({ _id: id, status: 'draft', discountApprovalStatus: 'pending' },
    { $set: { discountApprovalStatus: 'rejected', requestedDiscountPaise: 0 } }, { new: true });
  if (!invoice) throw new WorkshopOperationError(409, 'DISCOUNT_NOT_PENDING', 'No pending discount on this draft');
  await recordAuditLog({ actor, action: 'DISCOUNT_REJECTED', resourceType: 'Invoice', resourceId: invoice.invoiceNumber,
    summary: 'Rejected the existing discount request' });
  return mapInvoiceDoc(invoice);
}

export async function getInvoiceDetail(id: string) {
  if (!mongoose.isObjectIdOrHexString(id) || await requireStorageMode() !== 'mongodb') {
    throw new WorkshopOperationError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }
  const invoice = await InvoiceModel.findById(id).lean();
  if (!invoice || invoice.status === 'cancelled') throw new WorkshopOperationError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  const [outstanding, linkedJobCard, existingFeedback] = await Promise.all([
    invoice.customerId
      ? InvoiceModel.aggregate<{ total: number }>([
          { $match: { customerId: invoice.customerId, status: { $in: ['issued', 'overdue'] } } },
          { $group: { _id: null, total: { $sum: { $max: [0, { $subtract: ['$totalAmountPaise', { $add: [{ $ifNull: ['$paidAmountPaise', 0] }, { $ifNull: ['$creditAmountPaise', 0] }] }] }] } } } },
        ])
      : Promise.resolve([]),
    invoice.jobCardId
      ? JobCardModel.findById(invoice.jobCardId).select('_id status').lean()
      : Promise.resolve(null),
    invoice.jobCardId
      ? CustomerFeedbackModel.exists({ jobCardId: invoice.jobCardId })
      : Promise.resolve(null),
  ]);
  const mapped = mapInvoiceDoc(invoice);
  if (linkedJobCard) {
    mapped.jobCardId = linkedJobCard._id.toString();
    mapped.jobCardStatus = linkedJobCard.status;
    mapped.feedbackSubmitted = Boolean(existingFeedback);
  }
  return { invoice: mapped, customerUdhaarPaise: outstanding[0]?.total || 0 };
}

function invoiceShareSignature(payload: string) {
  return crypto.createHmac('sha256', getSessionSecret()).update('customer-invoice:' + payload).digest('base64url');
}

export async function createInvoiceShare(id: string) {
  const { invoice } = await getInvoiceDetail(id);
  if (invoice.status === 'DRAFT' || ((invoice.gstEnabled || invoice.gstPaise > 0) && !configuredGstin(invoice.gstin || ''))) {
    throw new WorkshopOperationError(409, 'NOT_ISSUED', 'Issue the invoice with the applicable tax details before sharing it');
  }
  const payload = id + '.' + Math.floor(Date.now() / 1000 + 7 * 86400);
  return payload + '.' + invoiceShareSignature(payload);
}

export async function readSharedInvoice(token: string) {
  const match = /^([a-f0-9]{24})[.]([0-9]{10})[.]([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match || Number(match[2]) <= Date.now() / 1000 ||
      !crypto.timingSafeEqual(Buffer.from(match[3]!), Buffer.from(invoiceShareSignature(match[1] + '.' + match[2])))) {
    throw new WorkshopOperationError(404, 'LINK_UNAVAILABLE', 'This invoice link is unavailable or expired');
  }
  const { invoice } = await getInvoiceDetail(match[1]!);
  if (invoice.status === 'DRAFT') throw new WorkshopOperationError(404, 'LINK_UNAVAILABLE', 'This invoice link is unavailable');
  return { ...invoice, customerPhone: '' };
}

export async function listDashboardPayments(
  pagination?: PaginationParams,
): Promise<PaginatedResult<WorkshopPaymentDto>> {
  const mode = await requireStorageMode();
  const { page, limit, skip } = normalizePagination(pagination);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const [docs, total] = await Promise.all([
      PaymentModel.find()
        .sort({ paidAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      PaymentModel.countDocuments().maxTimeMS(DB_QUERY_TIMEOUT_MS),
    ]);
    const items = docs.map(mapPaymentDoc);
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }
  return paginateArray(getDemoStore().payments, page, limit);
}

async function writeInvoicePayment(
  invoice: IInvoice & { _id: mongoose.Types.ObjectId },
  amountPaise: number,
  method: WorkshopPaymentDto['paymentMethod'],
  reference: string,
  status: 'paid' | 'refunded',
  actor: SessionPayload,
  session: mongoose.ClientSession,
) {
  const _id = new mongoose.Types.ObjectId();
  const [payment] = await PaymentModel.create([{
    _id, paymentId: 'SRM-PAY-' + _id.toString().toUpperCase(), invoiceId: invoice._id,
    invoiceNumber: invoice.invoiceNumber, customerName: invoice.customerName,
    amountPaise, status, paymentMethod: PAYMENT_METHOD_UI_TO_DB[method],
    transactionRef: reference, receivedBy: mongoose.isObjectIdOrHexString(actor.userId) ? actor.userId : undefined,
    paidAt: new Date(),
  }], { session });
  return payment!;
}

export async function recordDashboardPayment(
  input: {
    invoiceNumber: string;
    customerName: string;
    amountPaise: number;
    paymentMethod: WorkshopPaymentDto['paymentMethod'];
    transactionReference: string;
  },
  actor: SessionPayload,
): Promise<WorkshopPaymentDto> {
  const mode = await requireStorageMode();
  const cleanTxRef = input.transactionReference.trim();

  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new WorkshopOperationError(400, 'INVALID_PAYMENT', 'Enter a positive payment in whole paise');
  }
  if (mode === 'mongodb') {
    const dto = await mongoose.connection.transaction(async session => {
      const inv = await InvoiceModel.findOne({ invoiceNumber: input.invoiceNumber }).session(session);
      if (!inv) throw new WorkshopOperationError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
      if (cleanTxRef && await PaymentModel.exists({ invoiceId: inv._id, transactionRef: cleanTxRef,
        status: { $ne: 'failed' } }).session(session)) {
        throw new WorkshopOperationError(409, 'DUPLICATE_PAYMENT', 'This payment reference has already been recorded');
      }
      if (!['issued', 'overdue'].includes(inv.status)) {
        throw new WorkshopOperationError(409, 'INVOICE_NOT_PAYABLE', 'Only issued invoices with a balance can accept payment');
      }
      if ((inv.gstEnabled || inv.taxAmountPaise > 0) && !configuredGstin(inv.gstin || '') && inv.estimateRevision) {
        throw new WorkshopOperationError(409, 'GSTIN_REQUIRED', 'Configure a valid workshop GSTIN before accepting payment');
      }
      const nextPaid = (inv.paidAmountPaise || 0) + input.amountPaise;
      const netTotal = netInvoiceAmount(inv);
      if (nextPaid > netTotal) {
        throw new WorkshopOperationError(409, 'OVERPAYMENT_REJECTED', 'Payment exceeds the remaining balance');
      }
      const payment = await writeInvoicePayment(inv, input.amountPaise, input.paymentMethod, cleanTxRef, 'paid', actor, session);
      inv.paidAmountPaise = nextPaid;
      if (nextPaid === netTotal) inv.status = 'paid';
      await inv.save({ session });
      if (inv.customerId) await CustomerModel.updateOne({ _id: inv.customerId }, { $set: { lastVisit: new Date() } }, { session });
      return mapPaymentDoc(payment!);
    });
    await recordAuditLog({ actor, action: 'PAYMENT_COLLECTED', resourceType: 'Payment', resourceId: dto.paymentId,
      summary: 'Payment recorded against ' + dto.invoiceNumber });
    return dto;
  }

  const store = getDemoStore();
  const matchingInvoice = store.invoices.find(
    (inv) => inv.invoiceNumber.toUpperCase() === input.invoiceNumber,
  );
  if (matchingInvoice) {
    if (matchingInvoice.status === 'PAID') {
      throw new WorkshopOperationError(
        409,
        'INVOICE_ALREADY_PAID',
        `Invoice ${matchingInvoice.invoiceNumber} is already paid in full.`,
      );
    }
    if (input.amountPaise > matchingInvoice.totalAmountPaise) {
      throw new WorkshopOperationError(
        409,
        'OVERPAYMENT_REJECTED',
        `Payment exceeds invoice total for ${matchingInvoice.invoiceNumber}.`,
      );
    }
  }
  if (
    cleanTxRef &&
    store.payments.some(
      (p) =>
        p.invoiceNumber.toUpperCase() === input.invoiceNumber &&
        p.transactionReference === cleanTxRef,
    )
  ) {
    throw new WorkshopOperationError(
      409,
      'DUPLICATE_PAYMENT',
      `Payment reference "${cleanTxRef}" is already recorded for invoice ${input.invoiceNumber}.`,
    );
  }

  const created: WorkshopPaymentDto = {
    id: `pmt-${Date.now()}`,
    paymentId: `PMT-SRM-${110 + store.payments.length}`,
    invoiceNumber: input.invoiceNumber,
    customerName: input.customerName,
    amountPaise: input.amountPaise,
    paymentMethod: input.paymentMethod,
    transactionReference: cleanTxRef || input.transactionReference,
    status: 'SUCCESS',
    paidAt: new Date().toISOString(),
  };

  store.payments.unshift(created);
  if (matchingInvoice) {
    matchingInvoice.status = 'PAID';
  }

  await recordAuditLog({
    actor,
    action: 'PAYMENT_COLLECTED',
    resourceType: 'Payment',
    resourceId: created.paymentId,
    summary: `Collected ₹${Math.round(input.amountPaise / 100)} (${input.paymentMethod}) against ${
      input.invoiceNumber
    }.`,
  });

  return created;
}

// ── EXPENSES (STRICTLY ADMIN) ───────────────────────────────

export async function listDashboardExpenses(
  categoryFilter?: string | null,
  pagination?: PaginationParams,
) {
  const mode = await requireStorageMode();
  const { page, limit, skip } = normalizePagination(pagination);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (categoryFilter && categoryFilter !== 'ALL') {
      const mappedDbCat = EXPENSE_UI_TO_DB[categoryFilter as WorkshopExpenseDto['category']];
      if (mappedDbCat) {
        filter.$or = [{ categoryLabel: categoryFilter }, { category: mappedDbCat }];
      } else {
        filter.categoryLabel = categoryFilter;
      }
    }

    const [docs, total, summaryAgg] = await Promise.all([
      ExpenseModel.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(DB_QUERY_TIMEOUT_MS)
        .lean(),
      ExpenseModel.countDocuments(filter).maxTimeMS(DB_QUERY_TIMEOUT_MS),
      ExpenseModel.aggregate<{
        totalExpensesPaise: number;
        supplierPaymentsPaise: number;
        salariesPaise: number;
      }>([
        {
          $group: {
            _id: null,
            totalExpensesPaise: { $sum: '$amountPaise' },
            supplierPaymentsPaise: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $in: ['$category', ['supplier_payment', 'parts']] },
                      { $in: ['$categoryLabel', ['Supplier Payments', 'Vendor Invoices']] },
                    ],
                  },
                  '$amountPaise',
                  0,
                ],
              },
            },
            salariesPaise: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $in: ['$category', ['salaries', 'other']] },
                      { $in: ['$categoryLabel', ['Staff Salaries', 'Staff Welfare']] },
                    ],
                  },
                  '$amountPaise',
                  0,
                ],
              },
            },
          },
        },
      ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
    ]);

    const items = docs.map(mapExpenseDoc);
    const summary = summaryAgg[0]
      ? {
          totalExpensesPaise: summaryAgg[0].totalExpensesPaise || 0,
          supplierPaymentsPaise: summaryAgg[0].supplierPaymentsPaise || 0,
          salariesPaise: summaryAgg[0].salariesPaise || 0,
        }
      : {
          totalExpensesPaise: 0,
          supplierPaymentsPaise: 0,
          salariesPaise: 0,
        };
    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
      summary,
    };
  }

  const store = getDemoStore();
  const filtered = store.expenses.filter((e) => {
    if (categoryFilter && categoryFilter !== 'ALL' && e.category !== categoryFilter) {
      return false;
    }
    return true;
  });
  const paged = paginateArray(filtered, page, limit);
  const summary = {
    totalExpensesPaise: store.expenses.reduce((s, e) => s + e.amountPaise, 0),
    supplierPaymentsPaise: store.expenses
      .filter((e) => e.category === 'Supplier Payments' || e.category === 'Vendor Invoices')
      .reduce((s, e) => s + e.amountPaise, 0),
    salariesPaise: store.expenses
      .filter((e) => e.category === 'Staff Salaries' || e.category === 'Staff Welfare')
      .reduce((s, e) => s + e.amountPaise, 0),
  };
  return { ...paged, summary };
}

export async function createDashboardExpense(
  input: {
    title: string;
    category: WorkshopExpenseDto['category'];
    amountPaise: number;
    vendorOrRecipient: string;
    invoiceOrReceiptRef: string;
    date: string;
  },
  actor: SessionPayload,
): Promise<WorkshopExpenseDto> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    let expenseNumber = input.invoiceOrReceiptRef.toUpperCase();
    if (await ExpenseModel.exists({ expenseNumber })) {
      expenseNumber = `${expenseNumber}-${crypto.randomInt(100, 999)}`;
    }
    const createdDoc = await ExpenseModel.create({
      expenseNumber,
      category: EXPENSE_UI_TO_DB[input.category] || 'consumables',
      categoryLabel: input.category,
      title: input.title,
      amountPaise: input.amountPaise,
      date: new Date(input.date),
      vendor: input.vendorOrRecipient,
      paymentMethod: 'bank_transfer',
      recordedBy: mongoose.Types.ObjectId.isValid(actor.userId) ? actor.userId : undefined,
      recordedByName: actor.fullName,
    });

    const dto = mapExpenseDoc(createdDoc);
    await recordAuditLog({
      actor,
      action: 'EXPENSE_RECORDED',
      resourceType: 'Expense',
      resourceId: dto.id,
      summary: `Admin recorded ${dto.category} entry "${dto.title}" for ₹${Math.round(
        input.amountPaise / 100,
      )}.`,
    });
    return dto;
  }

  const store = getDemoStore();
  const created: WorkshopExpenseDto = {
    id: `exp-${Date.now()}`,
    title: input.title,
    category: input.category,
    amountPaise: input.amountPaise,
    date: input.date,
    vendorOrRecipient: input.vendorOrRecipient,
    invoiceOrReceiptRef: input.invoiceOrReceiptRef,
    recordedBy: actor.fullName,
  };
  store.expenses.unshift(created);
  await recordAuditLog({
    actor,
    action: 'EXPENSE_RECORDED',
    resourceType: 'Expense',
    resourceId: created.id,
    summary: `Admin recorded ${created.category} entry "${created.title}" for ₹${Math.round(
      input.amountPaise / 100,
    )}.`,
  });
  return created;
}

// ── OVERVIEW & REPORTS ──────────────────────────────────────

function resolveOverviewDateRange(options?: {
  preset?: string;
  from?: string;
  to?: string;
}): { preset: string; fromDate: string; toDate: string; start: Date; end: Date } {
  const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [y, m, d] = istDate.split('-').map(Number);
  const istMidnightUtc = Date.UTC(y!, m! - 1, d!);
  const toYmd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

  let preset = (options?.preset || 'today').toLowerCase();
  let fromDate = istDate;
  let toDate = istDate;

  if (preset === 'yesterday') {
    const yest = toYmd(istMidnightUtc - 86400000);
    fromDate = yest;
    toDate = yest;
  } else if (preset === 'week') {
    const dayOfWeek = new Date(istMidnightUtc).getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    fromDate = toYmd(istMidnightUtc - diffToMon * 86400000);
    toDate = istDate;
  } else if (preset === 'month') {
    fromDate = `${istDate.slice(0, 7)}-01`;
    toDate = istDate;
  } else if (preset === 'custom') {
    const f = options?.from && /^\d{4}-\d{2}-\d{2}$/.test(options.from) ? options.from : istDate;
    const t = options?.to && /^\d{4}-\d{2}-\d{2}$/.test(options.to) ? options.to : f;
    fromDate = f <= t ? f : t;
    toDate = f <= t ? t : f;
  } else {
    preset = 'today';
  }

  return {
    preset,
    fromDate,
    toDate,
    start: new Date(`${fromDate}T00:00:00.000+05:30`),
    end: new Date(`${toDate}T23:59:59.999+05:30`),
  };
}

export async function getDashboardOverviewData(
  session: SessionPayload,
  dateOptions?: { preset?: string; from?: string; to?: string },
) {
  const mode = await requireStorageMode();
  const range = resolveOverviewDateRange(dateOptions);

  let bookings: WorkshopBookingDto[];
  let jobCards: WorkshopJobCardDto[];
  let inventory: WorkshopInventoryRecord[];
  let customersCount: number;
  let vehiclesCount: number;
  let invoices: WorkshopInvoiceDto[] = [];
  let expenses: WorkshopExpenseDto[] = [];

  if (mode === 'mongodb') {
    await connectToDatabase();
    const [bDocs, jcDocs, invDocs, cCount, vCount] = await Promise.all([
      BookingModel.find().sort({ createdAt: -1 }).lean(),
      JobCardModel.find()
        .populate('customerId', 'fullName phone')
        .populate('vehicleId', 'registrationNumber make model year')
        .sort({ createdAt: -1 })
        .lean(),
      InventoryItemModel.find().sort({ quantityInStock: 1 }).lean(),
      CustomerModel.countDocuments(),
      VehicleModel.countDocuments(),
    ]);
    bookings = bDocs.map(mapBookingDoc);
    jobCards = jcDocs.map(mapJobCardDoc);
    inventory = invDocs.map(mapInventoryDoc);
    customersCount = cCount;
    vehiclesCount = vCount;

    if (session.role === 'OWNER') {
      const [invcDocs, expDocs] = await Promise.all([
        InvoiceModel.find().sort({ createdAt: -1 }).lean(),
        ExpenseModel.find().sort({ date: -1 }).lean(),
      ]);
      invoices = invcDocs.map(mapInvoiceDoc);
      expenses = expDocs.map(mapExpenseDoc);
    }
  } else {
    const store = getDemoStore();
    bookings = store.bookings;
    jobCards = store.jobCards;
    inventory = store.inventory;
    customersCount = store.customers.length;
    vehiclesCount = store.vehicles.length;
    if (session.role === 'OWNER') {
      invoices = store.invoices;
      expenses = store.expenses;
    }
  }

  const [settings, mechanics, auditLogs] = await Promise.all([
    getBusinessSettings(),
    listMechanics(),
    session.role === 'OWNER' ? listAuditLogs(12) : Promise.resolve([]),
  ]);

  const pendingBookingsCount = bookings.filter((b) => b.status === 'PENDING').length;
  const confirmedBookingsCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const activeJobCards = jobCards.filter((j) => j.status !== 'COMPLETED');
  const qualityCheckCount = jobCards.filter((j) => j.status === 'QUALITY_CHECK').length;
  const readyForDeliveryCount = jobCards.filter((j) => j.status === 'READY_FOR_DELIVERY').length;
  const pendingEstimatesCount = jobCards.filter((j) => j.estimateStatus === 'sent').length;
  const lowStockItems = inventory
    .filter((i) => i.stockLevel !== 'IN_STOCK')
    .map((item) => redactInventoryForRole(item, session.role));
  const activeMechanics = mechanics.filter((m) => m.isActive);

  const operations = {
    todaysBookingsCount: bookings.filter((b) => b.status !== 'CANCELLED').length,
    pendingBookingsCount,
    confirmedBookingsCount,
    activeJobCardsCount: activeJobCards.length,
    qualityCheckCount,
    readyForDeliveryCount,
    pendingEstimatesCount,
    lowStockPartsCount: lowStockItems.length,
    activeMechanicsCount: activeMechanics.length,
    totalCustomersCount: customersCount,
    totalVehiclesCount: vehiclesCount,
  };

  if (session.role === 'OWNER') {
    const financialReport = buildFinancialReportForAdmin({
      invoices,
      expenses,
      inventory,
    });
    const pendingDiscountApprovals = invoices.filter(
      (inv) => inv.discountApprovalStatus === 'pending',
    );
    const pendingPaymentsCount = invoices.filter((inv) => inv.status !== 'PAID').length;

    let periodStats = {
      preset: range.preset,
      fromDate: range.fromDate,
      toDate: range.toDate,
      salesPaise: 0,
      salesCount: 0,
      collectionsPaise: 0,
      collectionsCount: 0,
      purchasesPaise: 0,
      purchasesCount: 0,
      expensesPaise: 0,
      expensesCount: 0,
      customerOutstandingPaise: 0,
      unpaidInvoicesCount: 0,
      supplierDuesPaise: 0,
      supplierDues: [] as Array<{ supplier: string; outstandingPaise: number }>,
    };

    if (mode === 'mongodb') {
      const [salesAgg, collectionsAgg, purchasesAgg, expensesAgg, outstandingAgg, supplierDuesAgg] =
        await Promise.all([
          InvoiceModel.aggregate<{ total: number; count: number }>([
            {
              $match: {
                status: { $nin: ['cancelled', 'draft'] },
                createdAt: { $gte: range.start, $lte: range.end },
              },
            },
            {
              $group: {
                _id: null,
                total: {
                  $sum: {
                    $max: [0, { $subtract: ['$totalAmountPaise', { $ifNull: ['$creditAmountPaise', 0] }] }],
                  },
                },
                count: { $sum: 1 },
              },
            },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
          PaymentModel.aggregate<{ total: number; count: number }>([
            {
              $match: {
                status: { $in: ['paid', 'partial'] },
                paidAt: { $gte: range.start, $lte: range.end },
              },
            },
            { $group: { _id: null, total: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
          SupplierPurchaseModel.aggregate<{ total: number; count: number }>([
            {
              $match: {
                receivedAt: { $type: 'date', $gte: range.start, $lte: range.end },
              },
            },
            { $group: { _id: null, total: { $sum: '$totalPaise' }, count: { $sum: 1 } } },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
          ExpenseModel.aggregate<{ total: number; count: number }>([
            {
              $match: {
                date: { $gte: range.start, $lte: range.end },
                category: { $ne: 'supplier_payment' },
              },
            },
            { $group: { _id: null, total: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
          InvoiceModel.aggregate<{ total: number; count: number }>([
            { $match: { status: { $in: ['issued', 'overdue'] } } },
            {
              $project: {
                due: {
                  $max: [
                    0,
                    {
                      $subtract: [
                        '$totalAmountPaise',
                        { $add: [{ $ifNull: ['$paidAmountPaise', 0] }, { $ifNull: ['$creditAmountPaise', 0] }] },
                      ],
                    },
                  ],
                },
              },
            },
            { $match: { due: { $gt: 0 } } },
            { $group: { _id: null, total: { $sum: '$due' }, count: { $sum: 1 } } },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
          SupplierPurchaseModel.aggregate<{ supplier: string; outstandingPaise: number }>([
            { $match: { receivedAt: { $type: 'date' } } },
            {
              $project: {
                supplierKey: 1,
                supplier: 1,
                balance: {
                  $subtract: [
                    '$totalPaise',
                    { $add: [{ $sum: '$payments.amountPaise' }, { $sum: '$returns.creditPaise' }] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: '$supplierKey',
                supplier: { $first: '$supplier' },
                outstandingPaise: { $sum: '$balance' },
              },
            },
            { $match: { outstandingPaise: { $gt: 0 } } },
            { $sort: { outstandingPaise: -1 } },
            { $limit: 8 },
            { $project: { _id: 0, supplier: 1, outstandingPaise: 1 } },
          ]).option({ maxTimeMS: DB_QUERY_TIMEOUT_MS }),
        ]);

      periodStats = {
        preset: range.preset,
        fromDate: range.fromDate,
        toDate: range.toDate,
        salesPaise: salesAgg[0]?.total || 0,
        salesCount: salesAgg[0]?.count || 0,
        collectionsPaise: collectionsAgg[0]?.total || 0,
        collectionsCount: collectionsAgg[0]?.count || 0,
        purchasesPaise: purchasesAgg[0]?.total || 0,
        purchasesCount: purchasesAgg[0]?.count || 0,
        expensesPaise: expensesAgg[0]?.total || 0,
        expensesCount: expensesAgg[0]?.count || 0,
        customerOutstandingPaise: outstandingAgg[0]?.total || 0,
        unpaidInvoicesCount: outstandingAgg[0]?.count || 0,
        supplierDuesPaise: supplierDuesAgg.reduce((s, r) => s + r.outstandingPaise, 0),
        supplierDues: supplierDuesAgg,
      };
    }

    return {
      roleScope: 'ADMIN' as const,
      user: {
        fullName: session.fullName,
        email: session.email,
        role: session.role,
        roleLabel: getRoleDisplayLabel(session.role),
        permissions: session.permissions ?? [],
      },
      operations,
      financial: {
        ...financialReport,
        pendingPaymentsCount,
        pendingDiscountApprovalsCount: pendingDiscountApprovals.length,
      },
      periodStats,
      pendingDiscountApprovals,
      recentBookings: bookings.slice(0, 5),
      activeJobCards: activeJobCards.slice(0, 6),
      lowStockItems,
      mechanics: activeMechanics,
      recentAuditLogs: auditLogs,
      discountPolicy: {
        managerMaxDiscountPercent: settings.managerMaxDiscountPercent,
        managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
      },
    };
  }

  return {
    roleScope: 'MANAGER' as const,
    user: {
      fullName: session.fullName,
      email: session.email,
      role: session.role,
      roleLabel: getRoleDisplayLabel(session.role),
      permissions: session.permissions ?? [],
    },
    operations,
    todaysBookings: bookings.slice(0, 6),
    activeJobCards: activeJobCards.slice(0, 8),
    lowStockItems,
    mechanics: activeMechanics,
    discountPolicy: {
      managerMaxDiscountPercent: settings.managerMaxDiscountPercent,
      managerMaxDiscountPaise: settings.managerMaxDiscountPaise,
    },
  };
}

export function computeInvoiceProfitability(inv: {
  _id?: { toString(): string };
  id?: string;
  invoiceNumber: string;
  jobCardNumber?: string | null;
  saleSource?: string | null;
  issueDate?: string | null;
  customerName?: string | null;
  registrationNumber?: string | null;
  status: string;
  discountAmountPaise?: number | null;
  createdAt?: Date | string | null;
  items?: Array<{
    description: string;
    quantity: number;
    returnedQuantity?: number | null;
    unitPricePaise: number;
    costPricePaise?: number | null;
    discountPaise?: number | null;
    isLabor?: boolean;
    customerSupplied?: boolean;
  }>;
}): InvoiceProfitRowDto | null {
  const statusUpper = String(inv.status || '').toUpperCase();
  if (statusUpper === 'CANCELLED' || statusUpper === 'DRAFT') return null;

  let partsCostPaise = 0;
  let partsSellingPaise = 0;
  let labourRevenuePaise = 0;
  let lineDiscountSum = 0;
  let hasLineDiscounts = false;
  let hasIncompleteCost = false;
  let missingCostItemsCount = 0;
  let hasReturns = false;
  const itemRows: InvoiceProfitLineDto[] = [];

  for (const item of inv.items || []) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const returnedQuantity = Math.min(qty, Math.max(0, Number(item.returnedQuantity) || 0));
    if (returnedQuantity > 0) hasReturns = true;
    const netQuantity = Math.max(0, qty - returnedQuantity);
    const unitPricePaise = Math.max(0, Number(item.unitPricePaise) || 0);
    const sellingTotalPaise = netQuantity * unitPricePaise;
    const isLabor = Boolean(item.isLabor);
    const customerSupplied = Boolean(item.customerSupplied);

    if (typeof item.discountPaise === 'number' && item.discountPaise > 0) {
      hasLineDiscounts = true;
      lineDiscountSum += qty > 0 ? Math.round((item.discountPaise * netQuantity) / qty) : 0;
    }

    let costPricePaise: number | null = null;
    let costTotalPaise: number | null = 0;
    let hasMissingCost = false;

    if (isLabor) {
      labourRevenuePaise += sellingTotalPaise;
      costTotalPaise = 0;
    } else if (customerSupplied) {
      costTotalPaise = 0;
    } else {
      partsSellingPaise += sellingTotalPaise;
      if (typeof item.costPricePaise === 'number' && Number.isFinite(item.costPricePaise) && item.costPricePaise >= 0) {
        costPricePaise = item.costPricePaise;
        costTotalPaise = netQuantity * item.costPricePaise;
        partsCostPaise += costTotalPaise;
      } else if (netQuantity > 0) {
        hasMissingCost = true;
        hasIncompleteCost = true;
        missingCostItemsCount += 1;
        costTotalPaise = null;
      } else {
        costTotalPaise = 0;
      }
    }

    itemRows.push({
      description: item.description,
      isLabor,
      customerSupplied,
      netQuantity,
      returnedQuantity,
      unitPricePaise,
      costPricePaise,
      sellingTotalPaise,
      costTotalPaise,
      hasMissingCost,
    });
  }

  const discountPaise =
    hasReturns && hasLineDiscounts ? lineDiscountSum : Math.max(0, Number(inv.discountAmountPaise) || 0);
  const netRevenueExclGstPaise = Math.max(0, partsSellingPaise + labourRevenuePaise - discountPaise);
  const grossProfitPaise = hasIncompleteCost ? null : netRevenueExclGstPaise - partsCostPaise;
  const issueDate =
    inv.issueDate ||
    (inv.createdAt ? new Date(inv.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));

  return {
    invoiceId: inv._id ? inv._id.toString() : inv.id || '',
    invoiceNumber: inv.invoiceNumber,
    jobCardNumber: inv.jobCardNumber || 'Counter Sale',
    saleSource: inv.saleSource === 'counter' ? 'counter' : 'job_card',
    issueDate,
    customerName: inv.customerName || 'Customer',
    registrationNumber: inv.registrationNumber || 'Counter',
    status: statusUpper,
    partsCostPaise,
    partsSellingPaise,
    labourRevenuePaise,
    discountPaise,
    netRevenueExclGstPaise,
    grossProfitPaise,
    hasIncompleteCost,
    missingCostItemsCount,
    hasReturns,
    items: itemRows,
  };
}

export async function getDashboardReportsData(
  role: UserRole,
  dateOptions?: { preset?: string; from?: string; to?: string },
): Promise<{
  dailyOps: ManagerDailyOpsReportDto;
  financial?: AdminFinancialReportDto;
  profitability?: AdminProfitabilityReportDto;
}> {
  const mode = await requireStorageMode();
  const presetRaw = (dateOptions?.preset || 'month').toLowerCase();
  const normalizedPreset =
    presetRaw === 'daily'
      ? 'today'
      : presetRaw === 'weekly'
        ? 'week'
        : presetRaw === 'monthly'
          ? 'month'
          : presetRaw;
  const range = resolveOverviewDateRange({
    preset: normalizedPreset === 'all' ? 'month' : normalizedPreset,
    from: dateOptions?.from,
    to: dateOptions?.to,
  });
  const filterAll = presetRaw === 'all';

  let bookings: WorkshopBookingDto[];
  let jobCards: WorkshopJobCardDto[];
  let inventory: WorkshopInventoryRecord[];
  let payments: WorkshopPaymentDto[];
  let invoices: WorkshopInvoiceDto[] = [];
  let expenses: WorkshopExpenseDto[] = [];
  let rawAdminInvoices: Parameters<typeof computeInvoiceProfitability>[0][] = [];

  if (mode === 'mongodb') {
    await connectToDatabase();
    const [bDocs, jcDocs, invDocs, pmtDocs] = await Promise.all([
      BookingModel.find().lean(),
      JobCardModel.find().lean(),
      InventoryItemModel.find().lean(),
      PaymentModel.find().lean(),
    ]);
    bookings = bDocs.map(mapBookingDoc);
    jobCards = jcDocs.map(mapJobCardDoc);
    inventory = invDocs.map(mapInventoryDoc);
    payments = pmtDocs.map(mapPaymentDoc);

    if (role === 'OWNER') {
      const invMatch = filterAll
        ? { status: { $nin: ['cancelled', 'draft'] as InvoiceStatus[] } }
        : {
            status: { $nin: ['cancelled', 'draft'] as InvoiceStatus[] },
            createdAt: { $gte: range.start, $lte: range.end },
          };
      const [invcDocs, filteredInvcDocs, expDocs] = await Promise.all([
        InvoiceModel.find().lean(),
        InvoiceModel.find(invMatch).sort({ createdAt: -1 }).lean(),
        ExpenseModel.find().lean(),
      ]);
      invoices = invcDocs.map(mapInvoiceDoc);
      rawAdminInvoices = filteredInvcDocs;
      expenses = expDocs.map(mapExpenseDoc);
    }
  } else {
    const store = getDemoStore();
    bookings = store.bookings;
    jobCards = store.jobCards;
    inventory = store.inventory;
    payments = store.payments;
    if (role === 'OWNER') {
      invoices = store.invoices;
      expenses = store.expenses;
    }
  }

  const statusCounts = new Map<string, number>();
  for (const jc of jobCards) {
    statusCounts.set(jc.status, (statusCounts.get(jc.status) || 0) + 1);
  }

  const dailyOps: ManagerDailyOpsReportDto = {
    scope: 'daily_ops',
    date: new Date().toISOString().slice(0, 10),
    todaysBookingsCount: bookings.filter((b) => b.status !== 'CANCELLED').length,
    pendingBookingsCount: bookings.filter((b) => b.status === 'PENDING').length,
    activeJobCardsCount: jobCards.filter((j) => j.status !== 'COMPLETED').length,
    qualityCheckCount: jobCards.filter((j) => j.status === 'QUALITY_CHECK').length,
    readyForDeliveryCount: jobCards.filter((j) => j.status === 'READY_FOR_DELIVERY').length,
    completedJobsCount: jobCards.filter((j) => j.status === 'COMPLETED').length,
    lowStockPartsCount: inventory.filter((i) => i.stockLevel === 'LOW_STOCK').length,
    outOfStockPartsCount: inventory.filter((i) => i.stockLevel === 'OUT_OF_STOCK').length,
    jobCardsByStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    paymentsCollectedTodayCount: payments.filter((p) => p.status === 'SUCCESS').length,
  };

  if (role !== 'OWNER') {
    return { dailyOps };
  }

  const financial = buildFinancialReportForAdmin({
    invoices,
    expenses,
    inventory,
  });

  const invoiceProfits = rawAdminInvoices
    .map(computeInvoiceProfitability)
    .filter((r): r is InvoiceProfitRowDto => r !== null);

  const byDate = new Map<string, DateProfitSummaryDto>();
  const totals = {
    invoicesCount: 0,
    partsCostPaise: 0,
    partsSellingPaise: 0,
    labourRevenuePaise: 0,
    discountPaise: 0,
    netRevenueExclGstPaise: 0,
    confirmedGrossProfitPaise: 0,
    incompleteCount: 0,
  };

  for (const row of invoiceProfits) {
    totals.invoicesCount += 1;
    totals.partsCostPaise += row.partsCostPaise;
    totals.partsSellingPaise += row.partsSellingPaise;
    totals.labourRevenuePaise += row.labourRevenuePaise;
    totals.discountPaise += row.discountPaise;
    totals.netRevenueExclGstPaise += row.netRevenueExclGstPaise;
    if (row.hasIncompleteCost) totals.incompleteCount += 1;
    else totals.confirmedGrossProfitPaise += row.grossProfitPaise || 0;

    const existing = byDate.get(row.issueDate) || {
      date: row.issueDate,
      invoicesCount: 0,
      partsCostPaise: 0,
      partsSellingPaise: 0,
      labourRevenuePaise: 0,
      discountPaise: 0,
      netRevenueExclGstPaise: 0,
      confirmedGrossProfitPaise: 0,
      incompleteCount: 0,
    };
    existing.invoicesCount += 1;
    existing.partsCostPaise += row.partsCostPaise;
    existing.partsSellingPaise += row.partsSellingPaise;
    existing.labourRevenuePaise += row.labourRevenuePaise;
    existing.discountPaise += row.discountPaise;
    existing.netRevenueExclGstPaise += row.netRevenueExclGstPaise;
    if (row.hasIncompleteCost) existing.incompleteCount += 1;
    else existing.confirmedGrossProfitPaise += row.grossProfitPaise || 0;
    byDate.set(row.issueDate, existing);
  }

  const profitability: AdminProfitabilityReportDto = {
    preset: filterAll ? 'all' : range.preset,
    fromDate: filterAll ? '' : range.fromDate,
    toDate: filterAll ? '' : range.toDate,
    totals,
    dateSummary: Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date)),
    invoiceProfits,
  };

  return { dailyOps, financial, profitability };
}

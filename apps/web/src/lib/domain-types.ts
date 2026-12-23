import type { ArrivalMode } from '@/lib/intake';
import type { UserRole } from '@/lib/auth/permissions';

export interface ServiceCatalogDefinition {
  id: string;
  name: string;
  category: 'periodic' | 'diagnostics' | 'brakes' | 'battery' | 'repairs' | 'ac';
  duration: string;
  defaultBasePricePaise: number;
}

export const SERVICE_CATALOG_DEFAULTS: ServiceCatalogDefinition[] = [
  {
    id: 'srv-gen-01',
    name: 'General Periodic Maintenance',
    category: 'periodic',
    duration: '3 – 4 Hours',
    defaultBasePricePaise: 299900,
  },
  {
    id: 'srv-diag-02',
    name: 'Computerized Car Diagnostics',
    category: 'diagnostics',
    duration: '1 – 2 Hours',
    defaultBasePricePaise: 119900,
  },
  {
    id: 'srv-brk-03',
    name: 'Brake Service & Rotor Care',
    category: 'brakes',
    duration: '2 Hours',
    defaultBasePricePaise: 189900,
  },
  {
    id: 'srv-bat-04',
    name: 'Battery Health & Electrical System',
    category: 'battery',
    duration: '45 Mins',
    defaultBasePricePaise: 79900,
  },
  {
    id: 'srv-rep-05',
    name: 'Mechanical & Engine Repairs',
    category: 'repairs',
    duration: '1 – 2 Days (Varies by scope)',
    defaultBasePricePaise: 349900,
  },
  {
    id: 'srv-ac-06',
    name: 'Car AC & Climate Control Care',
    category: 'ac',
    duration: '2 Hours',
    defaultBasePricePaise: 219900,
  },
];

export interface WorkshopBookingDto {
  arrivalMode?: ArrivalMode;
  pickupAddress?: string;
  pickupPersonId?: string;
  pickupPersonName?: string;
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  serviceCategory: string;
  preferredDate: string;
  preferredTimeSlot: string;
  notes: string;
  status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface WorkshopCustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehiclesCount: number;
  totalSpentPaise: number;
  lastVisit: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface WorkshopVehicleDto {
  id: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  fuelType: 'PETROL' | 'DIESEL' | 'CNG' | 'ELECTRIC' | 'HYBRID';
  color: string;
  odometerKm: number;
  ownerName: string;
  ownerPhone: string;
  lastServiceDate: string;
}

export interface RepairEstimate {
  estimateNumber: string;
  revision: number;
  status: 'draft' | 'sent' | 'approved' | 'rejected';
  items: { description: string; quantity: number; unitPricePaise: number; isLabor: boolean; customerSupplied?: boolean; hours?: number }[];
  subtotalPaise: number;
  discountPaise: number;
  gstRatePercent: number;
  taxAmountPaise: number;
  totalAmountPaise: number;
  validUntil?: string;
}

export interface JobCardReservation {
  revision: string;
  inventoryId: string;
  partNumber: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
}

export interface JobCardCatalogPart {
  id: string;
  barcode?: string;
  partNumber: string;
  name: string;
  quantityInStock: number;
  quantityAvailable: number;
  unitPricePaise: number;
  shelfLocation: string;
}

export interface WorkshopJobCardDto {
  reservations?: JobCardReservation[];
  id: string;
  cardNumber: string;
  registrationNumber: string;
  carModel: string;
  customerName: string;
  customerPhone: string;
  odometerIn: number;
  odometerOut: number | null;
  bayNumber: string;
  status:
    | 'DRAFT'
    | 'INSPECTION'
    | 'IN_PROGRESS'
    | 'WAITING_PARTS'
    | 'QUALITY_CHECK'
    | 'READY_FOR_DELIVERY'
    | 'COMPLETED';
  complaintNotes: string;
  diagnosisNotes: string;
  partsUsed: Array<{
    customerSupplied?: boolean;
    name: string;
    partNumber: string;
    quantity: number;
    unitPricePaise: number;
  }>;
  laborItems: Array<{
    id?: string;
    description: string;
    hours?: number | null;
    amountPaise: number;
  }>;
  supervisorName: string;
  assignedMechanicName?: string;
  hasCustomerLink?: boolean;
  hasVehicleLink?: boolean;
  gstEnabled?: boolean;
  estimateStatus?: 'none' | 'sent' | 'approved' | 'rejected';
  workPerformed?: string;
  estimatedCompletion: string;
  createdAt: string;
}

export interface CustomerVisitRecordDto {
  jobCard: WorkshopJobCardDto;
  estimate: RepairEstimate | null;
  invoice: WorkshopInvoiceDto | null;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' | 'NO_INVOICE';
}

export interface CustomerVehicleHistoryDto {
  vehicle: WorkshopVehicleDto;
  visits: CustomerVisitRecordDto[];
}

export interface CustomerProfileDto {
  customer: {
    id: string;
    name: string;
    phone: string;
    email: string;
    lastVisit: string;
    status: 'ACTIVE' | 'INACTIVE';
  };
  vehicles: CustomerVehicleHistoryDto[];
  unlinkedVisits: CustomerVisitRecordDto[];
  adminSummary?: {
    lifetimeSpendPaise: number;
    outstandingBalancePaise: number;
    totalBilledPaise: number;
    totalVisits: number;
    paidInvoicesCount: number;
    unpaidInvoicesCount: number;
  };
}

export interface InvoiceProfitLineDto {
  description: string;
  isLabor: boolean;
  customerSupplied: boolean;
  netQuantity: number;
  returnedQuantity: number;
  unitPricePaise: number;
  costPricePaise: number | null;
  sellingTotalPaise: number;
  costTotalPaise: number | null;
  hasMissingCost: boolean;
}

export interface InvoiceProfitRowDto {
  invoiceId: string;
  invoiceNumber: string;
  jobCardNumber: string;
  saleSource: 'job_card' | 'counter';
  issueDate: string;
  customerName: string;
  registrationNumber: string;
  status: string;
  partsCostPaise: number;
  partsSellingPaise: number;
  labourRevenuePaise: number;
  discountPaise: number;
  netRevenueExclGstPaise: number;
  grossProfitPaise: number | null;
  hasIncompleteCost: boolean;
  missingCostItemsCount: number;
  hasReturns: boolean;
  items: InvoiceProfitLineDto[];
}

export interface DateProfitSummaryDto {
  date: string;
  invoicesCount: number;
  partsCostPaise: number;
  partsSellingPaise: number;
  labourRevenuePaise: number;
  discountPaise: number;
  netRevenueExclGstPaise: number;
  confirmedGrossProfitPaise: number;
  incompleteCount: number;
}

export interface AdminProfitabilityReportDto {
  preset: string;
  fromDate: string;
  toDate: string;
  totals: {
    invoicesCount: number;
    partsCostPaise: number;
    partsSellingPaise: number;
    labourRevenuePaise: number;
    discountPaise: number;
    netRevenueExclGstPaise: number;
    confirmedGrossProfitPaise: number;
    incompleteCount: number;
  };
  dateSummary: DateProfitSummaryDto[];
  invoiceProfits: InvoiceProfitRowDto[];
}

export interface WorkshopInventoryRecord {
  barcode?: string;
  quantityReserved?: number;
  id: string;
  partNumber: string;
  name: string;
  category:
    | 'Oils & Fluids'
    | 'Filters'
    | 'Brakes'
    | 'Suspension'
    | 'Electrical'
    | 'Engine Parts';
  quantityInStock: number;
  reorderLevel: number;
  unitPricePaise: number;
  costPricePaise: number;
  supplier: string;
  shelfLocation: string;
  stockLevel: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface InvoiceDocumentLine {
  id?: string;
  sku?: string;
  returnedQuantity?: number;
  discountPaise?: number;
  gstPaise?: number;
  description: string;
  quantity: number;
  unitPricePaise: number;
  isLabor: boolean;
  customerSupplied?: boolean;
  hours?: number;
}

export interface CounterReturnDto {
  reference: string;
  sku: string;
  description: string;
  quantity: number;
  creditPaise: number;
  gstPaise: number;
  refundPaise: number;
  restocked: boolean;
  recordedAt: string;
}

export interface WorkshopInvoiceDto {
  saleSource?: 'counter';
  creditAmountPaise?: number;
  counterReturns?: CounterReturnDto[];
  items?: InvoiceDocumentLine[];
  gstRatePercent?: number;
  gstEnabled?: boolean;
  gstin?: string;
  workshopName?: string;
  workshopAddress?: string;
  invoiceTerms?: string;
  estimateRevision?: number;
  id: string;
  invoiceNumber: string;
  jobCardId?: string;
  jobCardStatus?: string;
  feedbackSubmitted?: boolean;
  jobCardNumber: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  issueDate: string;
  dueDate: string;
  subtotalPaise: number;
  gstPaise: number;
  discountPaise: number;
  discountApprovalStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  requestedDiscountPaise?: number;
  totalAmountPaise: number;
  paidAmountPaise?: number;
  status: 'DRAFT' | 'SENT' | 'PAID' | 'OVERDUE';
}

export interface WorkshopPaymentDto {
  id: string;
  paymentId: string;
  invoiceNumber: string;
  customerName: string;
  amountPaise: number;
  paymentMethod: 'UPI' | 'CASH' | 'CARD' | 'NET_BANKING';
  transactionReference: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';
  paidAt: string;
}

export interface WorkshopExpenseDto {
  id: string;
  title: string;
  category:
    | 'Workshop Rent'
    | 'Electricity & Utilities'
    | 'Equipment Maintenance'
    | 'Consumables & Shop Supplies'
    | 'Supplier Payments'
    | 'Staff Salaries'
    | 'Vendor Invoices'
    | 'Staff Welfare';
  amountPaise: number;
  date: string;
  vendorOrRecipient: string;
  invoiceOrReceiptRef: string;
  recordedBy: string;
}

export interface InternalMechanic {
  id: string;
  fullName: string;
  specialization: string;
  phone: string;
  assignedBay: string;
  isActive: boolean;
}

export interface StaffAccountRecord {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  phone: string;
  isActive: boolean;
  permissions: string[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface BusinessSettingsState {
  workshopName: string;
  address: string;
  phone: string;
  email: string;
  operatingHours: string;
  fridayNote: string;
  gstEnabled: boolean;
  gstRatePercent: number;
  gstin: string;
  invoicePrefix: string;
  invoiceTerms: string;
  googleReviewUrl?: string;
  managerMaxDiscountPercent: number;
  managerMaxDiscountPaise: number;
  servicePricing: Array<{
    serviceId: string;
    name: string;
    category: string;
    basePricePaise: number;
    duration: string;
    isActive: boolean;
  }>;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  createdAt: string;
}

export interface FeedbackLinkAccessDto {
  jobCardNumber: string;
  customerName: string;
  carModel: string;
  registrationNumber: string;
  deliveredAt?: string;
  alreadySubmitted: boolean;
  googleReviewUrl: string;
  existingFeedback?: {
    overallRating: number;
    serviceQualityRating: number;
    staffBehaviourRating: number;
    pricingRating: number;
    deliveryRating: number;
    comment: string;
    publicConsent: boolean;
    submittedAt: string;
  };
}

export interface CustomerFeedbackDto {
  id: string;
  jobCardId: string;
  jobCardNumber: string;
  invoiceId?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  registrationNumber: string;
  carModel: string;
  overallRating: number;
  serviceQualityRating: number;
  staffBehaviourRating: number;
  pricingRating: number;
  deliveryRating: number;
  comment: string;
  language: 'en' | 'hi';
  publicConsent: boolean;
  adminApprovedForPublic: boolean;
  approvedAt?: string;
  isLowRatingAlert: boolean;
  resolutionStatus: 'none' | 'open' | 'in_progress' | 'resolved';
  resolutionNotes: string;
  resolvedByName?: string;
  resolvedAt?: string;
  submittedAt: string;
}

export interface PublicTestimonialDto {
  id: string;
  customerDisplayName: string;
  carModel: string;
  overallRating: number;
  serviceQualityRating: number;
  comment: string;
  submittedAt: string;
}

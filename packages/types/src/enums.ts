// ──────────────────────────────────────────────
// Enums — Single source of truth for all
// status values, roles, and categorical types
// ──────────────────────────────────────────────

/**
 * User roles in the system.
 * IMPORTANT: There is NO mechanic role.
 * Supervisors manage all workshop operations on behalf of staff.
 */
export enum UserRole {
  CUSTOMER = 'customer',
  SUPERVISOR = 'supervisor',
  OWNER = 'owner',
}

/** Booking lifecycle states */
export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

/** Job card lifecycle states — managed by Supervisor */
export enum JobCardStatus {
  CREATED = 'created',
  DIAGNOSIS = 'diagnosis',
  WAITING_FOR_PARTS = 'waiting_for_parts',
  IN_PROGRESS = 'in_progress',
  QUALITY_CHECK = 'quality_check',
  COMPLETED = 'completed',
  DELIVERED = 'delivered',
}

/** Payment status */
export enum PaymentStatus {
  PENDING = 'pending',
  PARTIAL = 'partial',
  PAID = 'paid',
  REFUNDED = 'refunded',
  FAILED = 'failed',
}

/** Invoice status */
export enum InvoiceStatus {
  DRAFT = 'draft',
  ISSUED = 'issued',
  PAID = 'paid',
  OVERDUE = 'overdue',
  CANCELLED = 'cancelled',
}

/** Vehicle fuel types */
export enum FuelType {
  PETROL = 'petrol',
  DIESEL = 'diesel',
  CNG = 'cng',
  ELECTRIC = 'electric',
  HYBRID = 'hybrid',
}

/** Inventory stock alert levels */
export enum StockLevel {
  IN_STOCK = 'in_stock',
  LOW_STOCK = 'low_stock',
  OUT_OF_STOCK = 'out_of_stock',
}

/** Service categories */
export enum ServiceCategory {
  GENERAL_SERVICE = 'general_service',
  ENGINE = 'engine',
  TRANSMISSION = 'transmission',
  BRAKES = 'brakes',
  ELECTRICAL = 'electrical',
  BODY_WORK = 'body_work',
  AC = 'ac',
  TYRES = 'tyres',
  SUSPENSION = 'suspension',
  DIAGNOSTICS = 'diagnostics',
  OTHER = 'other',
}

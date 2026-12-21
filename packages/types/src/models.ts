// ──────────────────────────────────────────────
// Domain Models — TypeScript interfaces matching
// the database schema (defined in Phase 1)
// ──────────────────────────────────────────────

import {
  UserRole,
  BookingStatus,
  JobCardStatus,
  PaymentStatus,
  InvoiceStatus,
  FuelType,
  StockLevel,
  ServiceCategory,
} from './enums';

// ── Base ─────────────────────────────────────

/** Fields present on every database row */
export interface BaseModel {
  id: string;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

// ── Users & Auth ─────────────────────────────

export interface UserProfile extends BaseModel {
  auth_id: string; // Auth User ID
  role: UserRole;
  full_name: string;
  email: string | null;
  phone: string;
  avatar_url: string | null;
  is_active: boolean;
}

// ── Vehicles ─────────────────────────────────

export interface Vehicle extends BaseModel {
  customer_id: string;
  registration_number: string;
  make: string;
  model: string;
  year: number;
  fuel_type: FuelType;
  vin: string | null;
  color: string | null;
  odometer_km: number | null;
}

// ── Services ─────────────────────────────────

export interface ServiceType extends BaseModel {
  name: string;
  description: string | null;
  category: ServiceCategory;
  base_price: number; // in paise (INR × 100)
  estimated_hours: number;
  is_active: boolean;
}

// ── Bookings ─────────────────────────────────

export interface Booking extends BaseModel {
  customer_id: string;
  vehicle_id: string;
  service_type_id: string;
  status: BookingStatus;
  preferred_date: string; // ISO date
  preferred_time_slot: string | null;
  notes: string | null;
  confirmed_by: string | null; // supervisor user_id
}

// ── Job Cards ────────────────────────────────

export interface JobCard extends BaseModel {
  booking_id: string | null;
  vehicle_id: string;
  customer_id: string;
  assigned_supervisor_id: string;
  status: JobCardStatus;
  diagnosis_notes: string | null;
  work_performed: string | null;
  estimated_completion: string | null;
  actual_completion: string | null;
  odometer_in: number | null;
  odometer_out: number | null;
}

/** Line items on a job card (parts + labor) */
export interface JobCardItem extends BaseModel {
  job_card_id: string;
  inventory_item_id: string | null; // null for labor-only items
  description: string;
  quantity: number;
  unit_price: number; // paise
  is_labor: boolean;
}

// ── Inventory ────────────────────────────────

export interface InventoryItem extends BaseModel {
  part_number: string;
  name: string;
  description: string | null;
  category: string;
  unit_price: number; // paise
  cost_price: number; // paise
  quantity_in_stock: number;
  reorder_level: number;
  stock_level: StockLevel;
  supplier: string | null;
}

// ── Invoices & Payments ──────────────────────

export interface Invoice extends BaseModel {
  job_card_id: string;
  customer_id: string;
  invoice_number: string;
  status: InvoiceStatus;
  subtotal: number; // paise
  tax_amount: number; // paise
  discount_amount: number; // paise
  total_amount: number; // paise
  due_date: string | null;
  notes: string | null;
}

export interface Payment extends BaseModel {
  invoice_id: string;
  amount: number; // paise
  status: PaymentStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  payment_method: string | null;
}

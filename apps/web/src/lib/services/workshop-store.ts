import mongoose from 'mongoose';
import {
  DEFAULT_MANAGER_PERMISSIONS,
  ALL_PERMISSIONS,
  UserRole,
  sanitizeManagerPermissions,
} from '@/lib/auth/permissions';
import type { SessionPayload } from '@/lib/auth/token';
import { WORKSHOP_CONFIG } from '@/lib/config';
import {
  validateEmailAddress,
  validateIndianMobile,
  validateMeaningfulName,
} from '@/lib/validation';
import {
  SERVICE_CATALOG_DEFAULTS,
  type AuditLogEntry,
  type BusinessSettingsState,
  type InternalMechanic,
  type StaffAccountRecord,
  type WorkshopBookingDto,
  type WorkshopCustomerRecord,
  type WorkshopExpenseDto,
  type WorkshopInventoryRecord,
  type WorkshopInvoiceDto,
  type WorkshopJobCardDto,
  type WorkshopPaymentDto,
  type WorkshopVehicleDto,
} from '@/lib/domain-types';
import {
  INITIAL_BOOKINGS,
  INITIAL_CUSTOMERS,
  INITIAL_VEHICLES,
  INITIAL_JOB_CARDS,
  INITIAL_INVENTORY,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_EXPENSES,
  INITIAL_MECHANICS,
} from '@/lib/mock-data';
import {
  DatabaseUnavailableError,
  connectToDatabase,
  isDemoModeEnabled,
  requireStorageMode,
} from '@/lib/db/mongodb';
import { UserModel } from '@/lib/db/models/user.model';
import { BusinessSettingsModel } from '@/lib/db/models/settings.model';
import { AuditLogModel } from '@/lib/db/models/audit-log.model';
import { MechanicModel } from '@/lib/db/models/mechanic.model';
import { hashPassword, verifyPassword } from '@/lib/auth/password';

export type {
  AuditLogEntry,
  BusinessSettingsState,
  InternalMechanic,
  StaffAccountRecord,
};

export interface WorkshopDemoStore {
  staffUsers: Array<StaffAccountRecord & { passwordPlainDemo?: string; passwordHash?: string }>;
  settings: BusinessSettingsState;
  auditLogs: AuditLogEntry[];
  mechanics: InternalMechanic[];
  bookings: WorkshopBookingDto[];
  customers: WorkshopCustomerRecord[];
  vehicles: WorkshopVehicleDto[];
  jobCards: WorkshopJobCardDto[];
  inventory: WorkshopInventoryRecord[];
  invoices: WorkshopInvoiceDto[];
  payments: WorkshopPaymentDto[];
  expenses: WorkshopExpenseDto[];
}

declare global {
  // eslint-disable-next-line no-var
  var srmDemoStore: WorkshopDemoStore | undefined;
}

export function buildDefaultBusinessSettings(): BusinessSettingsState {
  return {
    workshopName: WORKSHOP_CONFIG.name,
    address: WORKSHOP_CONFIG.address,
    phone: WORKSHOP_CONFIG.phone,
    email: WORKSHOP_CONFIG.email,
    operatingHours: WORKSHOP_CONFIG.operatingHours.weekdays,
    fridayNote: WORKSHOP_CONFIG.operatingHours.friday,
    gstEnabled: true,
    gstRatePercent: 18,
    gstin: WORKSHOP_CONFIG.gstin,
    invoicePrefix: 'INV-2026-',
    invoiceTerms: 'All services follow approved digital job cards with itemized GST billing.',
    managerMaxDiscountPercent: 10,
    managerMaxDiscountPaise: 100000,
    servicePricing: SERVICE_CATALOG_DEFAULTS.map((s) => ({
      serviceId: s.id,
      name: s.name,
      category: s.category,
      basePricePaise: s.defaultBasePricePaise,
      duration: s.duration,
      isActive: true,
    })),
  };
}

function createInitialDemoStore(): WorkshopDemoStore {
  return {
    staffUsers: [
      {
        id: 'usr-owner-01',
        fullName: 'Ramesh Sharma (Admin)',
        email: 'owner@shreerammotors.in',
        role: 'OWNER',
        phone: '+91 98000 00001',
        isActive: true,
        permissions: [...ALL_PERMISSIONS],
        passwordPlainDemo: 'Password@123',
        createdAt: '2026-10-01T09:00:00Z',
      },
      {
        id: 'usr-manager-01',
        fullName: 'Karan Verma (Manager)',
        email: 'supervisor@shreerammotors.in',
        role: 'SUPERVISOR',
        phone: '+91 98000 00002',
        isActive: true,
        permissions: [...DEFAULT_MANAGER_PERMISSIONS],
        passwordPlainDemo: 'Password@123',
        createdAt: '2026-10-05T09:00:00Z',
      },
    ],
    settings: buildDefaultBusinessSettings(),
    auditLogs: [
      {
        id: 'aud-01',
        actorId: 'usr-owner-01',
        actorEmail: 'owner@shreerammotors.in',
        actorName: 'Ramesh Sharma (Admin)',
        actorRole: 'OWNER',
        action: 'SETTINGS_INITIALIZED',
        resourceType: 'BusinessSettings',
        summary: 'Configured Manager discount cap at 10% / ₹1,000 and GST at 18%.',
        createdAt: '2026-12-07T10:00:00Z',
      },
    ],
    mechanics: structuredClone(INITIAL_MECHANICS),
    bookings: structuredClone(INITIAL_BOOKINGS),
    customers: structuredClone(INITIAL_CUSTOMERS),
    vehicles: structuredClone(INITIAL_VEHICLES),
    jobCards: structuredClone(INITIAL_JOB_CARDS),
    inventory: structuredClone(INITIAL_INVENTORY),
    invoices: structuredClone(INITIAL_INVOICES),
    payments: structuredClone(INITIAL_PAYMENTS),
    expenses: structuredClone(INITIAL_EXPENSES),
  };
}

/**
 * Isolated non-production development demo store.
 * Throws DatabaseUnavailableError if called without explicit ALLOW_DEMO_MODE=true or in production.
 */
export function getDemoStore(): WorkshopDemoStore {
  if (!isDemoModeEnabled()) {
    throw new DatabaseUnavailableError(
      'DATABASE_NOT_CONFIGURED',
      'In-memory demo store is disabled. Configure MONGODB_URI for persistent database operations.',
    );
  }
  if (!global.srmDemoStore) {
    global.srmDemoStore = createInitialDemoStore();
  }
  return global.srmDemoStore;
}

export async function recordAuditLog(params: {
  actor: Pick<SessionPayload, 'userId' | 'email' | 'fullName' | 'role'>;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<AuditLogEntry> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const doc = await AuditLogModel.create({
      actorId: params.actor.userId,
      actorEmail: params.actor.email,
      actorName: params.actor.fullName,
      actorRole: params.actor.role,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId || undefined,
      summary: params.summary,
      metadata: params.metadata || {},
    });
    return {
      id: doc._id.toString(),
      actorId: doc.actorId,
      actorEmail: doc.actorEmail,
      actorName: doc.actorName,
      actorRole: doc.actorRole,
      action: doc.action,
      resourceType: doc.resourceType,
      resourceId: doc.resourceId || undefined,
      summary: doc.summary,
      createdAt: (doc.createdAt || new Date()).toISOString(),
    };
  }

  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorId: params.actor.userId,
    actorEmail: params.actor.email,
    actorName: params.actor.fullName,
    actorRole: params.actor.role,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    summary: params.summary,
    createdAt: new Date().toISOString(),
  };

  const store = getDemoStore();
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 200) store.auditLogs.length = 200;
  return entry;
}

export async function authenticateStaffUser(
  email: string,
  password: string,
): Promise<{
  user?: StaffAccountRecord;
  errorCode?: string;
  errorMessage?: string;
}> {
  const mode = await requireStorageMode();
  const cleanEmail = email.trim().toLowerCase();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const user = await UserModel.findOne({ email: cleanEmail }).select('+passwordHash');
    if (!user) {
      return { errorCode: 'INVALID_CREDENTIALS', errorMessage: 'Invalid email or password' };
    }
    if (!user.isActive) {
      return {
        errorCode: 'ACCOUNT_DISABLED',
        errorMessage: 'Account is deactivated. Contact the Workshop Admin.',
      };
    }
    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return { errorCode: 'INVALID_CREDENTIALS', errorMessage: 'Invalid email or password' };
    }
    user.lastLoginAt = new Date();
    await user.save();
    return {
      user: {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        permissions:
          user.role === 'OWNER'
            ? [...ALL_PERMISSIONS]
            : sanitizeManagerPermissions(user.permissions),
        lastLoginAt: user.lastLoginAt?.toISOString(),
        createdAt: (user.createdAt || new Date()).toISOString(),
      },
    };
  }

  const store = getDemoStore();
  const user = store.staffUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return { errorCode: 'INVALID_CREDENTIALS', errorMessage: 'Invalid email or password' };
  }
  if (!user.isActive) {
    return {
      errorCode: 'ACCOUNT_DISABLED',
      errorMessage: 'Account is deactivated. Contact the Workshop Admin.',
    };
  }

  let valid = false;
  if (user.passwordHash) {
    valid = await verifyPassword(password, user.passwordHash);
  } else if (user.passwordPlainDemo) {
    valid = password === user.passwordPlainDemo;
  }

  if (!valid) {
    return { errorCode: 'INVALID_CREDENTIALS', errorMessage: 'Invalid email or password' };
  }

  user.lastLoginAt = new Date().toISOString();
  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      phone: user.phone,
      isActive: user.isActive,
      permissions:
        user.role === 'OWNER' ? [...ALL_PERMISSIONS] : sanitizeManagerPermissions(user.permissions),
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    },
  };
}

export async function getLiveUserAuthState(userId: string): Promise<{
  found: boolean;
  isActive: boolean;
  role?: UserRole;
  permissions?: string[];
}> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return { found: false, isActive: false };
    }
    await connectToDatabase();
    const doc = await UserModel.findById(userId).select('isActive role permissions').lean();
    if (!doc) return { found: false, isActive: false };
    return {
      found: true,
      isActive: Boolean(doc.isActive),
      role: doc.role,
      permissions:
        doc.role === 'OWNER'
          ? [...ALL_PERMISSIONS]
          : sanitizeManagerPermissions(doc.permissions),
    };
  }

  const target = getDemoStore().staffUsers.find((u) => u.id === userId);
  if (!target) return { found: false, isActive: false };
  return {
    found: true,
    isActive: target.isActive,
    role: target.role,
    permissions:
      target.role === 'OWNER'
        ? [...ALL_PERMISSIONS]
        : sanitizeManagerPermissions(target.permissions),
  };
}

export async function listStaffAccounts(): Promise<StaffAccountRecord[]> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((u) => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      phone: u.phone,
      isActive: u.isActive,
      permissions:
        u.role === 'OWNER' ? [...ALL_PERMISSIONS] : sanitizeManagerPermissions(u.permissions),
      lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : undefined,
      createdAt: (u.createdAt ? new Date(u.createdAt) : new Date()).toISOString(),
    }));
  }

  return getDemoStore().staffUsers.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    phone: u.phone,
    isActive: u.isActive,
    permissions:
      u.role === 'OWNER' ? [...ALL_PERMISSIONS] : sanitizeManagerPermissions(u.permissions),
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  }));
}

export async function createManagerAccount(params: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  permissions?: string[];
  createdBy: SessionPayload;
}): Promise<{ user?: StaffAccountRecord; errorCode?: string; errorMessage?: string }> {
  const nameRes = validateMeaningfulName(params.fullName, { labelEn: 'Full name', minLen: 2, maxLen: 100 });
  const emailRes = validateEmailAddress(params.email, { required: true });
  const phoneRes = validateIndianMobile(params.phone, { required: true });
  if (!nameRes.valid || !emailRes.valid || !phoneRes.valid || !params.password.trim() || params.password.length < 8) {
    return {
      errorCode: 'VALIDATION_FAILED',
      errorMessage: nameRes.error || emailRes.error || phoneRes.error || 'Password must be at least 8 characters.',
    };
  }
  const mode = await requireStorageMode();
  const cleanEmail = emailRes.value;
  const cleanPhone = phoneRes.value;
  const safePermissions = sanitizeManagerPermissions(params.permissions);
  const passwordHash = await hashPassword(params.password);

  if (mode === 'mongodb') {
    await connectToDatabase();
    const existing = await UserModel.findOne({ email: cleanEmail });
    if (existing) {
      return {
        errorCode: 'DUPLICATE_EMAIL',
        errorMessage: `An account with ${cleanEmail} already exists.`,
      };
    }
    const createdByObjId = mongoose.Types.ObjectId.isValid(params.createdBy.userId)
      ? params.createdBy.userId
      : undefined;

    const created = await UserModel.create({
      fullName: nameRes.value,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
      role: 'SUPERVISOR',
      isActive: true,
      permissions: safePermissions,
      createdBy: createdByObjId,
    });
    return {
      user: {
        id: created._id.toString(),
        fullName: created.fullName,
        email: created.email,
        role: created.role,
        phone: created.phone,
        isActive: created.isActive,
        permissions: safePermissions,
        createdAt: (created.createdAt || new Date()).toISOString(),
      },
    };
  }

  const store = getDemoStore();
  if (store.staffUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return {
      errorCode: 'DUPLICATE_EMAIL',
      errorMessage: `An account with ${cleanEmail} already exists.`,
    };
  }

  const newUser: StaffAccountRecord & { passwordHash?: string } = {
    id: `usr-mgr-${Date.now()}`,
    fullName: params.fullName.trim(),
    email: cleanEmail,
    role: 'SUPERVISOR',
    phone: params.phone.trim(),
    isActive: true,
    permissions: safePermissions,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  store.staffUsers.unshift(newUser);
  return {
    user: {
      id: newUser.id,
      fullName: newUser.fullName,
      email: newUser.email,
      role: newUser.role,
      phone: newUser.phone,
      isActive: newUser.isActive,
      permissions: newUser.permissions,
      createdAt: newUser.createdAt,
    },
  };
}

export async function updateManagerAccount(params: {
  userId: string;
  isActive?: boolean;
  permissions?: string[];
}): Promise<{ user?: StaffAccountRecord; errorCode?: string; errorMessage?: string }> {
  const mode = await requireStorageMode();
  const safePermissions = params.permissions
    ? sanitizeManagerPermissions(params.permissions)
    : undefined;

  if (mode === 'mongodb') {
    if (!mongoose.Types.ObjectId.isValid(params.userId)) {
      return { errorCode: 'NOT_FOUND', errorMessage: 'User account not found' };
    }
    await connectToDatabase();
    const target = await UserModel.findById(params.userId);
    if (!target) {
      return { errorCode: 'NOT_FOUND', errorMessage: 'User account not found' };
    }
    if (target.role === 'OWNER') {
      return {
        errorCode: 'CANNOT_MODIFY_OWNER',
        errorMessage: 'Owner/Admin permissions cannot be restricted or deactivated here.',
      };
    }
    if (typeof params.isActive === 'boolean') target.isActive = params.isActive;
    if (safePermissions) target.permissions = safePermissions;
    await target.save();
    return {
      user: {
        id: target._id.toString(),
        fullName: target.fullName,
        email: target.email,
        role: target.role,
        phone: target.phone,
        isActive: target.isActive,
        permissions: sanitizeManagerPermissions(target.permissions),
        createdAt: (target.createdAt || new Date()).toISOString(),
      },
    };
  }

  const store = getDemoStore();
  const target = store.staffUsers.find((u) => u.id === params.userId);
  if (!target) {
    return { errorCode: 'NOT_FOUND', errorMessage: 'User account not found' };
  }
  if (target.role === 'OWNER') {
    return {
      errorCode: 'CANNOT_MODIFY_OWNER',
      errorMessage: 'Owner/Admin permissions cannot be restricted or deactivated here.',
    };
  }
  if (typeof params.isActive === 'boolean') target.isActive = params.isActive;
  if (safePermissions) target.permissions = safePermissions;

  return {
    user: {
      id: target.id,
      fullName: target.fullName,
      email: target.email,
      role: target.role,
      phone: target.phone,
      isActive: target.isActive,
      permissions: sanitizeManagerPermissions(target.permissions),
      lastLoginAt: target.lastLoginAt,
      createdAt: target.createdAt,
    },
  };
}

export async function getBusinessSettings(): Promise<BusinessSettingsState> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    let doc = await BusinessSettingsModel.findOne({ key: 'default' }).lean();
    if (!doc) {
      const defaults = buildDefaultBusinessSettings();
      doc = (await BusinessSettingsModel.create({ key: 'default', ...defaults })).toObject();
    }
    return {
      workshopName: doc.workshopName,
      address: doc.address,
      phone: doc.phone,
      email: doc.email,
      operatingHours: doc.operatingHours,
      fridayNote: doc.fridayNote,
      gstEnabled: doc.gstEnabled,
      gstRatePercent: doc.gstRatePercent,
      gstin: doc.gstin,
      invoicePrefix: doc.invoicePrefix,
      invoiceTerms: doc.invoiceTerms,
      googleReviewUrl: doc.googleReviewUrl || '',
      managerMaxDiscountPercent: doc.managerMaxDiscountPercent,
      managerMaxDiscountPaise: doc.managerMaxDiscountPaise,
      servicePricing: doc.servicePricing || [],
    };
  }

  return getDemoStore().settings;
}

export async function updateBusinessSettings(
  updates: Partial<BusinessSettingsState>,
  updatedById: string,
): Promise<BusinessSettingsState> {
  const mode = await requireStorageMode();
  const current = await getBusinessSettings();
  const next: BusinessSettingsState = {
    ...current,
    ...updates,
    gstRatePercent:
      typeof updates.gstRatePercent === 'number'
        ? Math.min(28, Math.max(0, updates.gstRatePercent))
        : current.gstRatePercent,
    managerMaxDiscountPercent:
      typeof updates.managerMaxDiscountPercent === 'number'
        ? Math.min(100, Math.max(0, updates.managerMaxDiscountPercent))
        : current.managerMaxDiscountPercent,
    managerMaxDiscountPaise:
      typeof updates.managerMaxDiscountPaise === 'number'
        ? Math.max(0, updates.managerMaxDiscountPaise)
        : current.managerMaxDiscountPaise,
  };

  if (mode === 'mongodb') {
    await connectToDatabase();
    const updatedBy = mongoose.Types.ObjectId.isValid(updatedById) ? updatedById : undefined;
    await BusinessSettingsModel.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...next, ...(updatedBy ? { updatedBy } : {}) } },
      { upsert: true, new: true },
    );
    return next;
  }

  getDemoStore().settings = next;
  return next;
}

export async function listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
  return queryAuditLogs({ limit });
}

export async function queryAuditLogs(params?: {
  role?: string;
  category?: string;
  q?: string;
  from?: string;
  to?: string;
  limit?: number;
}): Promise<AuditLogEntry[]> {
  const mode = await requireStorageMode();
  const limit = Math.min(300, Math.max(10, Number(params?.limit) || 100));
  const role = params?.role?.toUpperCase();
  const category = (params?.category || 'all').toLowerCase();
  const q = (params?.q || '').trim();

  const categoryActionPatterns: Record<string, RegExp> = {
    purchases: /PURCHASE/i,
    stock: /STOCK|INVENTORY|CONSUME|JOB_CARD_PLAN|COUNTER_RETURN/i,
    estimates: /ESTIMATE/i,
    discounts: /DISCOUNT/i,
    invoices: /INVOICE|COUNTER_SALE/i,
    payments: /PAYMENT/i,
  };

  if (mode === 'mongodb') {
    await connectToDatabase();
    const filter: Record<string, unknown> = {};
    if (role === 'OWNER' || role === 'SUPERVISOR') {
      filter.actorRole = role;
    }
    if (category !== 'all' && categoryActionPatterns[category]) {
      filter.action = { $regex: categoryActionPatterns[category] };
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: escaped, $options: 'i' };
      filter.$or = [
        { actorName: regex },
        { actorEmail: regex },
        { action: regex },
        { resourceType: regex },
        { resourceId: regex },
        { summary: regex },
      ];
    }
    const start =
      params?.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)
        ? new Date(`${params.from}T00:00:00.000+05:30`)
        : undefined;
    const end =
      params?.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)
        ? new Date(`${params.to}T23:59:59.999+05:30`)
        : undefined;
    if (start || end) {
      const createdAt: Record<string, Date> = {};
      if (start && Number.isFinite(start.getTime())) createdAt.$gte = start;
      if (end && Number.isFinite(end.getTime())) createdAt.$lte = end;
      if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;
    }

    const docs = await AuditLogModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map((d) => ({
      id: d._id.toString(),
      actorId: d.actorId,
      actorEmail: d.actorEmail,
      actorName: d.actorName,
      actorRole: d.actorRole,
      action: d.action,
      resourceType: d.resourceType,
      resourceId: d.resourceId || undefined,
      summary: d.summary,
      createdAt: (d.createdAt ? new Date(d.createdAt) : new Date()).toISOString(),
    }));
  }

  return getDemoStore().auditLogs.slice(0, limit);
}

export async function listMechanics(): Promise<InternalMechanic[]> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const docs = await MechanicModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((m) => ({
      id: m._id.toString(),
      fullName: m.fullName,
      specialization: m.specialization,
      phone: m.phone || '',
      assignedBay: m.assignedBay,
      isActive: m.isActive,
    }));
  }

  return getDemoStore().mechanics;
}

export async function addInternalMechanic(params: {
  fullName: string;
  specialization: string;
  phone: string;
  assignedBay: string;
}): Promise<InternalMechanic> {
  const mode = await requireStorageMode();

  if (mode === 'mongodb') {
    await connectToDatabase();
    const created = await MechanicModel.create({
      fullName: params.fullName.trim(),
      specialization: params.specialization.trim(),
      phone: params.phone.trim(),
      assignedBay: params.assignedBay.trim(),
      isActive: true,
    });
    return {
      id: created._id.toString(),
      fullName: created.fullName,
      specialization: created.specialization,
      phone: created.phone || '',
      assignedBay: created.assignedBay,
      isActive: created.isActive,
    };
  }

  const created: InternalMechanic = {
    id: `mech-${Date.now()}`,
    fullName: params.fullName.trim(),
    specialization: params.specialization.trim(),
    phone: params.phone.trim(),
    assignedBay: params.assignedBay.trim(),
    isActive: true,
  };
  getDemoStore().mechanics.unshift(created);
  return created;
}

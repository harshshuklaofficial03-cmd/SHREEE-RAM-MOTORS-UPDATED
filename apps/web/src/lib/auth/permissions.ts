// ──────────────────────────────────────────────
// Role-Based Access Control (RBAC) Matrix — Shree Ram Motors
// Admin = OWNER (Business Owner)
// Manager = SUPERVISOR (Daily Workshop Operations)
// Mechanics have NO login accounts (managed internally by Manager/Admin).
// ──────────────────────────────────────────────

export type UserRole = 'OWNER' | 'SUPERVISOR';

export const PERMISSIONS = {
  // Operational permissions (Admin + Manager within limits)
  BOOKINGS_MANAGE: 'bookings:manage',
  CUSTOMERS_MANAGE: 'customers:manage',
  VEHICLES_MANAGE: 'vehicles:manage',
  JOB_CARDS_MANAGE: 'job_cards:manage',
  MECHANICS_ASSIGN: 'mechanics:assign',
  ESTIMATES_MANAGE: 'estimates:manage',
  INVENTORY_AVAILABILITY_READ: 'inventory:availability:read',
  INVENTORY_CONSUME: 'inventory:consume',
  INVOICES_GENERATE: 'invoices:generate',
  PAYMENTS_COLLECT: 'payments:collect',
  REPORTS_DAILY_OPS_READ: 'reports:daily_ops:read',

  // Strictly Admin-only (OWNER) permissions — NEVER granted to Manager
  FINANCE_PROFITABILITY_READ: 'finance:profitability:read',
  INVENTORY_COST_READ: 'inventory:cost:read',
  SUPPLIER_PAYMENTS_MANAGE: 'suppliers:payments:manage',
  STAFF_SALARIES_MANAGE: 'staff:salaries:manage',
  DISCOUNT_APPROVE: 'discounts:approve',
  SERVICE_PRICING_MANAGE: 'pricing:service:manage',
  TAX_INVOICE_SETTINGS_MANAGE: 'settings:tax_invoice:manage',
  USERS_PERMISSIONS_MANAGE: 'users:permissions:manage',
  AUDIT_LOGS_READ: 'audit:logs:read',
  BUSINESS_SETTINGS_MANAGE: 'settings:business:manage',
  FEEDBACK_MANAGE: 'feedback:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Permissions that Manager (SUPERVISOR) is strictly forbidden from holding */
export const ADMIN_ONLY_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  PERMISSIONS.FINANCE_PROFITABILITY_READ,
  PERMISSIONS.INVENTORY_COST_READ,
  PERMISSIONS.SUPPLIER_PAYMENTS_MANAGE,
  PERMISSIONS.STAFF_SALARIES_MANAGE,
  PERMISSIONS.DISCOUNT_APPROVE,
  PERMISSIONS.SERVICE_PRICING_MANAGE,
  PERMISSIONS.TAX_INVOICE_SETTINGS_MANAGE,
  PERMISSIONS.USERS_PERMISSIONS_MANAGE,
  PERMISSIONS.AUDIT_LOGS_READ,
  PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  PERMISSIONS.FEEDBACK_MANAGE,
]);

/** Configurable operational permissions that Admin can toggle per Manager account */
export const MANAGER_CONFIGURABLE_PERMISSIONS: readonly {
  key: Permission;
  label: string;
  description: string;
}[] = [
  {
    key: PERMISSIONS.BOOKINGS_MANAGE,
    label: 'Bookings & Appointments',
    description: 'Confirm, schedule, and manage customer booking slots',
  },
  {
    key: PERMISSIONS.CUSTOMERS_MANAGE,
    label: 'Customers & Walk-Ins',
    description: 'Register walk-in customers and edit contact details',
  },
  {
    key: PERMISSIONS.VEHICLES_MANAGE,
    label: 'Vehicle Registry',
    description: 'Add and update customer vehicles and odometer readings',
  },
  {
    key: PERMISSIONS.JOB_CARDS_MANAGE,
    label: 'Job Cards, Inspection & Delivery',
    description: 'Create job cards, run inspections, quality checks, and vehicle handover',
  },
  {
    key: PERMISSIONS.MECHANICS_ASSIGN,
    label: 'Internal Mechanic Assignment',
    description: 'Assign workshop technicians to bays and active job cards',
  },
  {
    key: PERMISSIONS.ESTIMATES_MANAGE,
    label: 'Repair Estimates',
    description: 'Prepare repair estimates and log customer approvals',
  },
  {
    key: PERMISSIONS.INVENTORY_CONSUME,
    label: 'Spare Parts Consumption',
    description: 'Check stock availability and issue spare parts to job cards (no cost prices)',
  },
  {
    key: PERMISSIONS.INVOICES_GENERATE,
    label: 'Invoice Generation & Capped Discounts',
    description: 'Generate customer GST invoices and apply discounts within owner limits',
  },
  {
    key: PERMISSIONS.PAYMENTS_COLLECT,
    label: 'Customer Payment Collection',
    description: 'Record UPI, cash, and card counter settlements',
  },
  {
    key: PERMISSIONS.REPORTS_DAILY_OPS_READ,
    label: 'Daily Operational Reports',
    description: 'View daily floor throughput and job status counts (no profitability data)',
  },
];

export const DEFAULT_MANAGER_PERMISSIONS: Permission[] = [
  PERMISSIONS.BOOKINGS_MANAGE,
  PERMISSIONS.CUSTOMERS_MANAGE,
  PERMISSIONS.VEHICLES_MANAGE,
  PERMISSIONS.JOB_CARDS_MANAGE,
  PERMISSIONS.MECHANICS_ASSIGN,
  PERMISSIONS.ESTIMATES_MANAGE,
  PERMISSIONS.INVENTORY_AVAILABILITY_READ,
  PERMISSIONS.INVENTORY_CONSUME,
  PERMISSIONS.INVOICES_GENERATE,
  PERMISSIONS.PAYMENTS_COLLECT,
  PERMISSIONS.REPORTS_DAILY_OPS_READ,
];

export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

export function sanitizeManagerPermissions(input?: readonly string[]): Permission[] {
  const base = input && input.length > 0 ? input : DEFAULT_MANAGER_PERMISSIONS;
  const validSet = new Set<string>(ALL_PERMISSIONS);
  const filtered = base.filter(
    (p): p is Permission => validSet.has(p) && !ADMIN_ONLY_PERMISSIONS.has(p as Permission),
  );
  // Availability read is always implied if consume is enabled
  if (
    filtered.includes(PERMISSIONS.INVENTORY_CONSUME) &&
    !filtered.includes(PERMISSIONS.INVENTORY_AVAILABILITY_READ)
  ) {
    filtered.push(PERMISSIONS.INVENTORY_AVAILABILITY_READ);
  }
  return Array.from(new Set(filtered));
}

export function getEffectivePermissions(role: UserRole, customPermissions?: string[]): Permission[] {
  if (role === 'OWNER') {
    return ALL_PERMISSIONS;
  }
  return sanitizeManagerPermissions(customPermissions);
}

export function hasPermission(
  role: UserRole,
  permission: Permission,
  customPermissions?: string[],
): boolean {
  if (role === 'OWNER') return true;
  if (ADMIN_ONLY_PERMISSIONS.has(permission)) return false;
  return getEffectivePermissions(role, customPermissions).includes(permission);
}

export function getRoleDisplayLabel(role: UserRole): string {
  return role === 'OWNER' ? 'Admin (Owner)' : 'Manager (Supervisor)';
}

/** Routes strictly restricted to Admin (OWNER) */
export const ADMIN_ONLY_ROUTES = [
  '/dashboard/expenses',
  '/dashboard/finance',
  '/dashboard/payroll',
  '/dashboard/inventory/purchases',
  '/dashboard/team',
  '/dashboard/settings',
  '/dashboard/feedback',
  '/dashboard/audit-logs',
  '/dashboard/admin',
  '/admin',
  '/owner',
] as const;

const ADMIN_PUBLIC_LOGIN_ALIASES = new Set(['/admin/login', '/owner/login']);

export function isAdminOnlyPath(pathname: string): boolean {
  if (ADMIN_PUBLIC_LOGIN_ALIASES.has(pathname)) {
    return false;
  }
  return ADMIN_ONLY_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function canRoleAccessPath(role: UserRole, pathname: string): boolean {
  if (role === 'OWNER') return true;
  return !isAdminOnlyPath(pathname);
}

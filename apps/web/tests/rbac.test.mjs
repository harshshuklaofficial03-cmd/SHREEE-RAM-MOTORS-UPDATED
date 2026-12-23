import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, '..');
const requireFromWeb = createRequire(path.join(webRoot, 'package.json'));

const moduleCache = new Map();

function loadTsModule(relPathFromSrc) {
  const fullPath = path.resolve(webRoot, 'src', relPathFromSrc);
  if (moduleCache.has(fullPath)) {
    return moduleCache.get(fullPath).exports;
  }

  const source = fs.readFileSync(fullPath, 'utf-8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  moduleCache.set(fullPath, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith('./') || specifier.startsWith('../')) {
      const targetDir = path.dirname(fullPath);
      const candidate = path.resolve(targetDir, specifier);
      const tsFile = candidate.endsWith('.ts') ? candidate : `${candidate}.ts`;
      if (fs.existsSync(tsFile)) {
        return loadTsModule(path.relative(path.resolve(webRoot, 'src'), tsFile));
      }
    }
    if (specifier.startsWith('@/')) {
      const mapped = specifier.slice(2);
      const candidate = path.resolve(webRoot, 'src', `${mapped}.ts`);
      if (fs.existsSync(candidate)) {
        return loadTsModule(`${mapped}.ts`);
      }
    }
    return requireFromWeb(specifier);
  };

  const wrapped = `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`;
  const fn = vm.runInThisContext(wrapped, { filename: fullPath });
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const permissionsMod = loadTsModule('lib/auth/permissions.ts');
const edgeTokenMod = loadTsModule('lib/auth/edge-token.ts');
const tokenMod = loadTsModule('lib/auth/token.ts');
const redactionMod = loadTsModule('lib/auth/redaction.ts');

test('Manager permissions sanitizer strips ALL strictly Admin-only privileges', () => {
  const {
    PERMISSIONS,
    ADMIN_ONLY_PERMISSIONS,
    sanitizeManagerPermissions,
    hasPermission,
  } = permissionsMod;

  const escalatedInput = [
    PERMISSIONS.BOOKINGS_MANAGE,
    PERMISSIONS.FINANCE_PROFITABILITY_READ,
    PERMISSIONS.INVENTORY_COST_READ,
    PERMISSIONS.SUPPLIER_PAYMENTS_MANAGE,
    PERMISSIONS.STAFF_SALARIES_MANAGE,
    PERMISSIONS.DISCOUNT_APPROVE,
    PERMISSIONS.USERS_PERMISSIONS_MANAGE,
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
    PERMISSIONS.AUDIT_LOGS_READ,
    PERMISSIONS.FEEDBACK_MANAGE,
  ];

  const sanitized = sanitizeManagerPermissions(escalatedInput);
  assert.ok(sanitized.includes(PERMISSIONS.BOOKINGS_MANAGE));

  for (const adminPerm of ADMIN_ONLY_PERMISSIONS) {
    assert.equal(sanitized.includes(adminPerm), false, `Must strip ${adminPerm}`);
    assert.equal(
      hasPermission('SUPERVISOR', adminPerm, escalatedInput),
      false,
      `SUPERVISOR must never hold ${adminPerm}`,
    );
  }
});

test('Route access guard blocks confidential routes for Manager and permits them for Admin', () => {
  const { canRoleAccessPath } = permissionsMod;

  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard'), true);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/job-cards'), true);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/supervisor'), true);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/admin/login'), true);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/admin'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/admin/expenses'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/owner'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/expenses'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/finance'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/payroll'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/inventory/purchases'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/team'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/settings'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/feedback'), false);
  assert.equal(canRoleAccessPath('SUPERVISOR', '/dashboard/audit-logs'), false);

  assert.equal(canRoleAccessPath('OWNER', '/admin'), true);
  assert.equal(canRoleAccessPath('OWNER', '/supervisor'), true);
  assert.equal(canRoleAccessPath('OWNER', '/dashboard/expenses'), true);
  assert.equal(canRoleAccessPath('OWNER', '/dashboard/team'), true);
  assert.equal(canRoleAccessPath('OWNER', '/dashboard/settings'), true);
  assert.equal(canRoleAccessPath('OWNER', '/dashboard/feedback'), true);
  assert.equal(canRoleAccessPath('OWNER', '/dashboard/audit-logs'), true);
});

test('Node signSessionToken matches Edge verifySessionTokenEdge and detects tampering', async () => {
  process.env.AUTH_SECRET = 'test_secret_key_for_rbac_verification_32chars';

  const token = tokenMod.signSessionToken({
    userId: 'usr-manager-01',
    email: 'supervisor@shreerammotors.in',
    role: 'SUPERVISOR',
    fullName: 'Karan Verma (Manager)',
    permissions: ['bookings:manage'],
  });

  const nodeVerified = tokenMod.verifySessionToken(token);
  const edgeVerified = await edgeTokenMod.verifySessionTokenEdge(token);

  assert.ok(nodeVerified);
  assert.ok(edgeVerified);
  assert.equal(nodeVerified.role, 'SUPERVISOR');
  assert.equal(edgeVerified.role, 'SUPERVISOR');

  // Tamper payload to attempt role escalation to OWNER
  const [, sig] = token.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ ...nodeVerified, role: 'OWNER' }),
  ).toString('base64url');
  const forgedToken = `${forgedPayload}.${sig}`;

  assert.equal(tokenMod.verifySessionToken(forgedToken), null);
  assert.equal(await edgeTokenMod.verifySessionTokenEdge(forgedToken), null);
});

test('Server redaction strips inventory costPricePaise & customer totalSpentPaise for Manager', () => {
  const { redactInventoryForRole, redactCustomerForRole } = redactionMod;

  const samplePart = {
    id: 'inv-1',
    partNumber: 'SRM-OIL-5W30',
    name: 'Castrol 5W-30',
    category: 'Oils & Fluids',
    quantityInStock: 10,
    reorderLevel: 4,
    unitPricePaise: 245000,
    costPricePaise: 185000,
    supplier: 'Castrol Dist',
    shelfLocation: 'A-1',
    stockLevel: 'IN_STOCK',
  };

  const mgrPart = redactInventoryForRole(samplePart, 'SUPERVISOR');
  const admPart = redactInventoryForRole(samplePart, 'OWNER');

  assert.equal('costPricePaise' in mgrPart, false);
  assert.equal('unitMarginPaise' in mgrPart, false);
  assert.equal('marginPercent' in mgrPart, false);
  assert.equal(mgrPart.unitPricePaise, 245000);

  assert.equal(admPart.costPricePaise, 185000);
  assert.equal(admPart.unitMarginPaise, 60000);

  const sampleCust = {
    id: 'cust-1',
    name: 'Rajesh Sharma',
    phone: '9811244321',
    email: 'rajesh@example.com',
    vehiclesCount: 2,
    totalSpentPaise: 4850000,
    lastVisit: '2026-10-12',
    status: 'ACTIVE',
  };

  assert.equal('totalSpentPaise' in redactCustomerForRole(sampleCust, 'SUPERVISOR'), false);
  assert.equal(redactCustomerForRole(sampleCust, 'OWNER').totalSpentPaise, 4850000);
});

test('Discount policy blocks Manager excess discounts while permitting Admin unrestricted discounts', () => {
  const { evaluateDiscountPolicy } = redactionMod;

  // Within both 10% and ₹1,000 limit
  const withinCap = evaluateDiscountPolicy({
    role: 'SUPERVISOR',
    subtotalPaise: 800000, // ₹8,000
    discountPaise: 80000, // ₹800 (10%)
    managerMaxDiscountPercent: 10,
    managerMaxDiscountPaise: 100000,
  });
  assert.equal(withinCap.allowed, true);
  assert.equal(withinCap.requiresApproval, false);

  // Exceeds percentage (15% > 10%)
  const overPct = evaluateDiscountPolicy({
    role: 'SUPERVISOR',
    subtotalPaise: 400000,
    discountPaise: 60000,
    managerMaxDiscountPercent: 10,
    managerMaxDiscountPaise: 100000,
  });
  assert.equal(overPct.allowed, false);
  assert.equal(overPct.requiresApproval, true);

  // Exceeds flat cap (₹1,500 > ₹1,000 even if 7.5%)
  const overFlat = evaluateDiscountPolicy({
    role: 'SUPERVISOR',
    subtotalPaise: 2000000,
    discountPaise: 150000,
    managerMaxDiscountPercent: 10,
    managerMaxDiscountPaise: 100000,
  });
  assert.equal(overFlat.allowed, false);
  assert.equal(overFlat.requiresApproval, true);

  // Admin passes unrestricted
  const adminCheck = evaluateDiscountPolicy({
    role: 'OWNER',
    subtotalPaise: 2000000,
    discountPaise: 300000,
    managerMaxDiscountPercent: 10,
    managerMaxDiscountPaise: 100000,
  });
  assert.equal(adminCheck.allowed, true);
  assert.equal(adminCheck.requiresApproval, false);
});

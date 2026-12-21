import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3005';

function extractCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/srm_session=[^;]+/);
  return match ? match[0] : '';
}

async function loginAs(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  assert.equal(res.status, 200, `Expected 200 login for ${email}, got ${res.status}`);
  assert.equal(json.success, true);
  const cookie = extractCookie(res.headers.get('set-cookie'));
  assert.ok(cookie.startsWith('srm_session='), 'Expected HttpOnly session cookie');
  return { cookie, data: json.data };
}

async function run() {
  console.log(`Verifying RBAC enforcement against ${BASE_URL}...`);

  // 1. Unauthenticated checks
  const unauthApi = await fetch(`${BASE_URL}/api/dashboard/overview`);
  assert.equal(unauthApi.status, 401, 'Unauthenticated API must return 401');

  const unauthPage = await fetch(`${BASE_URL}/dashboard/expenses`, { redirect: 'manual' });
  assert.equal(unauthPage.status, 307, 'Unauthenticated dashboard page must redirect');
  assert.ok(
    (unauthPage.headers.get('location') || '').includes('/dashboard/login'),
    'Unauthenticated redirect must target /dashboard/login',
  );

  // 2. Manager authentication and strict restrictions
  const manager = await loginAs('supervisor@shreerammotors.in', 'Password@123');
  assert.equal(manager.data.user.role, 'SUPERVISOR');

  const mgrOverviewRes = await fetch(`${BASE_URL}/api/dashboard/overview`, {
    headers: { Cookie: manager.cookie },
  });
  const mgrOverview = await mgrOverviewRes.json();
  assert.equal(mgrOverviewRes.status, 200);
  assert.equal(mgrOverview.data.roleScope, 'MANAGER');
  assert.equal('financial' in mgrOverview.data, false, 'Manager overview must exclude financial P&L');
  assert.equal('recentAuditLogs' in mgrOverview.data, false, 'Manager overview must exclude audit logs');

  const mgrInvRes = await fetch(`${BASE_URL}/api/dashboard/inventory`, {
    headers: { Cookie: manager.cookie },
  });
  const mgrInv = await mgrInvRes.json();
  assert.equal(mgrInvRes.status, 200);
  assert.ok(mgrInv.data.items.length > 0);
  assert.equal(
    'costPricePaise' in mgrInv.data.items[0],
    false,
    'Manager inventory JSON must NEVER include costPricePaise',
  );

  const mgrCustRes = await fetch(`${BASE_URL}/api/dashboard/customers`, {
    headers: { Cookie: manager.cookie },
  });
  const mgrCust = await mgrCustRes.json();
  assert.equal(mgrCustRes.status, 200);
  assert.equal(
    'totalSpentPaise' in mgrCust.data.items[0],
    false,
    'Manager customer JSON must NEVER include totalSpentPaise',
  );

  // Restricted Admin APIs must reject Manager with 403
  for (const endpoint of [
    '/api/dashboard/expenses',
    '/api/dashboard/users',
    '/api/dashboard/settings',
    '/api/dashboard/audit-logs',
    '/api/dashboard/reports?scope=financial',
    '/api/dashboard/reports?export=financial_csv',
  ]) {
    const blocked = await fetch(`${BASE_URL}${endpoint}`, {
      headers: { Cookie: manager.cookie },
    });
    assert.equal(blocked.status, 403, `Expected 403 Forbidden for Manager on ${endpoint}, got ${blocked.status}`);
  }

  // Restricted Admin pages must redirect Manager cleanly
  for (const route of [
    '/dashboard/expenses',
    '/dashboard/team',
    '/dashboard/settings',
    '/dashboard/audit-logs',
  ]) {
    const blockedPage = await fetch(`${BASE_URL}${route}`, {
      headers: { Cookie: manager.cookie },
      redirect: 'manual',
    });
    assert.equal(blockedPage.status, 307, `Expected 307 redirect for Manager on ${route}`);
    assert.ok(
      (blockedPage.headers.get('location') || '').includes('/dashboard?denied=1'),
      `Expected denied redirect for ${route}`,
    );
  }

  // Manager excessive discount blocked unless submitted for Admin approval
  const overDiscountBlocked = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: manager.cookie,
    },
    body: JSON.stringify({
      customerName: 'RBAC Test Customer',
      registrationNumber: 'UP70TT1111',
      subtotalPaise: 500000,
      discountPaise: 200000, // ₹2,000 > ₹1,000 Manager cap
      submitForApproval: false,
    }),
  });
  assert.equal(overDiscountBlocked.status, 403, 'Direct excessive Manager discount must return 403');

  const overDiscountDraft = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: manager.cookie,
    },
    body: JSON.stringify({
      customerName: 'RBAC Test Customer',
      registrationNumber: 'UP70TT1111',
      subtotalPaise: 500000,
      discountPaise: 200000,
      submitForApproval: true,
    }),
  });
  const draftJson = await overDiscountDraft.json();
  assert.equal(overDiscountDraft.status, 201);
  assert.equal(draftJson.data.approvalRequired, true);
  assert.equal(draftJson.data.invoice.discountApprovalStatus, 'pending');

  // Manager CANNOT approve their own discount
  const selfApprove = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Cookie: manager.cookie,
    },
    body: JSON.stringify({
      id: draftJson.data.invoice.id,
      action: 'APPROVE_DISCOUNT',
    }),
  });
  assert.equal(selfApprove.status, 403, 'Manager must get 403 when attempting APPROVE_DISCOUNT');

  // Manager CAN access daily ops report, job cards, mechanics, payments
  const mgrReportsRes = await fetch(`${BASE_URL}/api/dashboard/reports`, {
    headers: { Cookie: manager.cookie },
  });
  const mgrReports = await mgrReportsRes.json();
  assert.equal(mgrReportsRes.status, 200);
  assert.equal(mgrReports.data.roleScope, 'MANAGER');
  assert.equal('financial' in mgrReports.data, false);

  // 3. Admin authentication & full access (including Manager operational endpoints)
  const admin = await loginAs('owner@shreerammotors.in', 'Password@123');
  assert.equal(admin.data.user.role, 'OWNER');

  const admInvRes = await fetch(`${BASE_URL}/api/dashboard/inventory`, {
    headers: { Cookie: admin.cookie },
  });
  const admInv = await admInvRes.json();
  assert.equal(admInvRes.status, 200);
  assert.equal(typeof admInv.data.items[0].costPricePaise, 'number', 'Admin sees costPricePaise');

  const admApproveRes = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Cookie: admin.cookie,
    },
    body: JSON.stringify({
      id: draftJson.data.invoice.id,
      action: 'APPROVE_DISCOUNT',
    }),
  });
  const admApproveJson = await admApproveRes.json();
  assert.equal(admApproveRes.status, 200);
  assert.equal(admApproveJson.data.discountApprovalStatus, 'approved');
  assert.equal(admApproveJson.data.discountPaise, 200000);

  for (const adminEndpoint of [
    '/api/dashboard/expenses',
    '/api/dashboard/users',
    '/api/dashboard/settings',
    '/api/dashboard/audit-logs',
    '/api/dashboard/reports?scope=financial',
    '/api/dashboard/job-cards',
    '/api/dashboard/bookings',
  ]) {
    const okRes = await fetch(`${BASE_URL}${adminEndpoint}`, {
      headers: { Cookie: admin.cookie },
    });
    assert.equal(okRes.status, 200, `Expected 200 for Admin on ${adminEndpoint}`);
  }

  for (const adminRoute of [
    '/dashboard',
    '/dashboard/expenses',
    '/dashboard/team',
    '/dashboard/settings',
    '/dashboard/audit-logs',
    '/dashboard/job-cards',
  ]) {
    const pageOk = await fetch(`${BASE_URL}${adminRoute}`, {
      headers: { Cookie: admin.cookie },
      redirect: 'manual',
    });
    assert.equal(pageOk.status, 200, `Expected 200 SSR HTML for Admin on ${adminRoute}`);
  }

  // 4. Scoped Manager permissions & live revocation / deactivation enforcement
  const uniqueEmail = `scoped.mgr.${Date.now()}@shreerammotors.in`;
  const createScopedRes = await fetch(`${BASE_URL}/api/dashboard/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      fullName: 'Scoped Floor Manager',
      email: uniqueEmail,
      phone: '9839000011',
      password: 'Password@123',
      permissions: ['job_cards:manage', 'mechanics:assign'],
    }),
  });
  const createdScoped = await createScopedRes.json();
  assert.equal(createScopedRes.status, 201);

  const scopedMgr = await loginAs(uniqueEmail, 'Password@123');
  const allowedJobCards = await fetch(`${BASE_URL}/api/dashboard/job-cards`, {
    headers: { Cookie: scopedMgr.cookie },
  });
  assert.equal(allowedJobCards.status, 200, 'Scoped manager allowed on job-cards');

  const disallowedBookingsApi = await fetch(`${BASE_URL}/api/dashboard/bookings`, {
    headers: { Cookie: scopedMgr.cookie },
  });
  assert.equal(disallowedBookingsApi.status, 403, 'Scoped manager blocked from unchecked bookings API');

  const disallowedBookingsPage = await fetch(`${BASE_URL}/dashboard/bookings`, {
    headers: { Cookie: scopedMgr.cookie },
    redirect: 'manual',
  });
  assert.equal(disallowedBookingsPage.status, 307);
  assert.ok((disallowedBookingsPage.headers.get('location') || '').includes('/dashboard?denied=1'));

  // Admin deactivates manager -> existing session cookie is immediately invalidated
  const deactivateRes = await fetch(`${BASE_URL}/api/dashboard/users`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      userId: createdScoped.data.id,
      isActive: false,
    }),
  });
  assert.equal(deactivateRes.status, 200);

  const postDeactivateOverview = await fetch(`${BASE_URL}/api/dashboard/overview`, {
    headers: { Cookie: scopedMgr.cookie },
  });
  assert.equal(postDeactivateOverview.status, 401, 'Deactivated manager cookie must return 401 immediately');

  // 5. Public site routes regression smoke check
  for (const publicPath of ['/', '/services', '/about', '/gallery', '/contact', '/book', '/track', '/api/health']) {
    const pubRes = await fetch(`${BASE_URL}${publicPath}`);
    assert.equal(pubRes.status, 200, `Expected 200 on public path ${publicPath}`);
  }

  console.log('ALL LIVE RBAC & ENDPOINT VERIFICATION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('LIVE RBAC VERIFICATION FAILED:', err);
  process.exit(1);
});

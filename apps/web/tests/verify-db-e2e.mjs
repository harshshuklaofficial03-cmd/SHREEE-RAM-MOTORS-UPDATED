import assert from 'node:assert/strict';

/**
 * Isolated MongoDB End-to-End Persistence Verification Suite
 *
 * Requires a live Next.js server connected to MongoDB Atlas (MONGODB_URI configured).
 * Tests the full workflow:
 *   Customer booking -> Supervisor receives booking -> Job card creation ->
 *   Service status update -> Customer tracking (+ estimate approval) ->
 *   Invoice generation -> Payment recording -> Vehicle delivery -> Admin dashboard update
 *
 * Environment variables:
 *   TEST_BASE_URL       (default http://127.0.0.1:3005)
 *   E2E_OWNER_EMAIL     (default owner@shreerammotors.in)
 *   E2E_OWNER_PASSWORD  (required for live authenticated steps)
 *   E2E_SUP_EMAIL       (optional, defaults to owner session if omitted)
 *   E2E_SUP_PASSWORD    (optional)
 *
 * Cross-restart check usage:
 *   1) Run phase=write  -> outputs bookingCode, jobCardNumber, invoiceNumber
 *   2) Restart Next.js server
 *   3) Run phase=verify REF_JC=<cardNumber> REF_BK=<bookingCode> REF_INV=<invoiceNumber> TEST_PHONE=<phone>
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3005';
const PHASE = process.env.E2E_PHASE || 'write';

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
  assert.equal(res.status, 200, `Login failed for ${email}: ${json?.error?.message || res.status}`);
  const cookie = extractCookie(res.headers.get('set-cookie'));
  assert.ok(cookie.startsWith('srm_session='), 'Expected session cookie');
  return { cookie, user: json.data.user };
}

async function ensureHealthConnected() {
  const res = await fetch(`${BASE_URL}/api/health`);
  const json = await res.json();
  assert.equal(res.status, 200, `Health check failed (${res.status}): ${json?.message || json?.error}`);
  assert.equal(json.database, 'mongodb', 'Live DB E2E test must run against mongodb, not demo mode');
  assert.equal(json.connected, true, 'MongoDB must report connected: true');
  assert.equal(json.demoMode, false, 'demoMode must be false');
}

async function runWriteWorkflow() {
  const ownerEmail = process.env.E2E_OWNER_EMAIL || 'owner@shreerammotors.in';
  const ownerPassword = process.env.E2E_OWNER_PASSWORD || '';
  if (!ownerPassword) {
    throw new Error('E2E_OWNER_PASSWORD environment variable is required for MongoDB E2E test.');
  }

  const supEmail = process.env.E2E_SUP_EMAIL || ownerEmail;
  const supPassword = process.env.E2E_SUP_PASSWORD || ownerPassword;

  await ensureHealthConnected();

  const tag = Date.now().toString().slice(-5);
  const testPhone = `98991${tag}`;
  const testReg = `UP70E2E${tag.slice(-3)}`;

  // 1. Customer online booking
  const bookRes = await fetch(`${BASE_URL}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: `E2E Test Owner ${tag}`,
      customerPhone: testPhone,
      registrationNumber: testReg,
      carModel: 'Maruti Dzire ZXi (Test)',
      fuelType: 'PETROL',
      serviceCategory: 'Periodic Car Servicing',
      preferredDate: new Date().toISOString().slice(0, 10),
      preferredTimeSlot: '11:00 - 12:00',
      notes: 'Isolated automated MongoDB E2E persistence test',
    }),
  });
  const bookJson = await bookRes.json();
  assert.equal(bookRes.status, 201, `Expected 201 created booking, got ${bookRes.status}`);
  assert.equal(bookJson.data.isPersisted, true);
  const bookingCode = bookJson.data.bookingCode;

  // 2. Supervisor logs in & receives booking -> Confirms it
  const supervisor = await loginAs(supEmail, supPassword);
  const bookingsListRes = await fetch(
    `${BASE_URL}/api/dashboard/bookings?q=${encodeURIComponent(bookingCode)}`,
    { headers: { Cookie: supervisor.cookie } },
  );
  const bookingsList = await bookingsListRes.json();
  assert.equal(bookingsListRes.status, 200);
  const foundBooking = bookingsList.data.items.find((b) => b.bookingCode === bookingCode);
  assert.ok(foundBooking, 'Supervisor must see customer booking from MongoDB');

  const confirmRes = await fetch(`${BASE_URL}/api/dashboard/bookings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({ id: foundBooking.id, status: 'CONFIRMED' }),
  });
  assert.equal(confirmRes.status, 200);

  // 3. Supervisor creates Job Card & sends Estimate
  const jcCreateRes = await fetch(`${BASE_URL}/api/dashboard/job-cards`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({
      registrationNumber: testReg,
      carModel: 'Maruti Dzire ZXi (Test)',
      customerName: `E2E Test Owner ${tag}`,
      customerPhone: testPhone,
      odometerIn: 25400,
      bayNumber: 'Bay 1 (Mechanical Lift)',
      complaintNotes: 'Routine service check (E2E)',
    }),
  });
  const jcCreateJson = await jcCreateRes.json();
  assert.equal(jcCreateRes.status, 201);
  const jobCard = jcCreateJson.data;

  const jcEstRes = await fetch(`${BASE_URL}/api/dashboard/job-cards`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({
      id: jobCard.id,
      status: 'WAITING_PARTS',
      estimateStatus: 'sent',
      diagnosisNotes: 'All filters checked (E2E)',
    }),
  });
  assert.equal(jcEstRes.status, 200);

  // 4. Customer tracks vehicle & approves estimate
  const trackRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: jobCard.cardNumber, phone: testPhone.slice(-4) }),
  });
  const trackJson = await trackRes.json();
  assert.equal(trackRes.status, 200);
  assert.equal(trackJson.data.status, 'WAITING_PARTS');
  assert.equal(trackJson.data.estimateStatus, 'sent');

  const approveRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: jobCard.cardNumber,
      phone: testPhone.slice(-4),
      action: 'APPROVE_ESTIMATE',
    }),
  });
  const approveJson = await approveRes.json();
  assert.equal(approveRes.status, 200);
  assert.equal(approveJson.data.estimateStatus, 'approved');

  // 5. Work in progress -> Quality Check -> Ready for delivery
  for (const nextStatus of ['IN_PROGRESS', 'QUALITY_CHECK', 'READY_FOR_DELIVERY']) {
    const updRes = await fetch(`${BASE_URL}/api/dashboard/job-cards`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
      body: JSON.stringify({ id: jobCard.id, status: nextStatus }),
    });
    assert.equal(updRes.status, 200);
  }

  // 6. Invoice generation
  const invRes = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({
      jobCardNumber: jobCard.cardNumber,
      customerName: `E2E Test Owner ${tag}`,
      customerPhone: testPhone,
      registrationNumber: testReg,
      carModel: 'Maruti Dzire ZXi (Test)',
      subtotalPaise: 100000,
      discountPaise: 0,
    }),
  });
  const invJson = await invRes.json();
  assert.equal(invRes.status, 201);
  const invoice = invJson.data.invoice;

  // 7. Payment recording
  const pmtRes = await fetch(`${BASE_URL}/api/dashboard/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({
      invoiceNumber: invoice.invoiceNumber,
      customerName: `E2E Test Owner ${tag}`,
      amountPaise: invoice.totalAmountPaise,
      paymentMethod: 'UPI',
      transactionReference: `E2E-UPI-${tag}`,
    }),
  });
  assert.equal(pmtRes.status, 201);

  // 8. Vehicle delivery
  const deliverRes = await fetch(`${BASE_URL}/api/dashboard/job-cards`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: supervisor.cookie },
    body: JSON.stringify({ id: jobCard.id, status: 'COMPLETED' }),
  });
  const deliverJson = await deliverRes.json();
  assert.equal(deliverRes.status, 200);
  assert.equal(deliverJson.data.status, 'COMPLETED');

  // 9. Admin dashboard financial & audit verification
  const admin = await loginAs(ownerEmail, ownerPassword);
  const overviewRes = await fetch(`${BASE_URL}/api/dashboard/overview`, {
    headers: { Cookie: admin.cookie },
  });
  const overviewJson = await overviewRes.json();
  assert.equal(overviewRes.status, 200);
  assert.ok(overviewJson.data.financial.paidRevenuePaise >= invoice.totalAmountPaise);
  assert.ok(overviewJson.data.recentAuditLogs.length > 0);

  console.log(
    JSON.stringify({
      status: 'E2E_WRITE_PASSED',
      bookingCode,
      jobCardNumber: jobCard.cardNumber,
      invoiceNumber: invoice.invoiceNumber,
      testPhone,
      testReg,
    }),
  );
}

async function runPostRestartVerify() {
  const ownerEmail = process.env.E2E_OWNER_EMAIL || 'owner@shreerammotors.in';
  const ownerPassword = process.env.E2E_OWNER_PASSWORD || '';
  const jobCardNumber = process.env.REF_JC || '';
  const invoiceNumber = process.env.REF_INV || '';
  const testPhone = process.env.TEST_PHONE || '';

  if (!ownerPassword || !jobCardNumber || !invoiceNumber || !testPhone) {
    throw new Error('E2E_OWNER_PASSWORD, REF_JC, REF_INV, and TEST_PHONE are required for restart check.');
  }

  await ensureHealthConnected();

  const trackRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: jobCardNumber, phone: testPhone.slice(-4) }),
  });
  const trackJson = await trackRes.json();
  assert.equal(trackRes.status, 200, 'Customer tracking must survive server restart');
  assert.equal(trackJson.data.status, 'COMPLETED');

  const admin = await loginAs(ownerEmail, ownerPassword);
  const invRes = await fetch(`${BASE_URL}/api/dashboard/invoices`, {
    headers: { Cookie: admin.cookie },
  });
  const invJson = await invRes.json();
  assert.equal(invRes.status, 200);
  const matchedInv = invJson.data.items.find((i) => i.invoiceNumber === invoiceNumber);
  assert.ok(matchedInv, 'Invoice must survive server restart in MongoDB');
  assert.equal(matchedInv.status, 'PAID');

  console.log('POST-RESTART PERSISTENCE VERIFIED:', { jobCardNumber, invoiceNumber });
}

if (PHASE === 'verify-after-restart') {
  runPostRestartVerify().catch((err) => {
    console.error('E2E POST-RESTART FAILED:', err);
    process.exit(1);
  });
} else {
  runWriteWorkflow().catch((err) => {
    console.error('E2E WRITE WORKFLOW FAILED:', err);
    process.exit(1);
  });
}

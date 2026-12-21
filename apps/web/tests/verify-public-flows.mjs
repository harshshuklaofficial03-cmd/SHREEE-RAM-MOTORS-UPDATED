import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3005';

async function run() {
  console.log(`Verifying public customer website & tracking flows against ${BASE_URL}...`);

  // 1. All public routes & SEO endpoints return 200
  for (const route of [
    '/',
    '/services',
    '/about',
    '/gallery',
    '/contact',
    '/book',
    '/track',
    '/robots.txt',
    '/sitemap.xml',
  ]) {
    const res = await fetch(`${BASE_URL}${route}`);
    assert.equal(res.status, 200, `Expected 200 on ${route}, got ${res.status}`);
  }

  // 2. robots.txt blocks dashboard & api routes
  const robotsTxt = await (await fetch(`${BASE_URL}/robots.txt`)).text();
  assert.ok(robotsTxt.includes('Disallow: /dashboard/'), 'robots.txt must disallow /dashboard/');
  assert.ok(robotsTxt.includes('Disallow: /api/'), 'robots.txt must disallow /api/');
  assert.ok(robotsTxt.includes('sitemap.xml'), 'robots.txt must reference sitemap.xml');

  // 3. English homepage SEO + JSON-LD + no fabricated prices
  const homeEnHtml = await (await fetch(`${BASE_URL}/`)).text();
  assert.ok(
    homeEnHtml.includes('Expert car care, closer to home.'),
    'Homepage EN headline expected',
  );
  assert.ok(
    homeEnHtml.includes('आपकी गाड़ी, हमारी ज़िम्मेदारी।'),
    'Homepage Hindi supporting tagline expected',
  );
  assert.ok(homeEnHtml.includes('"@type":"AutoRepair"'), 'AutoRepair JSON-LD expected');
  assert.equal(
    homeEnHtml.includes('₹2,999'),
    false,
    'Public homepage must not show unverified starting prices',
  );

  // 4. Hindi language cookie SSR verification
  const homeHiHtml = await (
    await fetch(`${BASE_URL}/`, {
      headers: { Cookie: 'srm_lang=hi' },
    })
  ).text();
  assert.ok(
    homeHiHtml.includes('घर के पास सही और भरोसेमंद कार सर्विस।'),
    'Homepage HI SSR headline expected when srm_lang=hi',
  );

  // 5. Public Booking validation + real POST flow
  const badBooking = await fetch(`${BASE_URL}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Test User',
      customerPhone: '12345',
      registrationNumber: 'UP70AB1111',
      carModel: 'Maruti Swift',
      preferredDate: '2026-12-20',
      preferredTimeSlot: '10:00 - 11:00',
    }),
  });
  assert.equal(badBooking.status, 400, 'Invalid mobile number must fail booking with 400');

  const uniquePhone = `9839${Math.floor(100000 + Math.random() * 899999)}`;
  const goodBookingRes = await fetch(`${BASE_URL}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Anil Mishra',
      customerPhone: uniquePhone,
      registrationNumber: 'UP 70 ZZ 4545',
      carModel: 'Maruti Baleno Zeta',
      fuelType: 'PETROL',
      serviceCategory: 'Periodic Car Servicing',
      preferredDate: '2026-12-22',
      preferredTimeSlot: '10:00 - 11:00',
      notes: 'Routine 20k check',
    }),
  });
  const goodBooking = await goodBookingRes.json();
  assert.ok(goodBookingRes.status === 200 || goodBookingRes.status === 201);
  assert.equal(goodBooking.success, true);
  assert.ok(goodBooking.data.bookingCode.startsWith('SRM-BK-'));

  // 6. Secure Customer Track verification (cannot query by registration or ref alone!)
  const missingPhoneTrack = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'UP 16 BD 5520', phone: '' }),
  });
  assert.equal(
    missingPhoneTrack.status,
    400,
    'Lookup by registration alone without phone digits must return 400',
  );

  const wrongPhoneTrack = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'SRM-JC-2026-089', phone: '0000' }),
  });
  assert.equal(wrongPhoneTrack.status, 404, 'Wrong phone digits must return generic 404');

  // Just-submitted booking can be tracked via bookingCode + last 4 digits
  const trackNewBookingRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: goodBooking.data.bookingCode,
      phone: uniquePhone.slice(-4),
    }),
  });
  const trackNewBooking = await trackNewBookingRes.json();
  assert.equal(trackNewBookingRes.status, 200);
  assert.equal(trackNewBooking.data.referenceCode, goodBooking.data.bookingCode);
  assert.equal(trackNewBooking.data.recordType, 'BOOKING');

  // Job card tracking verifies phone & strips staff names / cost prices
  const trackJcRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: 'SRM-JC-2026-088',
      phone: '4321',
    }),
  });
  const trackJc = await trackJcRes.json();
  assert.equal(trackJcRes.status, 200);
  assert.equal(trackJc.data.referenceCode, 'SRM-JC-2026-088');
  assert.equal('supervisorName' in trackJc.data, false, 'Must NEVER expose supervisorName');
  assert.equal(
    'assignedMechanicName' in trackJc.data,
    false,
    'Must NEVER expose assignedMechanicName',
  );
  assert.equal('costPricePaise' in trackJc.data, false, 'Must NEVER expose costPricePaise');
  assert.ok(
    trackJc.data.estimateStatus === 'sent' || trackJc.data.estimateStatus === 'approved',
    'Expected estimateStatus to be sent or approved',
  );

  // Customer approves pending estimate cleanly via verified phone + code
  const approveEstRes = await fetch(`${BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: 'SRM-JC-2026-088',
      phone: '4321',
      action: 'APPROVE_ESTIMATE',
    }),
  });
  const approveEst = await approveEstRes.json();
  assert.equal(approveEstRes.status, 200);
  assert.equal(approveEst.data.estimateStatus, 'approved');

  console.log('ALL PUBLIC CUSTOMER & TRACKING VERIFICATION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('PUBLIC VERIFICATION FAILED:', err);
  process.exit(1);
});

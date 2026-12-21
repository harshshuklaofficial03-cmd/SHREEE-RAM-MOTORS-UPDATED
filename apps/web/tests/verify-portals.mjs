import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import nextEnv from '@next/env';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';

nextEnv.loadEnvConfig(fileURLToPath(new URL('../', import.meta.url)), true);
const origin = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:3000');
assert.equal(origin.hostname, '127.0.0.1', 'Run this check on loopback');
const request = (path, options) => fetch(new URL(path, origin), { redirect: 'manual', ...options });
const post = (path, body) => request(path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

async function login(role, envPrefix, home) {
  const email = process.env[envPrefix + '_EMAIL'];
  const password = process.env[envPrefix + '_PASSWORD'];
  assert.ok(email && password, 'Both test accounts require private credentials');
  const response = await post('/api/auth/login', { email, password, portal: role });
  assert.equal(response.status, 200, role + ' login');
  const { data } = await response.json();
  assert.equal(data.user.role, role);
  assert.equal(data.redirectTo, home);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'Missing session cookie');
  const headers = { Cookie: cookie };
  assert.equal((await request(home, { headers })).status, 200, home);
  assert.equal((await request('/api/dashboard/overview', { headers })).status, 200);
  assert.equal((await request('/dashboard/bookings', { headers })).status, 200);
  return headers;
}

async function verify() {
  const health = await request('/api/health');
  assert.equal(health.status, 200, 'Atlas health');
  const { connected, demoMode } = await health.json();
  assert.equal(connected, true);
  assert.equal(demoMode, false);
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  assert.match(mongoose.connection.name, /(^test$|_test$)/i, 'Use the configured test database');
  const admin = await login('OWNER', 'E2E_OWNER', '/admin');
  const supervisor = await login('SUPERVISOR', 'E2E_SUP', '/supervisor');
  assert.equal((await request('/api/dashboard/expenses', { headers: supervisor })).status, 403);
  assert.equal((await request('/api/dashboard/expenses', { headers: admin })).status, 200);
  const denied = await request('/admin', { headers: supervisor });
  assert.equal(new URL(denied.headers.get('location'), origin).pathname, '/supervisor');
  assert.equal((await post('/api/auth/login', {
    email: process.env.E2E_SUP_EMAIL, password: process.env.E2E_SUP_PASSWORD, portal: 'OWNER',
  })).status, 403);

  const booking = await post('/api/bookings', {
    customerName: 'Synthetic portal verification',
    customerPhone: '98991' + randomInt(10000, 100000),
    registrationNumber: 'UP70QA' + randomInt(1000, 10000),
    carModel: 'Test vehicle', fuelType: 'PETROL', serviceCategory: 'Periodic Car Servicing',
    preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    preferredTimeSlot: '11:00 - 12:00', notes: 'Synthetic portal test ' + randomUUID(),
  });
  assert.equal(booking.status, 201, 'Public booking creation');
  const { data } = await booking.json();
  assert.equal(data.isPersisted, true);
  assert.ok(data.bookingCode);
  assert.ok(await mongoose.connection.collection('bookings').findOne(
    { bookingCode: data.bookingCode }, { projection: { _id: 1 } },
  ), 'Independent MongoDB booking read');
  for (const headers of [admin, supervisor]) {
    const response = await request('/api/dashboard/bookings?q=' + encodeURIComponent(data.bookingCode), { headers });
    assert.equal(response.status, 200);
    assert.ok((await response.json()).data.items.some(item => item.bookingCode === data.bookingCode));
  }
  console.log('Both portals, access controls and the persisted synthetic booking passed.');
}

try {
  await verify();
} catch (error) {
  console.error(error instanceof assert.AssertionError ? error.message : 'Portal check failed during connection or response processing.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

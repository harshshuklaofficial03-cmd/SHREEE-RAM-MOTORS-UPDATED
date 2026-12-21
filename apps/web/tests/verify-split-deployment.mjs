import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

// Synthetic backend to check proxying and live session validation without Atlas writes.
const secret = randomBytes(48).toString('hex');
const user = { userId: 'split-test-owner', email: 'split@example.invalid', role: 'OWNER', fullName: 'Split Test', permissions: [] };
const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + 300 })).toString('base64url');
const token = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
const cookie = `srm_session=${token}`;
let active = true;
let loginBody;
const backend = createServer(async (req, res) => {
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.url === '/api/auth/login' && req.method === 'POST') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    loginBody = JSON.parse(Buffer.concat(chunks));
    res.setHeader('Set-Cookie', `${cookie}; Path=/; HttpOnly; SameSite=Lax`);
    return json(200, { success: true, data: { redirectTo: '/admin' } });
  }
  if (req.url === '/api/auth/me') {
    return active && req.headers.cookie === cookie
      ? json(200, { success: true, data: user })
      : json(401, { success: false });
  }
  if (req.url === '/api/health') return json(200, { reachedMockBackend: true });
  if (req.url === '/api/dashboard/bookings?probe=1' && req.method === 'PATCH') {
    return json(200, { method: req.method, cookieForwarded: req.headers.cookie === cookie });
  }
  return json(404, { success: false });
});
backend.listen(0, '127.0.0.1');
await once(backend, 'listening');
const backendUrl = `http://127.0.0.1:${backend.address().port}`;
const portProbe = createServer();
portProbe.listen(0, '127.0.0.1');
await once(portProbe, 'listening');
const port = portProbe.address().port;
await new Promise(resolve => portProbe.close(resolve));
const frontendUrl = `http://127.0.0.1:${port}`;
const root = fileURLToPath(new URL('../', import.meta.url));
const next = fileURLToPath(new URL('../../../node_modules/next/dist/bin/next', import.meta.url));
const child = spawn(process.execPath, [next, 'dev', '--webpack', '-H', '127.0.0.1', '-p', String(port)], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'],
  env: { ...process.env, NODE_ENV: 'development', SRM_DEPLOYMENT_TARGET: 'frontend', BACKEND_URL: backendUrl,
    NEXT_PUBLIC_SITE_URL: frontendUrl, NEXT_PUBLIC_APP_URL: frontendUrl, AUTH_SECRET: secret, MONGODB_URI: '', ALLOW_DEMO_MODE: 'false' },
});

const call = (path, options = {}) => fetch(`${frontendUrl}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(60000), ...options });
try {
  const deadline = Date.now() + 120000;
  let ready = false;
  while (Date.now() < deadline && child.exitCode === null) {
    try {
      if ((await call('/api/health')).ok) { ready = true; break; }
    } catch { /* Wait for the local server. */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.equal(ready, true, 'Frontend did not start');
  assert.equal((await (await call('/api/health')).json()).reachedMockBackend, true);
  console.log('PASS API GET reaches upstream');
  for (const route of ['/admin/login', '/supervisor/login', '/', '/book']) {
    const response = await call(route);
    assert.equal(response.status, 200, route);
    if (route.endsWith('/login')) assert.match(await response.text(), /type="password"/);
  }
  assert.equal((await call('/admin')).status, 307);
  assert.equal((await call('/api/dashboard/bookings')).status, 401);
  assert.equal((await call('/admin/login', { headers: { 'cf-ray': 'synthetic' } })).status, 403);
  console.log('PASS unsigned portals and Cloudflare preview restrictions');
  const signIn = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: user.email, password: 'synthetic-test' }), headers: { 'Content-Type': 'application/json' } });
  assert.equal(signIn.status, 200);
  assert.equal(loginBody.email, user.email);
  assert.equal(signIn.headers.get('set-cookie')?.startsWith(cookie), true);
  const patch = await call('/api/dashboard/bookings?probe=1', { method: 'PATCH', headers: { Cookie: cookie } });
  assert.deepEqual(await patch.json(), { method: 'PATCH', cookieForwarded: true });
  console.log('PASS POST, PATCH, query string and cookie forwarding');
  const signedIn = await call('/dashboard/bookings', { headers: { Cookie: cookie } });
  assert.equal(signedIn.status, 200);
  await signedIn.text();
  active = false;
  const revoked = await call('/dashboard/bookings', { headers: { Cookie: cookie } });
  assert.equal(revoked.status, 307);
  assert.match(revoked.headers.get('location') || '', /dashboard\/login/);
  console.log('PASS server-rendered staff session and live account revocation');
} finally {
  child.kill();
  backend.closeAllConnections();
  backend.close();
}

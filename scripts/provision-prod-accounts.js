/**
 * Shree Ram Motors — Production Staff Account Provisioning Script
 *
 * Provisions ONLY the two approved production accounts:
 *   - OWNER (Admin): shreerammotors.admin@gmail.com
 *   - SUPERVISOR:    shreerammotors.supervisor@gmail.com
 *
 * SAFETY:
 * - Requires PROD_MONGODB_URI explicitly targeting /shree_ram_motors.
 * - Uses interactive masked password input with confirmation (min 12 chars).
 * - Never modifies the test database or .env.local.
 * - Never logs or exposes passwords or password hashes.
 *
 * Usage:
 *   $env:PROD_MONGODB_URI="mongodb://.../shree_ram_motors?..."
 *   node scripts/provision-prod-accounts.js
 */

const crypto = require('crypto');
const dns = require('dns');
const readline = require('readline');
const mongoose = require('mongoose');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

if (typeof dns.getServers === 'function' && typeof dns.setServers === 'function') {
  const servers = dns.getServers();
  if (servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1')) {
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

const ACCOUNTS = [
  {
    email: 'shreerammotors.admin@gmail.com',
    fullName: 'Shree Ram Motors Admin',
    role: 'OWNER',
    permissions: [],
  },
  {
    email: 'shreerammotors.supervisor@gmail.com',
    fullName: 'Shree Ram Motors Supervisor',
    role: 'SUPERVISOR',
    permissions: [
      'bookings:read',
      'bookings:manage',
      'customers:read',
      'customers:manage',
      'vehicles:read',
      'vehicles:manage',
      'job_cards:read',
      'job_cards:manage',
      'estimates:manage',
      'inventory:availability_read',
      'inventory:consume',
      'invoices:generate',
      'payments:collect',
      'reports:daily_ops_read',
    ],
  },
];

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return resolve(false);
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        resolve(crypto.timingSafeEqual(Buffer.from(key, 'hex'), derivedKey));
      } catch {
        resolve(false);
      }
    });
  });
}

function promptText(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptMasked(question) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        } else if (ch === '\u0003') {
          if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
          process.stdout.write('\n');
          process.exit(1);
        } else if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else {
          value += ch;
          process.stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const uri = (process.env.PROD_MONGODB_URI || '').trim();
  if (!uri) {
    console.error('Refusing to run: PROD_MONGODB_URI is not set.');
    process.exit(1);
  }
  if (!/\/shree_ram_motors(?:\?|$)/i.test(uri)) {
    console.error('Refusing to run: PROD_MONGODB_URI must explicitly target database /shree_ram_motors.');
    process.exit(1);
  }

  const allowReset = process.argv.includes('--reset');
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName !== 'shree_ram_motors') {
    await mongoose.disconnect();
    console.error(`Safety abort: connected to "${db.databaseName}", expected "shree_ram_motors".`);
    process.exit(1);
  }

  const usersCol = db.collection('users');
  for (const acct of ACCOUNTS) {
    const existing = await usersCol.findOne({ email: acct.email });
    if (existing && !allowReset) {
      if (!existing.phone || !String(existing.phone).trim()) {
        const phone = await promptText(`Enter phone number for existing ${acct.email} [${acct.role}]: `);
        if (!phone) {
          throw new Error(`Phone number is required for ${acct.email}.`);
        }
        await usersCol.updateOne(
          { email: acct.email },
          { $set: { phone, updatedAt: new Date() } },
        );
        console.log(`PASS: Added phone number for ${acct.email} (${acct.role}) without resetting password.`);
      } else {
        console.log(`SKIP: ${acct.email} (${acct.role}) already exists. Pass --reset to rotate password.`);
      }
      continue;
    }

    const phoneDefault = existing && existing.phone ? String(existing.phone).trim() : '';
    const phonePrompt = phoneDefault
      ? `Enter phone number for ${acct.email} [${acct.role}] (press Enter to keep ${phoneDefault}): `
      : `Enter phone number for ${acct.email} [${acct.role}]: `;
    const phoneInput = await promptText(phonePrompt);
    const phone = phoneInput || phoneDefault;
    if (!phone) {
      throw new Error(`Phone number is required for ${acct.email}.`);
    }

    const pw = (await promptMasked(`Enter production password for ${acct.email} [${acct.role}] (min 12 chars): `)).trim();
    if (pw.length < 12) {
      throw new Error(`Password for ${acct.email} must be at least 12 characters.`);
    }
    const confirm = (await promptMasked(`Confirm password for ${acct.email}: `)).trim();
    if (pw !== confirm) {
      throw new Error(`Passwords do not match for ${acct.email}.`);
    }

    const passwordHash = await hashPassword(pw);
    const verified = await verifyPassword(pw, passwordHash);
    if (!verified) {
      throw new Error(`In-memory scrypt self-check failed for ${acct.email}.`);
    }

    if (existing) {
      await usersCol.updateOne(
        { email: acct.email },
        { $set: { passwordHash, phone, role: acct.role, isActive: true, updatedAt: new Date() } },
      );
      console.log(`PASS: Updated password hash and phone for ${acct.email} (${acct.role}).`);
    } else {
      await usersCol.insertOne({
        email: acct.email,
        fullName: acct.fullName,
        phone,
        role: acct.role,
        permissions: acct.permissions,
        isActive: true,
        passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log(`PASS: Created ${acct.email} (${acct.role}).`);
    }
  }

  await mongoose.disconnect();
  console.log('Done. No credentials were logged.');
}

main().catch((err) => {
  console.error('Provisioning failed:', err.message);
  process.exit(1);
});

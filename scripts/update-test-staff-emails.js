/**
 * Shree Ram Motors — Update Existing Test DB Staff Emails & Passwords
 *
 * SAFETY:
 * - Reads apps/web/.env.local MONGODB_URI ONLY.
 * - Refuses to run if URI targets production database "shree_ram_motors".
 * - Preserves existing user _id, role, permissions, and all test records.
 * - Interactive masked password input (never logged or exposed).
 *
 * Usage:
 *   node scripts/update-test-staff-emails.js
 */

const fs = require('fs');
const crypto = require('crypto');
const dns = require('dns');
const mongoose = require('mongoose');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

const MAPPINGS = [
  { oldEmail: 'synthetic.owner.880277@shreerammotors.test', newEmail: 'shreerammotors.admin@gmail.com', role: 'OWNER' },
  { oldEmail: 'synthetic.sup.880277@shreerammotors.test', newEmail: 'shreerammotors.supervisor@gmail.com', role: 'SUPERVISOR' },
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
  const envContent = fs.readFileSync('apps/web/.env.local', 'utf8');
  const match = envContent.match(/^MONGODB_URI=(.+)$/m);
  if (!match) throw new Error('MONGODB_URI not found in apps/web/.env.local');
  const uri = match[1].trim().replace(/^["']|["']$/g, '');

  if (/\/shree_ram_motors(?:\?|$)/i.test(uri)) {
    console.error('SAFETY ABORT: Refusing to run against production database shree_ram_motors.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName === 'shree_ram_motors') {
    await mongoose.disconnect();
    console.error('SAFETY ABORT: Connected to production database shree_ram_motors.');
    process.exit(1);
  }

  console.log(`Connected to test database: ${db.databaseName}`);
  const users = db.collection('users');

  for (const m of MAPPINGS) {
    const existing =
      (await users.findOne({ email: m.oldEmail })) ||
      (await users.findOne({ email: m.newEmail }));
    if (!existing) {
      console.error(`NOT FOUND: Neither ${m.oldEmail} nor ${m.newEmail} exists.`);
      continue;
    }

    const pw = (await promptMasked(`Enter new TEST password for ${m.newEmail} [${m.role}] (min 8 chars, leave empty to keep current): `)).trim();
    const update = { email: m.newEmail, updatedAt: new Date() };
    if (pw.length > 0) {
      if (pw.length < 8) throw new Error(`Password for ${m.newEmail} must be at least 8 characters.`);
      const confirm = (await promptMasked(`Confirm TEST password for ${m.newEmail}: `)).trim();
      if (pw !== confirm) throw new Error(`Passwords do not match for ${m.newEmail}.`);
      update.passwordHash = await hashPassword(pw);
    }

    await users.updateOne({ _id: existing._id }, { $set: update });
    console.log(`PASS: Updated _id=${existing._id} (${m.role}) -> ${m.newEmail} (preserved role, permissions & records).`);
  }

  await mongoose.disconnect();
  console.log('Done. No credentials were logged.');
}

main().catch((err) => {
  console.error('Update failed:', err.message);
  process.exit(1);
});

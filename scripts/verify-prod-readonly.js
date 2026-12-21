/**
 * Shree Ram Motors — Read-Only Production Database Verification
 *
 * SAFETY: Performs READ-ONLY operations only. Never writes, modifies, or deletes records.
 * Never logs passwords, hashes, or connection strings.
 *
 * Usage:
 *   $env:PROD_MONGODB_URI="mongodb://.../shree_ram_motors?..."
 *   node scripts/verify-prod-readonly.js
 */

const dns = require('dns');
const mongoose = require('mongoose');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

async function main() {
  const uri = (process.env.PROD_MONGODB_URI || '').trim();
  if (!uri || !/\/shree_ram_motors(?:\?|$)/i.test(uri)) {
    console.error('Refusing to run: PROD_MONGODB_URI must explicitly target /shree_ram_motors.');
    process.exit(1);
  }

  await mongoose.connect(uri, { readPreference: 'secondaryPreferred' });
  const db = mongoose.connection.db;
  if (db.databaseName !== 'shree_ram_motors') {
    await mongoose.disconnect();
    console.error(`Safety abort: connected to "${db.databaseName}", expected "shree_ram_motors".`);
    process.exit(1);
  }

  console.log('=== Collections & Counts ===');
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const count = await db.collection(col.name).countDocuments();
    const idxs = await db.collection(col.name).indexes();
    console.log(`- ${col.name}: ${count} docs, ${idxs.length} indexes`);
  }

  console.log('=== Staff Accounts (Read-Only) ===');
  const users = await db
    .collection('users')
    .find({}, { projection: { email: 1, role: 1, isActive: 1, passwordHash: 1 } })
    .toArray();
  for (const u of users) {
    const hashOk = typeof u.passwordHash === 'string' && u.passwordHash.length === 161 && u.passwordHash.includes(':');
    console.log(`- ${u.email} | role=${u.role} | active=${u.isActive} | hashValidFormat=${hashOk}`);
  }
  const synthCount = users.filter((u) => /\.test$|\.invalid$/i.test(u.email || '')).length;
  console.log(`Synthetic/test accounts found: ${synthCount}`);

  console.log('=== Business Settings ===');
  const settings = await db.collection('businesssettings').findOne({ key: 'default' });
  if (!settings) {
    console.log('FAIL: Missing default businesssettings document.');
  } else {
    console.log(`- workshopName: ${settings.workshopName}`);
    console.log(`- phone: ${settings.phone} | secondaryPhone: ${settings.secondaryPhone || '(unset)'}`);
    console.log(`- gstEnabled: ${settings.gstEnabled} | gstinConfigured: ${Boolean(settings.gstin && settings.gstin.trim())}`);
  }

  await mongoose.disconnect();
  console.log('PASS: Read-only verification complete.');
}

main().catch((err) => {
  console.error('Read-only verification failed:', err.message);
  process.exit(1);
});

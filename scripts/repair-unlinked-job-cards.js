/**
 * Shree Ram Motors — Safe Unlinked Job Card Repair Tool
 *
 * Inspects job cards missing customerId or vehicleId and safely links them
 * using existing Customer / Vehicle records (or creates them when a valid
 * 10-digit phone and registration number are present).
 *
 * Usage:
 *   node scripts/repair-unlinked-job-cards.js           # Dry-run (read-only)
 *   node scripts/repair-unlinked-job-cards.js --apply   # Apply safe links
 */

const fs = require('fs');
const path = require('path');
const dns = require('dns');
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

function loadMongoUri() {
  if (process.env.MONGODB_URI && process.env.MONGODB_URI.trim()) {
    return process.env.MONGODB_URI.trim();
  }
  const webEnv = path.join(__dirname, '..', 'apps', 'web', '.env.local');
  if (!fs.existsSync(webEnv)) return '';
  const raw = fs.readFileSync(webEnv, 'utf8').replace(/^\uFEFF/, '');
  const line = raw.split(/\r?\n/).find((l) => l.trim().startsWith('MONGODB_URI='));
  return line ? line.slice(line.indexOf('=') + 1).trim().replace(/^(['"])([\s\S]*)\1$/, '$2') : '';
}

function normalizePhone10(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(last10) ? last10 : '';
}

async function main() {
  const apply = process.argv.includes('--apply');
  const uri = loadMongoUri();
  if (!uri) {
    console.error('MONGODB_URI is not configured.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const jobCards = db.collection('jobcards');
  const customers = db.collection('customers');
  const vehicles = db.collection('vehicles');

  const unlinked = await jobCards
    .find({ $or: [{ customerId: null }, { customerId: { $exists: false } }, { vehicleId: null }, { vehicleId: { $exists: false } }] })
    .toArray();

  console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN (read-only)'}`);
  console.log(`Unlinked job cards found: ${unlinked.length}`);

  let repaired = 0;
  let skipped = 0;

  for (const jc of unlinked) {
    const regUpper = String(jc.registrationNumber || '').trim().toUpperCase();
    const cleanPhone = normalizePhone10(jc.customerPhone);
    const existingVeh = regUpper ? await vehicles.findOne({ registrationNumber: regUpper }) : null;
    let customerId = jc.customerId || existingVeh?.customerId || null;
    let vehicleId = jc.vehicleId || existingVeh?._id || null;

    if (!customerId && cleanPhone) {
      let cust = await customers.findOne({ phone: cleanPhone });
      if (!cust && apply) {
        const res = await customers.insertOne({
          fullName: jc.customerName || 'Workshop Customer',
          phone: cleanPhone,
          lastVisit: jc.createdAt || new Date(),
          status: 'ACTIVE',
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        customerId = res.insertedId;
      } else if (cust) {
        customerId = cust._id;
      }
    }

    if (!vehicleId && customerId && regUpper) {
      if (apply) {
        const modelText = String(jc.carModel || 'Passenger Vehicle').trim();
        const [makePart, ...restModel] = modelText.split(/\s+/);
        const res = await vehicles.insertOne({
          customerId,
          registrationNumber: regUpper,
          make: makePart || 'Vehicle',
          model: restModel.join(' ') || modelText,
          year: new Date().getFullYear(),
          fuelType: 'PETROL',
          odometerKm: Number(jc.odometerIn) || 0,
          lastServiceDate: jc.createdAt || new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        vehicleId = res.insertedId;
      }
    }

    if (!customerId || !vehicleId) {
      console.log(`  SKIP ${jc.jobCardNumber}: missing valid phone (${cleanPhone ? 'ok' : 'invalid/empty'}) or registration (${regUpper || 'empty'}).`);
      skipped += 1;
      continue;
    }

    if (apply) {
      const $set = { updatedAt: new Date() };
      if (!jc.customerId) $set.customerId = customerId;
      if (!jc.vehicleId) $set.vehicleId = vehicleId;
      if (cleanPhone && (!jc.customerPhone || jc.customerPhone === 'On File')) $set.customerPhone = cleanPhone;
      await jobCards.updateOne({ _id: jc._id }, { $set });
      console.log(`  REPAIRED ${jc.jobCardNumber}`);
    } else {
      console.log(`  WOULD REPAIR ${jc.jobCardNumber} (${regUpper})`);
    }
    repaired += 1;
  }

  console.log(`Summary: ${repaired} ${apply ? 'repaired' : 'repairable'}, ${skipped} skipped.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Repair script failed:', err.message);
  process.exit(1);
});

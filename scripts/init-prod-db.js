/**
 * Shree Ram Motors — Production Database Initialization Script
 *
 * SAFETY:
 * - Requires PROD_MONGODB_URI explicitly set in environment.
 * - Refuses to run unless URI targets database "shree_ram_motors".
 * - NEVER touches the existing "test" database.
 * - NEVER seeds synthetic customer data or .test accounts.
 *
 * Usage (when ready for production):
 *   $env:PROD_MONGODB_URI="mongodb://.../shree_ram_motors?..."
 *   node scripts/init-prod-db.js
 */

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

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (db.databaseName !== 'shree_ram_motors') {
    await mongoose.disconnect();
    console.error(`Safety abort: connected to "${db.databaseName}", expected "shree_ram_motors".`);
    process.exit(1);
  }

  console.log('Connected to production database: shree_ram_motors');

  // Ensure critical unique & lookup indexes
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('bookings').createIndex({ bookingCode: 1 }, { unique: true }),
    db.collection('jobcards').createIndex({ jobCardNumber: 1 }, { unique: true }),
    db.collection('invoices').createIndex({ invoiceNumber: 1 }, { unique: true }),
    db.collection('inventoryitems').createIndex({ partNumber: 1 }, { unique: true }),
    db.collection('supplierpurchases').createIndex({ supplierKey: 1, invoiceNumber: 1 }, { unique: true }),
    db.collection('expenses').createIndex({ expenseNumber: 1 }, { unique: true }),
    db.collection('attendances').createIndex({ employeeId: 1, date: 1 }, { unique: true }),
    db.collection('salaryprofiles').createIndex({ employeeId: 1 }, { unique: true }),
    db.collection('payrollruns').createIndex({ month: 1 }, { unique: true }),
    db.collection('dailyclosings').createIndex({ date: 1 }, { unique: true }),
    db.collection('businesssettings').createIndex({ key: 1 }, { unique: true }),
    db.collection('notifications').createIndex({ createdAt: -1 }),
  ]);

  // Seed clean default BusinessSettings only (no synthetic records, no GSTIN until owner configures)
  await db.collection('businesssettings').updateOne(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        workshopName: 'Shree Ram Motors',
        address: 'B.B.S. Engineering College Road, Gaddopur, Phaphamau, Prayagraj, Uttar Pradesh, India',
        phone: '+91 9452142157',
        secondaryPhone: '+91 9838346562',
        email: 'contact@shreerammotors.in',
        operatingHours: 'Mon – Thu, Sat – Sun: 10:00 AM – 06:30 PM',
        fridayNote: 'Friday: Closed (Prior Appointment Only)',
        gstEnabled: false,
        gstRatePercent: 18,
        gstin: '',
        invoicePrefix: 'INV-2026-',
        invoiceTerms: 'All work carried out per approved digital job card estimate.',
        managerMaxDiscountPercent: 10,
        managerMaxDiscountPaise: 100000,
        servicePricing: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );

  console.log('PASS: Production indexes and default BusinessSettings verified (no synthetic data created).');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Production DB init failed:', err.message);
  process.exit(1);
});

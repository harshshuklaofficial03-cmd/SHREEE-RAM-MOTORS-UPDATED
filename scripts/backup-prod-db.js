/**
 * Shree Ram Motors — Encrypted Production Backup Script (AES-256-GCM)
 *
 * Usage:
 *   $env:PROD_MONGODB_URI="mongodb://.../shree_ram_motors?..."
 *   $env:BACKUP_PASSPHRASE="<strong-secret-passphrase>"
 *   node scripts/backup-prod-db.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns');
const mongoose = require('mongoose');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

function encryptBuffer(plainBuffer, passphrase) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Format: [4B magic "SRM1"][16B salt][12B iv][16B authTag][ciphertext]
  return Buffer.concat([Buffer.from('SRM1'), salt, iv, authTag, encrypted]);
}

async function main() {
  const uri = (process.env.PROD_MONGODB_URI || '').trim();
  const passphrase = (process.env.BACKUP_PASSPHRASE || '').trim();
  if (!uri || !/\/shree_ram_motors(?:\?|$)/i.test(uri)) {
    console.error('Refusing to run: PROD_MONGODB_URI must explicitly target /shree_ram_motors.');
    process.exit(1);
  }
  if (passphrase.length < 12) {
    console.error('Refusing to run: BACKUP_PASSPHRASE must be at least 12 characters.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  const payload = { createdAt: new Date().toISOString(), database: db.databaseName, collections: {} };

  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    const docs = await db.collection(col.name).find({}).toArray();
    const indexes = await db.collection(col.name).indexes();
    payload.collections[col.name] = { docs, indexes };
    console.log(`Exported ${col.name}: ${docs.length} docs, ${indexes.length} indexes`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(process.cwd(), 'scratch', 'backups');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `shree_ram_motors-${stamp}.srmbackup.enc`);
  fs.writeFileSync(outFile, encryptBuffer(Buffer.from(JSON.stringify(payload), 'utf8'), passphrase));

  console.log(`PASS: Encrypted backup saved to ${outFile}`);
  await mongoose.disconnect();
}

module.exports = { encryptBuffer };

if (require.main === module) {
  main().catch((err) => {
    console.error('Backup failed:', err.message);
    process.exit(1);
  });
}

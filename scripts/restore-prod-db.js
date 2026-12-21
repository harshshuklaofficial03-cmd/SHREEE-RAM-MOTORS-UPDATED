/**
 * Shree Ram Motors — Encrypted Backup Restore Script (AES-256-GCM)
 *
 * SAFETY:
 * - Restores ONLY into RESTORE_MONGODB_URI.
 * - Refuses to overwrite "test" or "shree_ram_motors" unless explicitly isolated.
 *
 * Usage:
 *   $env:RESTORE_MONGODB_URI="mongodb://.../srm_restore_verify?..."
 *   $env:BACKUP_PASSPHRASE="<backup-passphrase>"
 *   node scripts/restore-prod-db.js scratch/backups/<file>.srmbackup.enc
 */

const fs = require('fs');
const crypto = require('crypto');
const dns = require('dns');
const mongoose = require('mongoose');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

function decryptBuffer(encBuffer, passphrase) {
  const magic = encBuffer.subarray(0, 4).toString('utf8');
  if (magic !== 'SRM1') throw new Error('Invalid backup format (missing SRM1 header).');
  const salt = encBuffer.subarray(4, 20);
  const iv = encBuffer.subarray(20, 32);
  const authTag = encBuffer.subarray(32, 48);
  const ciphertext = encBuffer.subarray(48);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

async function main() {
  const filePath = process.argv[2];
  const uri = (process.env.RESTORE_MONGODB_URI || '').trim();
  const passphrase = (process.env.BACKUP_PASSPHRASE || '').trim();

  if (!filePath || !fs.existsSync(filePath)) {
    console.error('Usage: node scripts/restore-prod-db.js <path-to-backup.enc>');
    process.exit(1);
  }
  if (!uri) {
    console.error('Refusing to run: RESTORE_MONGODB_URI is not set.');
    process.exit(1);
  }
  if (/\/(?:test|shree_ram_motors)(?:\?|$)/i.test(uri)) {
    console.error('Safety abort: RESTORE_MONGODB_URI must point to an isolated temporary recovery database (not test or shree_ram_motors).');
    process.exit(1);
  }
  if (passphrase.length < 12) {
    console.error('Refusing to run: BACKUP_PASSPHRASE must be at least 12 characters.');
    process.exit(1);
  }

  const decrypted = decryptBuffer(fs.readFileSync(filePath), passphrase);
  const payload = JSON.parse(decrypted.toString('utf8'));

  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  console.log(`Restoring into isolated database: ${db.databaseName}`);

  for (const [colName, colData] of Object.entries(payload.collections || {})) {
    const docs = colData.docs || [];
    const col = db.collection(colName);
    if (docs.length > 0) {
      await col.insertMany(docs);
    }
    for (const idx of colData.indexes || []) {
      if (idx.name === '_id_') continue;
      const opts = { name: idx.name };
      if (idx.unique) opts.unique = true;
      await col.createIndex(idx.key, opts);
    }
    const count = await col.countDocuments();
    console.log(`PASS: Restored ${colName} (${count} docs)`);
  }

  await mongoose.disconnect();
  console.log('PASS: Encrypted backup restore verified.');
}

module.exports = { decryptBuffer };

if (require.main === module) {
  main().catch((err) => {
    console.error('Restore failed:', err.message);
    process.exit(1);
  });
}

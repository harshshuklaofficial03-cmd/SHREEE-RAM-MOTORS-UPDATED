/**
 * Shree Ram Motors — Zero-Cost Encrypted Backup & Restore Verification Tool
 *
 * Uses AES-256-GCM + scrypt key derivation + gzip + MongoDB Extended JSON (EJSON)
 * to create authenticated encrypted archives strictly outside the Git repository,
 * and supports isolated database restoration checks against a non-production database.
 *
 * Usage:
 *   node scripts/backup-db.js --help
 *   SRM_BACKUP_PASSPHRASE="..." node scripts/backup-db.js export [--out <dir>]
 *   SRM_BACKUP_PASSPHRASE="..." node scripts/backup-db.js restore-verify --file <archive.srmbak.enc> [--target-db shree_ram_motors_restore_test] [--cleanup]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const dns = require('dns');
const mongoose = require('mongoose');

if (typeof dns.getServers === 'function' && typeof dns.setServers === 'function') {
  const servers = dns.getServers();
  if (servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1')) {
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT_DIR = path.join(os.homedir(), 'shree-ram-motors-backups');
const MAGIC_HEADER = Buffer.from('SRMBK1', 'ascii'); // 6 bytes
const SALT_LEN = 16;
const IV_LEN = 12;
const AUTH_TAG_LEN = 16;
const ATLAS_M0_CAP_MB = 512;

const BACKUP_COLLECTIONS = [
  'users',
  'bookings',
  'customers',
  'vehicles',
  'jobcards',
  'estimates',
  'inventoryitems',
  'invoices',
  'payments',
  'expenses',
  'businesssettings',
  'mechanics',
  'auditlogs',
];

function loadEnv() {
  const envPaths = [
    path.join(REPO_ROOT, 'apps', 'web', '.env.local'),
    path.join(REPO_ROOT, '.env.local'),
  ];
  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
      content.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
          const eq = normalized.indexOf('=');
          if (eq > 0) {
            const key = normalized.slice(0, eq).trim();
            const rawVal = normalized.slice(eq + 1).trim();
            const matchedQuote = rawVal.match(/^(['"])([\s\S]*)\1$/);
            const val = matchedQuote ? matchedQuote[2] : rawVal;
            if (!(key in process.env) || !process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      });
    }
  }
}

function getFlagValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

function printHelp() {
  console.log(`
Shree Ram Motors — Encrypted Backup & Isolated Restore Verification CLI ($0 Strategy)

Commands:
  export          Export all workshop collections to a gzipped AES-256-GCM encrypted file
                  Options: --out <dir>   (Default outside repo: ${DEFAULT_OUT_DIR})

  restore-verify  Decrypt an archive, restore into an ISOLATED test database, and verify counts
                  Options: --file <path.srmbak.enc>
                           --target-db <name>  (Default: shree_ram_motors_restore_test)
                           --cleanup           Drop the isolated verification DB after verification

  --help, -h      Show this help message

Required Environment Variables:
  MONGODB_URI            MongoDB Atlas connection string (from apps/web/.env.local or shell)
  SRM_BACKUP_PASSPHRASE  Strong backup passphrase (>= 12 characters, never committed to Git)

Security Guarantees:
  - Refuses to store unencrypted dumps on disk
  - Refuses to write backup files inside the Git repository (${REPO_ROOT})
  - Refuses to restore into primary/production databases during verification
`);
}

function hasUriPlaceholder(uri) {
  return /<(?:db_)?password>|<user(?:name)?>|<cluster(?:_url)?>|<dbname>/i.test(uri);
}

function assertValidEnvAndUri() {
  loadEnv();
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri || !/^mongodb(\+srv)?:\/\/.+/i.test(uri) || hasUriPlaceholder(uri)) {
    console.error('❌ MONGODB_URI is missing or still contains a placeholder such as <db_password>.');
    console.error('   Configure a valid MONGODB_URI in apps/web/.env.local before running backups.');
    process.exit(1);
  }
  const passphrase = process.env.SRM_BACKUP_PASSPHRASE || '';
  if (passphrase.trim().length < 12) {
    console.error('❌ SRM_BACKUP_PASSPHRASE must be set (minimum 12 characters) in your shell environment.');
    console.error('   Example (PowerShell): $env:SRM_BACKUP_PASSPHRASE="your-strong-offline-passphrase"');
    process.exit(1);
  }
  return { uri, passphrase };
}

function assertOutsideRepo(targetPath) {
  const resolved = path.resolve(targetPath);
  const repoNormalized = REPO_ROOT.toLowerCase();
  const targetNormalized = resolved.toLowerCase();
  if (
    targetNormalized === repoNormalized ||
    targetNormalized.startsWith(repoNormalized + path.sep)
  ) {
    console.error(`❌ Refusing to write backup inside repository directory: ${resolved}`);
    console.error(`   Use a path outside ${REPO_ROOT}, such as ${DEFAULT_OUT_DIR}.`);
    process.exit(1);
  }
  return resolved;
}

function encryptPayload(plainBuffer, passphrase) {
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([MAGIC_HEADER, salt, iv, authTag, ciphertext]);
}

function decryptPayload(encryptedBuffer, passphrase) {
  const minLen = MAGIC_HEADER.length + SALT_LEN + IV_LEN + AUTH_TAG_LEN;
  if (encryptedBuffer.length <= minLen) {
    throw new Error('Archive is corrupt or truncated.');
  }
  const header = encryptedBuffer.subarray(0, MAGIC_HEADER.length);
  if (!header.equals(MAGIC_HEADER)) {
    throw new Error('Invalid archive header (expected SRMBK1).');
  }
  let offset = MAGIC_HEADER.length;
  const salt = encryptedBuffer.subarray(offset, offset + SALT_LEN);
  offset += SALT_LEN;
  const iv = encryptedBuffer.subarray(offset, offset + IV_LEN);
  offset += IV_LEN;
  const authTag = encryptedBuffer.subarray(offset, offset + AUTH_TAG_LEN);
  offset += AUTH_TAG_LEN;
  const ciphertext = encryptedBuffer.subarray(offset);

  const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function getEjson() {
  const BSON = mongoose.mongo && mongoose.mongo.BSON ? mongoose.mongo.BSON : null;
  if (!BSON || !BSON.EJSON) {
    throw new Error('MongoDB EJSON serializer unavailable in current mongoose/mongodb installation.');
  }
  return BSON.EJSON;
}

async function runExport(args) {
  const { uri, passphrase } = assertValidEnvAndUri();
  const EJSON = getEjson();
  const outDir = assertOutsideRepo(getFlagValue(args, '--out') || DEFAULT_OUT_DIR);
  fs.mkdirSync(outDir, { recursive: true });

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
  try {
    const db = mongoose.connection.db;
    const stats = await db.stats();
    const totalMb = Number((((stats.dataSize || 0) + (stats.indexSize || 0)) / (1024 * 1024)).toFixed(2));
    const existingNames = new Set((await db.listCollections().toArray()).map((c) => c.name));

    const collections = {};
    const counts = {};
    for (const name of BACKUP_COLLECTIONS) {
      if (existingNames.has(name)) {
        const docs = await db.collection(name).find({}).toArray();
        collections[name] = docs;
        counts[name] = docs.length;
      } else {
        collections[name] = [];
        counts[name] = 0;
      }
    }

    const bundle = {
      format: 'shree-ram-motors-backup-v1',
      createdAt: new Date().toISOString(),
      sourceDbName: db.databaseName,
      counts,
      collections,
    };

    const compressed = zlib.gzipSync(Buffer.from(EJSON.stringify(bundle), 'utf8'));
    const encrypted = encryptPayload(compressed, passphrase);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outFile = path.join(outDir, `srm-backup-${stamp}.srmbak.enc`);
    fs.writeFileSync(outFile, encrypted);

    console.log('✅ Encrypted backup completed successfully.');
    console.log(`   Source DB:      ${db.databaseName}`);
    console.log(`   Atlas M0 usage: ${totalMb} MB / ${ATLAS_M0_CAP_MB} MB (${((totalMb / ATLAS_M0_CAP_MB) * 100).toFixed(1)}%)`);
    console.log(`   Archive path:   ${outFile}`);
    console.log(`   Encrypted size: ${(encrypted.length / 1024).toFixed(1)} KiB`);
    console.log('   Document counts:', JSON.stringify(counts));
  } finally {
    await mongoose.disconnect();
  }
}

async function runRestoreVerify(args) {
  const { uri, passphrase } = assertValidEnvAndUri();
  const EJSON = getEjson();
  const filePath = getFlagValue(args, '--file');
  if (!filePath || !fs.existsSync(filePath)) {
    console.error('❌ --file <archive.srmbak.enc> is required and must exist on disk.');
    process.exit(1);
  }
  const targetDbName = (getFlagValue(args, '--target-db') || 'shree_ram_motors_restore_test').trim();
  const cleanup = args.includes('--cleanup');

  if (
    !targetDbName ||
    targetDbName === 'shree_ram_motors' ||
    targetDbName === 'shree_ram_motors_prod' ||
    targetDbName === 'admin' ||
    targetDbName === 'local'
  ) {
    console.error(`❌ Refusing restore verification against protected DB "${targetDbName}".`);
    process.exit(1);
  }

  const encrypted = fs.readFileSync(filePath);
  const compressed = decryptPayload(encrypted, passphrase);
  const jsonText = zlib.gunzipSync(compressed).toString('utf8');
  const bundle = EJSON.parse(jsonText);

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
  try {
    const primaryDbName = mongoose.connection.db.databaseName;
    if (targetDbName === primaryDbName) {
      console.error(`❌ Target DB "${targetDbName}" matches primary URI database; choose an isolated verification DB.`);
      process.exit(1);
    }

    const client = mongoose.connection.getClient();
    const targetDb = client.db(targetDbName);

    let verifiedCollections = 0;
    for (const [name, docs] of Object.entries(bundle.collections || {})) {
      const col = targetDb.collection(name);
      await col.deleteMany({});
      if (Array.isArray(docs) && docs.length > 0) {
        await col.insertMany(docs, { ordered: false });
      }
      const restoredCount = await col.countDocuments();
      const expectedCount = Number((bundle.counts && bundle.counts[name]) || 0);
      if (restoredCount !== expectedCount) {
        throw new Error(`Count mismatch on ${name}: expected ${expectedCount}, restored ${restoredCount}`);
      }
      verifiedCollections += 1;
    }

    console.log('✅ Isolated restore verification succeeded.');
    console.log(`   Archive createdAt:   ${bundle.createdAt}`);
    console.log(`   Isolated target DB:  ${targetDbName}`);
    console.log(`   Verified collections: ${verifiedCollections}`);

    if (cleanup) {
      await targetDb.dropDatabase();
      console.log(`   Cleaned up isolated verification DB: ${targetDbName}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    printHelp();
    return;
  }
  if (cmd === 'export') {
    await runExport(args);
    return;
  }
  if (cmd === 'restore-verify') {
    await runRestoreVerify(args);
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error('❌ Backup tool failed:', err.message);
  process.exit(1);
});

/**
 * Shree Ram Motors — MongoDB Atlas Verification & Bootstrap Tool
 *
 * Usage:
 *   node scripts/db-tool.js test       -> Verifies MONGODB_URI & pings MongoDB Atlas
 *   node scripts/db-tool.js seed       -> Bootstraps Admin/Supervisor accounts & BusinessSettings (no demo customer records)
 *   node scripts/db-tool.js verify-all -> Performs real MongoDB ping + isolated CRUD write/read/delete check
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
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

// Prefer apps/web/.env.local (Next.js runtime source), fallback to root .env.local
function parseEnvFile(envPath) {
  const entries = {};
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eq = normalized.indexOf('=');
    if (eq > 0) {
      const key = normalized.slice(0, eq).trim();
      const rawVal = normalized.slice(eq + 1).trim();
      const matchedQuote = rawVal.match(/^(['"])([\s\S]*)\1$/);
      const val = matchedQuote ? matchedQuote[2] : rawVal;
      entries[key] = val;
    }
  });
  return entries;
}

function loadEnv() {
  const webEnvPath = path.join(__dirname, '..', 'apps', 'web', '.env.local');
  const rootEnvPath = path.join(__dirname, '..', '.env.local');
  const preExistingShellMongo = Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());

  const webEntries = parseEnvFile(webEnvPath);
  const rootEntries = parseEnvFile(rootEnvPath);

  const mongoSource = preExistingShellMongo
    ? 'process.env (shell override)'
    : webEntries && webEntries.MONGODB_URI
      ? 'apps/web/.env.local'
      : rootEntries && rootEntries.MONGODB_URI
        ? '.env.local (root)'
        : 'none';

  for (const entries of [webEntries, rootEntries]) {
    if (!entries) continue;
    for (const [key, val] of Object.entries(entries)) {
      if (!(key in process.env) || !process.env[key]) {
        process.env[key] = val;
      }
    }
  }

  return {
    mongoSource,
    preExistingShellMongo,
    hasWebEnv: Boolean(webEntries),
    hasRootEnv: Boolean(rootEntries),
    mongoMismatch: Boolean(
      webEntries &&
        rootEntries &&
        webEntries.MONGODB_URI &&
        rootEntries.MONGODB_URI &&
        webEntries.MONGODB_URI !== rootEntries.MONGODB_URI,
    ),
    authSecretMismatch: Boolean(
      webEntries &&
        rootEntries &&
        webEntries.AUTH_SECRET &&
        rootEntries.AUTH_SECRET &&
        webEntries.AUTH_SECRET !== rootEntries.AUTH_SECRET,
    ),
  };
}

const envDiagnostics = loadEnv();

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function maskMongoUri(uri) {
  return uri.replace(/\/\/([^@]+)@/, '//****:****@');
}

function hasUriPlaceholder(uri) {
  return /<(?:db_)?password>|<user(?:name)?>|<cluster(?:_url)?>|<dbname>/i.test(uri);
}

function hasDatabasePath(uri) {
  const withoutQuery = uri.split('?')[0] || '';
  const afterProtocol = withoutQuery.replace(/^mongodb(?:\+srv)?:\/\//i, '');
  const slashIdx = afterProtocol.indexOf('/');
  return slashIdx !== -1 && afterProtocol.slice(slashIdx + 1).trim().length > 0;
}

function validateMongoUriStructure(uri) {
  const issues = [];
  const warnings = [];
  let scheme = 'unknown';
  let dbPath = '(none)';

  try {
    const mod = require('mongodb-connection-string-url');
    const ConnectionString = mod.default || mod;
    const cs = new ConnectionString(uri);
    scheme = cs.isSRV ? 'mongodb+srv' : 'mongodb';
    dbPath = cs.pathname && cs.pathname !== '/' ? cs.pathname.slice(1) : '(none/default test)';

    if (!cs.username || !cs.password) {
      issues.push('URI is missing a database username or password.');
    }
    if (cs.username && cs.username.includes('@')) {
      warnings.push(
        'Database username contains "@". Ensure you are using your MongoDB Atlas Database Access username (not your Atlas account login email).',
      );
    }
    if (cs.password && /^\s|\s$/.test(cs.password)) {
      issues.push('Decoded MongoDB password starts or ends with whitespace.');
    }
    if (/%(?![0-9A-Fa-f]{2})/.test(uri)) {
      issues.push('URI contains an unescaped "%" character; encode literal "%" as "%25".');
    }

    const isAtlasHost = cs.hosts.some((h) => h.includes('.mongodb.net'));
    const tlsEnabled =
      cs.searchParams.get('ssl') === 'true' ||
      cs.searchParams.get('tls') === 'true' ||
      cs.isSRV;
    if (isAtlasHost && !tlsEnabled) {
      issues.push('TLS/SSL must be enabled (?ssl=true or ?tls=true) for MongoDB Atlas.');
    }
    if (!cs.isSRV && isAtlasHost && !cs.searchParams.get('authSource')) {
      warnings.push('Standard mongodb:// Atlas URI is missing authSource=admin.');
    }
    if (!cs.isSRV && isAtlasHost && !cs.searchParams.get('replicaSet')) {
      warnings.push('Standard mongodb:// Atlas URI is missing replicaSet parameter.');
    }
  } catch (err) {
    issues.push(
      `Invalid MongoDB URI format (${err instanceof Error ? err.message.replace(/\/\/[^@]+@/, '//****:****@') : 'parse error'}).`,
    );
  }

  return { issues, warnings, scheme, dbPath };
}

async function run() {
  const command = process.argv[2] || 'test';
  const uri = (process.env.MONGODB_URI || '').trim();

  console.log('───────────────────────────────────────────────────────');
  console.log('Shree Ram Motors — MongoDB Atlas Diagnostic Tool');
  console.log('───────────────────────────────────────────────────────');
  console.log(`Env source: MONGODB_URI loaded from ${envDiagnostics.mongoSource}`);

  if (envDiagnostics.preExistingShellMongo) {
    console.warn(
      '⚠️ Warning: MONGODB_URI was already set in your shell environment and takes precedence over .env.local.',
    );
  }
  if (envDiagnostics.mongoMismatch) {
    console.warn(
      '⚠️ Warning: MONGODB_URI differs between apps/web/.env.local and root .env.local (using apps/web/.env.local). Keep both files synchronized.',
    );
  }
  if (envDiagnostics.authSecretMismatch) {
    console.warn(
      '⚠️ Warning: AUTH_SECRET differs between apps/web/.env.local and root .env.local. Keep both files synchronized.',
    );
  }

  if (!uri || !/^mongodb(\+srv)?:\/\/.+/i.test(uri) || hasUriPlaceholder(uri)) {
    const isPlaceholder = Boolean(uri && hasUriPlaceholder(uri));
    console.error(
      isPlaceholder
        ? '❌ Status: MONGODB_URI still contains an unreplaced placeholder (such as <db_password>).'
        : '❌ Status: MONGODB_URI is missing or empty in apps/web/.env.local.',
    );
    console.error('   Stopping database-dependent operation cleanly without attempting placeholder auth.');
    console.error('\nTo connect MongoDB Atlas:');
    console.error('1. Open apps/web/.env.local (and keep root .env.local in sync for CLI scripts)');
    console.error(
      '2. Replace <db_password> with your real URL-encoded Atlas user password (encode @ # : / ? % if needed)',
    );
    console.error(
      '3. Include the database name /shree_ram_motors before "?" (for example: .../shree_ram_motors?ssl=true&replicaSet=...&authSource=admin)',
    );
    console.error('4. Ensure your current IP is allowed in MongoDB Atlas Network Access');
    console.error('5. Re-run: node scripts/db-tool.js test\n');
    process.exit(1);
  }

  const uriCheck = validateMongoUriStructure(uri);
  for (const w of uriCheck.warnings) {
    console.warn(`⚠️ Notice: ${w}`);
  }
  if (uriCheck.issues.length > 0) {
    for (const issue of uriCheck.issues) {
      console.error(`❌ URI Configuration Issue: ${issue}`);
    }
    process.exit(1);
  }

  if (!hasDatabasePath(uri)) {
    console.warn(
      '⚠️ Notice: MONGODB_URI omits a database path before "?". MongoDB defaults to "test". Recommend adding /shree_ram_motors before "?".',
    );
  }

  console.log(`Connecting (${uriCheck.scheme}, db=${uriCheck.dbPath}) to: ${maskMongoUri(uri)}`);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 5,
    });
    if (mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
    }
    console.log('✅ MongoDB Atlas Connection & Ping Successful!');

    if (command === 'seed') {
      const ownerPassword = (process.env.SEED_OWNER_PASSWORD || '').trim();
      const supervisorPassword = (process.env.SEED_SUPERVISOR_PASSWORD || '').trim();
      const ownerEmail = (process.env.SEED_OWNER_EMAIL || 'owner@shreerammotors.in')
        .trim()
        .toLowerCase();
      const supervisorEmail = (
        process.env.SEED_SUPERVISOR_EMAIL || 'supervisor@shreerammotors.in'
      )
        .trim()
        .toLowerCase();

      if (ownerPassword.length < 8) {
        console.error(
          '❌ Refusing to seed default weak credentials. Set SEED_OWNER_PASSWORD (min 8 chars) and optional SEED_SUPERVISOR_PASSWORD in your shell before seeding.',
        );
        process.exitCode = 1;
        return;
      }

      const UserSchema = new mongoose.Schema(
        {
          fullName: String,
          email: { type: String, unique: true },
          passwordHash: String,
          role: String,
          phone: String,
          permissions: { type: [String], default: [] },
          isActive: { type: Boolean, default: true },
        },
        { timestamps: true },
      );

      const BusinessSettingsSchema = new mongoose.Schema(
        {
          key: { type: String, unique: true },
          workshopName: String,
          address: String,
          phone: String,
          email: String,
          operatingHours: String,
          fridayNote: String,
          gstEnabled: Boolean,
          gstRatePercent: Number,
          gstin: String,
          invoicePrefix: String,
          invoiceTerms: String,
          managerMaxDiscountPercent: Number,
          managerMaxDiscountPaise: Number,
        },
        { timestamps: true },
      );

      const User = mongoose.models.User || mongoose.model('User', UserSchema);
      const BusinessSettings =
        mongoose.models.BusinessSettings ||
        mongoose.model('BusinessSettings', BusinessSettingsSchema);

      const defaultOwnerPerms = [
        'bookings:manage',
        'customers:manage',
        'vehicles:manage',
        'job_cards:manage',
        'mechanics:assign',
        'estimates:manage',
        'inventory:availability_read',
        'inventory:consume',
        'invoices:generate',
        'payments:collect',
        'reports:daily_ops_read',
        'finance:profitability_read',
        'inventory:cost_read',
        'supplier_payments:manage',
        'staff_salaries:manage',
        'discount:approve',
        'users:permissions_manage',
        'business_settings:manage',
        'audit_logs:read',
      ];
      const defaultManagerPerms = [
        'bookings:manage',
        'customers:manage',
        'vehicles:manage',
        'job_cards:manage',
        'mechanics:assign',
        'estimates:manage',
        'inventory:availability_read',
        'inventory:consume',
        'invoices:generate',
        'payments:collect',
        'reports:daily_ops_read',
      ];

      const accountsToEnsure = [
        {
          fullName: 'Workshop Owner (Admin)',
          email: ownerEmail,
          password: ownerPassword,
          role: 'OWNER',
          phone: process.env.NEXT_PUBLIC_WORKSHOP_PHONE || '+91 00000 00001',
          permissions: defaultOwnerPerms,
        },
      ];

      if (supervisorPassword.length >= 8) {
        accountsToEnsure.push({
          fullName: 'Workshop Supervisor (Manager)',
          email: supervisorEmail,
          password: supervisorPassword,
          role: 'SUPERVISOR',
          phone: '+91 00000 00002',
          permissions: defaultManagerPerms,
        });
      }

      for (const account of accountsToEnsure) {
        const existing = await User.findOne({ email: account.email });
        if (existing) {
          console.log(`ℹ️  Staff account already exists: ${account.email} (${account.role})`);
        } else {
          const passwordHash = await hashPassword(account.password);
          await User.create({
            fullName: account.fullName,
            email: account.email,
            passwordHash,
            role: account.role,
            phone: account.phone,
            permissions: account.permissions,
            isActive: true,
          });
          console.log(`✨ Bootstrapped staff account: ${account.email} (${account.role})`);
        }
      }

      await BusinessSettings.findOneAndUpdate(
        { key: 'default' },
        {
          $setOnInsert: {
            key: 'default',
            workshopName: 'Shree Ram Motors',
            address:
              process.env.NEXT_PUBLIC_WORKSHOP_ADDRESS ||
              '24, Phaphamau, Prayagraj Pratapgarh Road, Shantipuram, Prayagraj, Uttar Pradesh - 211013',
            phone: process.env.NEXT_PUBLIC_WORKSHOP_PHONE || '',
            email: process.env.NEXT_PUBLIC_WORKSHOP_EMAIL || 'contact@shreerammotors.in',
            operatingHours: 'Mon – Thu, Sat – Sun: 10:00 AM – 06:30 PM',
            fridayNote: 'Friday: Closed (Prior Appointment Only)',
            gstEnabled: true,
            gstRatePercent: 18,
            gstin: process.env.NEXT_PUBLIC_WORKSHOP_GSTIN || '',
            invoicePrefix: 'INV-2026-',
            invoiceTerms: 'All services follow approved digital job cards with itemized GST billing.',
            managerMaxDiscountPercent: 10,
            managerMaxDiscountPaise: 100000,
          },
        },
        { upsert: true },
      );
      console.log('✅ Verified default BusinessSettings configuration.');
      console.log('ℹ️  Skipped demo customer/booking/invoice records (production clean).');
    } else if (command === 'verify-all') {
      console.log('Running isolated test CRUD check...');
      const TestSchema = new mongoose.Schema({
        testField: String,
        createdAt: { type: Date, default: Date.now },
      });
      const TestModel = mongoose.models._SrmVerify || mongoose.model('_SrmVerify', TestSchema);

      const doc = await TestModel.create({
        testField: 'MongoDB CRUD verified at ' + new Date().toISOString(),
      });
      console.log('✅ Write verified. Created document id:', doc._id.toString());

      const readDoc = await TestModel.findById(doc._id);
      if (!readDoc) {
        throw new Error('Failed to read back verification document');
      }
      console.log('✅ Read verified.');

      await TestModel.findByIdAndDelete(doc._id);
      console.log('✅ Cleanup verified. Test document removed.');
      console.log('🎉 Full database read/write integrity verified.');
    } else if (command === 'reset-password') {
      const targetEmail = (process.argv[3] || '').trim().toLowerCase();
      if (!targetEmail) {
        console.error('❌ Usage: node scripts/db-tool.js reset-password <email>');
        process.exitCode = 1;
        return;
      }

      const promptMasked = (question) =>
        new Promise((resolve) => {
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

      const newPassword = (await promptMasked(`Enter new password for ${targetEmail} (min 8 chars): `)).trim();
      if (newPassword.length < 8) {
        console.error('❌ Password must be at least 8 characters.');
        process.exitCode = 1;
        return;
      }
      const confirmPassword = (await promptMasked(`Confirm new password for ${targetEmail}: `)).trim();
      if (newPassword !== confirmPassword) {
        console.error('❌ Passwords do not match.');
        process.exitCode = 1;
        return;
      }

      const passwordHash = await hashPassword(newPassword);
      const result = await mongoose.connection.db
        .collection('users')
        .updateOne({ email: targetEmail }, { $set: { passwordHash, updatedAt: new Date() } });

      if (result.matchedCount === 0) {
        console.error(`❌ No user found with email: ${targetEmail}`);
        process.exitCode = 1;
        return;
      }
      console.log(`✅ Password hash updated for ${targetEmail}.`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const reasonErrors = [];
    if (err && typeof err === 'object' && err.reason && err.reason.servers) {
      for (const [hostKey, desc] of err.reason.servers.entries()) {
        if (desc && desc.error && desc.error.message) {
          reasonErrors.push(`${hostKey}: ${desc.error.message}`);
        }
      }
    }
    const combined = `${msg} ${reasonErrors.join(' ')}`;
    // Driver diagnostics can include connection credentials or sensitive record data.
    console.error('❌ MongoDB Connection / Operation Error:', err instanceof Error ? err.name : 'UnknownError');
    if (/tlsv1 alert internal error|alert number 80/i.test(combined)) {
      console.error('\nNetwork / TLS Rejection Steps (MongoDB Atlas):');
      console.error(
        '1. Your current public IP is being rejected at TLS handshake (TLS alert 80). Open MongoDB Atlas -> Security -> Network Access and click "Add Current IP Address" (dynamic ISP IPs often rotate).',
      );
      console.error(
        '2. Also confirm in MongoDB Atlas -> Clusters that your cluster is Active and NOT Paused.',
      );
      console.error('3. Wait ~30-60 seconds for Atlas Network Access changes to propagate, then re-run.');
    } else if (/ENOTFOUND|ECONNREFUSED|querySrv/i.test(combined)) {
      console.error('\nNetwork / DNS Lookup Steps:');
      console.error(
        '1. Check internet connectivity / DNS resolution for Atlas shard hosts.',
      );
      console.error(
        '2. If testing inside a restricted sandbox/offline environment, run from a networked shell.',
      );
    }
    if (/bad auth|authentication failed|auth/i.test(combined)) {
      console.error('\nAuthentication Troubleshooting Steps (Atlas Database Access):');
      console.error(
        '1. Open MongoDB Atlas -> Security -> Database Access and verify the exact Database Username (not your Atlas email).',
      );
      console.error(
        '2. Reset/Edit that Database User password (recommend alphanumeric-only 20+ chars via Autogenerate Secure Password).',
      );
      console.error(
        '3. Update BOTH apps/web/.env.local and .env.local identically, preserving mongodb://.../?ssl=true&replicaSet=atlas-l6rzun-shard-0&authSource=admin and adding /shree_ram_motors before "?".',
      );
      console.error('4. Wait ~60 seconds for Atlas to deploy user credential changes, then re-run: node scripts/db-tool.js test');
    }
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log('Disconnected cleanly.');
    }
  }
}

run();

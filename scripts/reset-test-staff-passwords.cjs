const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const mongoose = require('mongoose');
const load = require('jiti')(__filename, { alias: { '@': resolve('apps/web/src') } });

let stage = 'reading masked input';
async function reset() {
  const { admin, supervisor } = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
  if (typeof admin !== 'string' || typeof supervisor !== 'string' ||
      admin.length < 16 || supervisor.length < 16 || admin === supervisor) {
    console.error('Enter two distinct passwords of at least 16 characters.');
    process.exitCode = 1;
    return;
  }
  stage = 'checking the test database configuration';
  require('@next/env').loadEnvConfig('apps/web', true, { info() {}, error() {} });
  if (new mongoose.mongo.MongoClient(process.env.MONGODB_URI).options.dbName !== 'test') {
    throw new Error('Test database required');
  }
  stage = 'connecting to MongoDB';
  const { connectToDatabase } = load('../apps/web/src/lib/db/mongodb.ts');
  const connection = await connectToDatabase();
  if (connection.connection.name !== 'test') throw new Error('Test database required');

  stage = 'hashing the passwords';
  const { hashPassword } = load('../apps/web/src/lib/auth/password.ts');
  const accounts = [
    { role: 'OWNER', email: 'synthetic.owner.880277@shreerammotors.test', passwordHash: await hashPassword(admin) },
    { role: 'SUPERVISOR', email: 'synthetic.sup.880277@shreerammotors.test', passwordHash: await hashPassword(supervisor) },
  ];
  stage = 'updating both existing test staff accounts';
  const users = connection.connection.db.collection('users');
  await connection.connection.transaction(async session => {
    for (const { role, email, passwordHash } of accounts) {
      const result = await users.updateOne(
        { role, email, isActive: true },
        { $set: { passwordHash, updatedAt: new Date() } },
        { session },
      );
      if (result.matchedCount !== 1) throw new Error('Expected active test account missing');
    }
  });
  console.log('Both existing test staff passwords were reset.');
}

reset().catch(error => {
  const name = /^[a-zA-Z]+$/.test(error?.name) ? error.name : 'Error';
  const code = Number.isInteger(error?.code) ? ' ' + error.code : '';
  console.error('Password reset failed while ' + stage + ' (' + name + code + ').');
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());

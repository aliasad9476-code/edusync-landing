import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import { connectionOptions } from '../server/db.js';
import { installSchema } from '../scripts/schema.js';

const envFile = new URL('../.env.test', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Use separate, explicit local test credentials. Never select or clear DB_NAME.
export async function temporaryDatabase() {
  const user = process.env.MYSQL_TEST_USER;
  const host = process.env.MYSQL_TEST_HOST || '127.0.0.1';
  if (!user || !['127.0.0.1', 'localhost', '::1'].includes(host))
    throw Error(
      'Set MYSQL_TEST_USER and MYSQL_TEST_PASSWORD for a local test server. See docs/OPERATIONS.md.',
    );
  const name = 'edusync_test_' + randomBytes(10).toString('hex');
  const config = {
    user,
    host,
    key: process.env.MYSQL_TEST_SERVER_KEY || process.env.DB_SERVER_KEY || '',
    keyFile: process.env.MYSQL_TEST_SERVER_KEY_FILE || process.env.DB_SERVER_KEY_FILE || '',
    ca: process.env.MYSQL_TEST_SSL_CA || '',
    port: Number(process.env.MYSQL_TEST_PORT || 3306),
    password: process.env.MYSQL_TEST_PASSWORD || '',
    database: name,
  };
  await installSchema(config, { fresh: true });
  return {
    config,
    async cleanup() {
      if (!/^edusync_test_[0-9a-f]{20}$/.test(name)) throw Error('Unsafe test name');
      const admin = await mysql.createConnection(connectionOptions(config));
      try {
        await admin.query('DROP DATABASE `' + name + '`');
      } finally {
        await admin.end();
      }
    },
  };
}

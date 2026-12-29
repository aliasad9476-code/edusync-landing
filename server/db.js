import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';

export const schemaTables = [
  'users',
  'sessions',
  'tokens',
  'subjects',
  'tasks',
  'study_sessions',
  'notes',
  'files',
  'goals',
  'quizzes',
  'quiz_questions',
  'quiz_attempts',
  'bookings',
  'orders',
  'tickets',
  'outbox',
  'alerts',
];

export function connectionOptions(cfg) {
  if (!/^[a-zA-Z0-9_]{1,64}$/.test(cfg.database))
    throw Error('Use letters, numbers and underscores for DB_NAME.');
  if (!Number.isInteger(cfg.port) || cfg.port < 1 || cfg.port > 65535)
    throw Error('Set a valid DB_PORT.');
  if (!cfg.user) throw Error('Set DB_USER in .env or run npm run setup.');
  const isLocal = ['127.0.0.1', 'localhost', '::1'].includes(cfg.host);
  if (!isLocal && !cfg.ca)
    throw Error('Set DB_SSL_CA to a trusted CA file for a remote MySQL connection.');
  const publicKey = cfg.keyFile
    ? readFileSync(cfg.keyFile, 'utf8')
    : cfg.key
      ? Buffer.from(cfg.key, 'base64').toString('utf8')
      : '';
  if (
    publicKey &&
    (!publicKey.startsWith('-----BEGIN PUBLIC KEY-----') ||
      !publicKey.includes('-----END PUBLIC KEY-----'))
  )
    throw Error('Copy the complete edusync_server_key cell from Workbench or use DB_SERVER_KEY_FILE.');
  return {
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    charset: 'utf8mb4',
    dateStrings: true,
    decimalNumbers: true,
    supportBigNumbers: true,
    connectTimeout: 8000,
    timezone: 'Z',
    multipleStatements: false,
    ...(cfg.ca
      ? { ssl: { ca: cfg.ca.includes('BEGIN CERTIFICATE') ? cfg.ca : readFileSync(cfg.ca, 'utf8'), rejectUnauthorized: true, verifyIdentity: true } }
      : publicKey
        ? { serverPublicKey: publicKey }
        : {}),
  };
}
// Every value is a bound parameter. The only dynamic identifiers come from fixed schema maps.
function queries(executor) {
  async function all(sql, ...args) {
    const [rows] = await executor.execute(sql, args);
    return rows;
  }
  async function one(sql, ...args) {
    return (await all(sql, ...args))[0];
  }
  async function run(sql, ...args) {
    const [result] = await executor.execute(sql, args);
    return result.affectedRows;
  }
  return { all, one, run };
}

export async function openStore(cfg) {
  const pool = mysql.createPool({
    ...connectionOptions(cfg),
    connectionLimit: 3,
    waitForConnections: true,
    queueLimit: 100,
  });
  const db = queries(pool);
  try {
    const tables = await db.all(
      "SELECT TABLE_NAME AS tbl FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE'",
    );
    const absent = schemaTables.filter((tbl) => !tables.some((t) => t.tbl === tbl));
    if (absent.length)
      throw Error('Run database/EduSync-Workbench.sql first. Missing tables: ' + absent.join(', '));
  } catch (e) {
    await pool.end();
    throw e;
  }
  return {
    ...db,
    close: () => pool.end(),
    async atomic(fn) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const value = await fn(queries(connection));
        await connection.commit();
        return value;
      } catch (error) {
        await connection.rollback().catch(() => connection.destroy());
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}

export function dbHint(e) {
  if (e.message?.includes('serverPublicKey'))
    return 'Set DB_SERVER_KEY from the Workbench setup result, or specify DB_SERVER_KEY_FILE or DB_SSL_CA. See START-HERE.txt.';
  const hints = {
    ER_BAD_DB_ERROR: 'Run database/EduSync-Workbench.sql in Workbench first.',
    ER_ACCESS_DENIED_ERROR: 'Check DB_USER, DB_PASSWORD and the MySQL account host.',
    ER_DBACCESS_DENIED_ERROR: 'Grant the app account access to the EduSync schema.',
    ECONNREFUSED: 'Start MySQL Server and check DB_HOST and DB_PORT.',
    ENOTFOUND: 'Check DB_HOST.',
    ETIMEDOUT: 'MySQL connection timed out. Check the server address and port.',
  };
  return hints[e.code] || e.message;
}

export async function clean(db, now = Date.now()) {
  await db.run('DELETE FROM sessions WHERE expires<=?', now);
  await db.run('DELETE FROM tokens WHERE expires<=?', now);
  await db.run(
    'DELETE FROM users WHERE sample_until<=? OR (activated IS NULL AND created<?)',
    now,
    now - 3 * 86400000,
  );
  await db.run('DELETE FROM bookings WHERE slot<?', now - 30 * 86400000);
  await db.run('DELETE FROM outbox WHERE created<?', now - 3 * 86400000);
}

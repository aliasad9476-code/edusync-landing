// One-time importer for the earlier EduSync-LMS archive.
// The live server and all normal commands use only MySQL.
import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { settings } from '../server/config.js';
import { openStore, schemaTables, dbHint } from '../server/db.js';
import { writeRecord } from '../server/records.js';

const filename = process.argv[2];
const cfg = settings();
let source, store;
try {
  if (!filename)
    throw Error('Supply the original data/edusync.sqlite path. Stop both applications first.');
  if (cfg.prod || cfg.manual)
    throw Error(
      'Import only into an empty local sandbox. Never import trial or test payments into production.',
    );
  source = new DatabaseSync(resolve(filename), { readOnly: true });
  source.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; BEGIN');
  const rows = (sql, ...args) => source.prepare(sql).all(...args);
  if (rows('PRAGMA user_version')[0].user_version !== 1)
    throw Error('Expected the original EduSync schema version 1.');
  const students = rows('SELECT * FROM users WHERE sample_until IS NULL');
  store = await openStore(cfg.db);
  const summary = {
    students: students.length,
    studyRecords: 0,
    files: 0,
    bookings: 0,
    orders: 0,
    tickets: 0,
  };
  await store.atomic(async (db) => {
    for (const table of schemaTables) {
      if (await db.one('SELECT 1 FROM ' + table + ' LIMIT 1'))
        throw Error('Import stopped. The MySQL schema must be completely empty.');
    }
    // Column names are fixed here, never read from the input file.
    async function copy(table, fields, row) {
      const cols = fields.split(',');
      const values = cols.map((c) => (row[c] instanceof Uint8Array ? Buffer.from(row[c]) : row[c]));
      await db.run(
        'INSERT INTO ' + table + ' (' + fields + ') VALUES (' + cols.map(() => '?').join(',') + ')',
        ...values,
      );
    }
    for (const user of students) {
      await copy(
        'users',
        'id,email,name,password,guardian,created,activated,trial_end,paid_end,cancelled,sample_until,weekly_goal,reminders,path',
        user,
      );
      for (const kind of ['subjects', 'tasks', 'blocks', 'notes', 'goals', 'quizzes', 'attempts']) {
        for (const row of rows(
          'SELECT id,data,updated FROM items WHERE owner=? AND kind=?',
          user.id,
          kind,
        )) {
          const item = { ...JSON.parse(row.data), id: row.id, updated: row.updated };
          await writeRecord(db, user.id, kind, item);
          summary.studyRecords++;
        }
      }
      for (const f of rows(
        'SELECT f.* FROM files f JOIN items n ON n.id=f.note WHERE n.owner=?',
        user.id,
      )) {
        await copy('files', 'id,note,name,mime,content', f);
        summary.files++;
      }
      for (const t of rows('SELECT * FROM tickets WHERE owner=?', user.id)) {
        await copy('tickets', 'id,owner,category,body,created,reply', t);
        summary.tickets++;
      }
      for (const o of rows('SELECT * FROM orders WHERE owner=?', user.id)) {
        if (o.mode === 'manual' && o.status === 'pending')
          throw Error('Close pending manual invoices before migrating.');
        await copy(
          'orders',
          'id,owner,created,amount,mode,status,link,reference,paid_at,valid_until',
          o,
        );
        summary.orders++;
      }
      for (const r of rows('SELECT owner,event AS event_key FROM alerts WHERE owner=?', user.id)) {
        await copy('alerts', 'owner,event_key', r);
      }
    }
    for (const b of rows('SELECT * FROM bookings')) {
      await copy('bookings', 'id,name,email,slot,digest,created,status', b);
      summary.bookings++;
    }
  });
  console.table([summary]);
  console.log('Import complete. Sign in again. Request a fresh approval link for pending accounts.');
} catch (e) {
  console.error('Import failed.', e.code || dbHint(e));
  process.exitCode = 1;
} finally {
  source?.close();
  await store?.close();
}

import { accessSync, constants, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dbHint, openStore, schemaTables } from '../server/db.js';
import { settings, ROOT } from '../server/config.js';
const cfg = settings();
console.log('Node', process.versions.node);
const page = readFileSync(join(ROOT, 'dist/index.html'), 'utf8');
for (const [, asset] of page.matchAll(/(?:src|href)="(\/[^"]+)"/g))
  accessSync(join(ROOT, 'dist', asset), constants.R_OK);
let db;
try {
  db = await openStore(cfg.db);
  const row = await db.one('SELECT VERSION() AS version, DATABASE() AS db_name');
  console.log('MySQL', row.version, '·', row.db_name, '·', schemaTables.length, 'tables');
  console.log('Compiled assets OK. Web address', cfg.origin);
  console.log('Checkout', cfg.manual ? 'manual' : 'sandbox');
  console.log('Messages', cfg.mailKey ? 'mail provider' : 'local operator mailbox');
} catch (e) {
  console.error(dbHint(e));
  process.exitCode = 1;
} finally {
  await db?.close();
}

import { open, unlink } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ROOT } from '../server/config.js';
import { schemaTables } from '../server/db.js';

// Use an InnoDB snapshot and hex literals for arbitrary text and binary data.
// The resulting script targets a NEW schema and can be opened in Workbench.
function literal(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number' && Number.isSafeInteger(value)) return String(value);
  if (Buffer.isBuffer(value)) return "X'" + value.toString('hex') + "'";
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  return "CONVERT(X'" + Buffer.from(str, 'utf8').toString('hex') + "' USING utf8mb4)";
}
export async function backup(db, path) {
  const file = resolve(path || '');
  if (
    !file.endsWith('.sql') ||
    ['dist', 'public', 'src', 'database'].some((d) => file.startsWith(join(ROOT, d) + sep))
  )
    throw Error('Select a new private .sql file outside the web and schema folders.');
  const target = 'edusync_restore_' + randomBytes(6).toString('hex');
  const schema = readFileSync(join(ROOT, 'database/EduSync-Workbench.sql'), 'utf8')
    .replaceAll('edusync_lms', target)
    .replace('CREATE DATABASE IF NOT EXISTS', 'CREATE DATABASE');
  const handle = await open(file, 'wx', 0o600);
  try {
    await handle.writeFile(
      '-- Private backup. Run once on a trusted server. Destination ' +
        target +
        '\n' +
        schema +
        '\nSTART TRANSACTION;\n',
    );
    await db.atomic(async (tx) => {
      for (const table of schemaTables) {
        const columns = await tx.all(
          "SELECT COLUMN_NAME AS col FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND GENERATION_EXPRESSION='' ORDER BY ORDINAL_POSITION",
          table,
        );
        const keys = columns.map((c) => c.col);
        if (!keys.length || !keys.every((k) => /^[a-z_]+$/.test(k)))
          throw Error('Unexpected table format in ' + table);
        const insert = 'INSERT INTO ' + table + ' (' + keys.join(',') + ') VALUES (';
        let start = 0;
        for (;;) {
          const rows = await tx.all(
            'SELECT * FROM ' +
              table +
              ' ORDER BY ' +
              (['sessions', 'tokens'].includes(table)
                ? 'digest'
                : table === 'alerts'
                  ? 'owner,event_key'
                  : table === 'quiz_questions'
                    ? 'quiz,question_no'
                    : 'id') +
              ' LIMIT ' +
              start +
              ',20',
          );
          for (const row of rows)
            await handle.writeFile(insert + keys.map((k) => literal(row[k])).join(',') + ');\n');
          if (rows.length < 20) break;
          start += rows.length;
        }
      }
    });
    await handle.writeFile('COMMIT;\n');
    await handle.close();
    console.log('Saved a private Workbench backup to', file, 'for restore into', target);
  } catch (err) {
    await handle.close();
    await unlink(file);
    throw err;
  }
}

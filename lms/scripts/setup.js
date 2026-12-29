import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { stdin, stdout } from 'node:process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { ROOT, settings } from '../server/config.js';
import { openStore, dbHint } from '../server/db.js';

// Hide the password while reading it. No CLI password arguments or logs.
async function interactive() {
  if (!stdin.isTTY)
    throw Error('Run this setup in an interactive terminal or configure .env from .env.example.');
  let hide = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hide) stdout.write(chunk);
      done();
    },
  });
  const terminal = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  try {
    const host = (await terminal.question('MySQL host [127.0.0.1]  ')).trim() || '127.0.0.1';
    const port = (await terminal.question('MySQL port [3306]  ')).trim() || '3306';
    const user =
      (await terminal.question('MySQL application user [edusync_app]  ')).trim() || 'edusync_app';
    if (!/^[a-zA-Z0-9_.:-]+$/.test(host) || !/^\d+$/.test(port) || !/^[a-zA-Z0-9_.-]+$/.test(user))
      throw Error('Check host, port and user. For other user names use .env.example.');
    stdout.write('MySQL password (hidden)  ');
    hide = true;
    const password = await terminal.question('');
    stdout.write('\n');
    stdout.write('Paste edusync_server_key from the final Workbench result grid (hidden)  ');
    const key = (await terminal.question('')).trim();
    stdout.write('\n');
    if (!/^[A-Za-z0-9+/=]+$/.test(key))
      throw Error(
        'Copy the complete edusync_server_key cell from database/02-local-user.sql. See START-HERE.txt for other connection options.',
      );
    const base =
      'DB_SERVER_KEY=' +
      key +
      '\nDB_HOST=' +
      host +
      '\nDB_PORT=' +
      port +
      '\nDB_NAME=edusync_lms\nDB_USER=' +
      user +
      '\n';
    for (const q of ["'", '"', '`']) {
      const value = base + 'DB_PASSWORD=' + q + password + q + '\n';
      if (!password.includes(q) && parseEnv(value).DB_PASSWORD === password) return value;
    }
    return base + 'DB_PASSWORD_BASE64=' + Buffer.from(password).toString('base64') + '\n';
  } finally {
    terminal.close();
  }
}
const target = join(ROOT, '.env');
let db;
try {
  let content = null;
  if (!existsSync(target) && !process.env.DB_USER) {
    console.log(
      'Run database/EduSync-Workbench.sql in MySQL Workbench first. Type your local database credentials below.',
    );
    content = await interactive();
  }
  const cfg = settings(content ? parseEnv(content) : process.env);
  db = await openStore(cfg.db);
  if (content) {
    writeFileSync(
      target,
      content +
        '\n# Keep this file private. See .env.example for optional settings.\nBILLING_MODE=sandbox\n',
      { flag: 'wx', mode: 0o600 },
    );
    console.log('Saved local settings in .env.');
  }
  console.log('Connected to ' + cfg.db.database + '. Run npm start to open EduSync.');
} catch (e) {
  console.error(dbHint(e));
  console.error('No existing settings were overwritten. Check the Workbench account and the schema.');
  process.exitCode = 1;
} finally {
  await db?.close();
}

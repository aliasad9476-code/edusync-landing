import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, settings } from './config.js';
import { files } from './assets.js';
import { handler } from './api.js';
import { openStore, clean, dbHint } from './db.js';
import { schedule, deliver } from './mail.js';

const args = process.argv.slice(2);
function param(flag) {
  return args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
}
const cfg = settings({
  ...process.env,
  PORT: param('--port') || process.env.PORT,
  HOST: param('--host') || process.env.HOST,
});
process.umask(0o077);
let watcher;
if (args.includes('--dev')) {
  const { build } = await import('vite');
  watcher = await build({
    build: { watch: { exclude: ['**/data/**', '**/dist/**', '**/node_modules/**'] } },
  });
  await new Promise((resolve, reject) =>
    watcher.on('event', (e) => {
      if (e.code === 'END') resolve();
      if (e.code === 'ERROR') reject(e.error);
    }),
  );
  console.log('Watching source files. Refresh the browser after each build.');
}
const dir = join(ROOT, 'dist');
if (!existsSync(join(dir, 'index.html'))) throw Error('Missing frontend. Run npm ci and npm run build.');
const db = await openStore(cfg.db).catch((error) => {
  console.error('MySQL connection failed.', dbHint(error));
  console.error('See START-HERE.txt for the Workbench setup.');
  process.exit(1);
});
let busy = false;
async function jobs() {
  if (busy) return;
  busy = true;
  try {
    await db.atomic(async (tx) => {
      await clean(tx);
      await schedule(tx);
    });
    await deliver(db, cfg);
  } catch (e) {
    console.warn('Background job failed', e.code || e.name);
  } finally {
    busy = false;
  }
}
const server = createServer(handler(db, cfg, files));
server.requestTimeout = 20000;
server.on('error', (e) => {
  console.error('Server could not start.', e.code, 'Check PORT and HOST.');
  process.exit(1);
});
server.listen(cfg.port, cfg.host, () => {
  console.log(
    'EduSync ready at ' +
      cfg.origin +
      ' · ' +
      (cfg.manual ? 'Manual billing' : 'Sandbox checkout') +
      ' · ' +
      (cfg.mailKey ? 'Email enabled' : 'Local mailbox'),
  );
  jobs();
});
const ticker = setInterval(jobs, 30000);
for (const sig of ['SIGTERM', 'SIGINT'])
  process.once(sig, () => {
    clearInterval(ticker);
    server.close(async () => {
      await watcher?.close();
      await db.close();
      process.exit(0);
    });
  });

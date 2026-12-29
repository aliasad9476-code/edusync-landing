import { createServer } from 'node:http';
import { once } from 'node:events';
import { openStore } from '../server/db.js';
import { settings } from '../server/config.js';
import { handler } from '../server/api.js';
import { files } from '../server/assets.js';
import assert from 'node:assert/strict';

import { temporaryDatabase } from './temporary-db.js';
// Each test uses its own newly created MySQL schema. No external emails.
export async function fixture(t, env = {}) {
  const temp = await temporaryDatabase();
  const db = await openStore(temp.config);
  const cfg = settings(env);
  const server = createServer(handler(db, cfg, files));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await db.close();
    await temp.cleanup();
  });
  function client() {
    let cookie = '';
    const request = async (path, opts = {}) => {
      const response = await fetch(new URL(path, url), {
        ...opts,
        headers: { cookie, ...opts.headers },
      });
      const set = response.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return response;
    };
    async function call(path, b, status = 200, method = b ? 'POST' : 'GET') {
      const response = await request('/api/' + path, {
        method,
        headers: { 'X-EduSync': '1', 'Content-Type': 'application/json' },
        body: b ? JSON.stringify(b) : undefined,
      });
      const obj = await response.json();
      assert.equal(response.status, status, path + ' ' + (obj.error || ''));
      return obj;
    }
    call.fetch = request;
    return call;
  }
  return { db, cfg, url, client, call: client(), options: temp.config };
}
export const student = {
  name: 'Student',
  email: 'student@example.com',
  password: 'example-pass-dialog',
  terms: true,
  minor: false,
};
export const lastKey = async (db) =>
  (
    await db.one("SELECT message FROM outbox WHERE message LIKE '%/#/%' ORDER BY seq DESC LIMIT 1")
  ).message.match(/\/#\/\w+\/([a-f0-9]{64})/)[1];

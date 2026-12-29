import { current, account } from './auth.js';
import { booking, book, slots } from './booking.js';
import { order } from './orders.js';
import { change, workspace, getFile, attach, createSessions } from './study.js';
import { active, publicUser, uid, fail, str, int, choice, price, makeRateLimiter } from './utils.js';

async function readBody(req, max) {
  if (
    req.headers['x-edusync'] !== '1' ||
    req.headers['content-type']?.split(';')[0] !== 'application/json'
  )
    fail('Use the EduSync app for this request.', 403);
  if (+req.headers['content-length'] > max) fail('Request too large.', 413);
  if(req.readableEnded && req.body && typeof req.body==="object" && !Array.isArray(req.body) && Buffer.byteLength(JSON.stringify(req.body))<=max)return req.body;
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > max) fail('Request too large.', 413);
    chunks.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {}
  fail('Invalid JSON request.');
}
const auth = [
  'signup',
  'login',
  'logout',
  'sample',
  'forgot',
  'resend',
  'confirm',
  'reset',
  'delete',
  'password',
];
async function session(db, cfg, u, exporting = false) {
  const result = {
    user: u ? publicUser(u) : null,
    mail: !!cfg.mailKey,
    mode: cfg.manual ? 'manual' : 'sandbox',
    price,
  };
  if (!u) return result;
  if (active(u) || exporting) result.data = await workspace(db, u.id, exporting);
  result.orders = await db.all(
    'SELECT id,created,amount,status,mode,paid_at,valid_until FROM orders WHERE owner=? ORDER BY created DESC',
    u.id,
  );
  result.tickets = await db.all(
    'SELECT id,category,body,created,reply FROM tickets WHERE owner=? ORDER BY created DESC',
    u.id,
  );
  return result;
}
async function api(ctx, path) {
  const { req, res, db, cfg, limit } = ctx;
  const [route, kind, id, extra] = path.slice(5).split('/');
  const method = req.method;
  if (extra !== undefined || !route) fail('Route not found.', 404);
  if (
    req.headers['sec-fetch-site'] === 'cross-site' ||
    (cfg.prod && req.headers.origin && req.headers.origin !== cfg.origin)
  )
    fail('Open the app directly.', 403);
  const ip = (cfg.prod && req.headers['x-real-ip']) || req.socket.remoteAddress;
  limit('all:' + ip, 450);
  if (method !== 'GET' && cfg.prod && req.headers.origin !== cfg.origin) fail('Origin mismatch.', 403);
  if (method === 'POST' && auth.includes(route) && route !== 'logout') limit('access:' + ip, 45, 600000);
  const b = method === 'GET' ? {} : await readBody(req, route === 'files' ? 2900000 : 210000);
  if(cfg.academic && [b.email,b.guardian].some(v=>v && !/@example[.]com$/i.test(v)))fail("Use a fictional address ending in @example.com.");
  return db.atomic((tx) => dispatch({ ...ctx, ip, db: tx }, route, kind, id, b));
}

// Reads share one consistent InnoDB snapshot. Writes lock only this student's
// account so an old version, a quota or a checkout cannot be used twice.
async function dispatch(ctx, route, kind, id, b) {
  const { req, res, db, cfg, limit, ip } = ctx;
  const method = req.method;
  const u = (ctx.u = await current(db, req, method !== 'GET'));
  if (route === 'session' && method === 'GET') return session(db, cfg, u);
  if (route === 'slots' && method === 'GET') return slots(db);
  if (route === 'bookings') {
    if (kind && ['GET', 'DELETE'].includes(method)) return booking(db, kind, method === 'DELETE');
    if (method === 'POST' && !kind) {
      limit('book:' + ip, 15, 3600000);
      return book(ctx, b);
    }
  }
  if (auth.includes(route) && method === 'POST') return account(ctx, route, b);
  if (!u) fail('Please sign in again.', 401);
  if (route === 'export' && method === 'GET') {
    limit('export:' + u.id, 5);
    res.setHeader('Content-Disposition', 'attachment; filename="EduSync-export.json"');
    return session(db, cfg, u, true);
  }
  if (route === 'items' && kind === 'blocks' && !id && method === 'POST')
    return createSessions(db, u, b);
  if (route === 'items' && kind && ['POST', 'PUT', 'DELETE'].includes(method))
    return change(db, u, method, kind, id, b);
  if (route === 'files' && kind) {
    if (method === 'GET') {
      const f = await getFile(db, u, kind);
      res.setHeader(
        'Content-Disposition',
        "attachment; filename*=UTF-8''" + encodeURIComponent(f.name).replaceAll("'", '%27'),
      );
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end(f.content);
      return;
    }
    if (['POST', 'DELETE'].includes(method)) return attach(db, u, method, kind, b);
  }
  if (method !== 'POST') fail('Route not found.', 404);
  if (route === 'profile') {
    await db.run(
      'UPDATE users SET name=?,weekly_goal=?,reminders=? WHERE id=?',
      str(b.name, 'First name', 40),
      int(b.weeklyGoal, 1, 100, 'Weekly goal'),
      Number(!u.sample_until && b.reminders === true),
      u.id,
    );
    return {};
  }
  if (u.sample_until) fail('Create a personal account to use this feature.', 403);
  if (route === 'tickets') {
    limit('tickets:' + u.id, 6, 3600000);
    await db.run(
      'INSERT INTO tickets VALUES (?,?,?,?,?,NULL)',
      uid(),
      u.id,
      choice(b.category, ['Account', 'Study tools', 'Billing', 'Other'], 'topic'),
      str(b.body, 'Message', 2000, 5),
      Date.now(),
    );
    return {};
  }
  if (route === 'checkout') return order(db, u, cfg, b);
  if (route === 'renewal-notice') {
    if (typeof b.enabled !== 'boolean') fail('Choose a reminder preference.');
    await db.run('UPDATE users SET cancelled=? WHERE id=?', Number(!b.enabled), u.id);
    return {};
  }
  if (route === 'cancel-order') {
    if (
      !(await db.run(
        "UPDATE orders SET status='cancelled' WHERE id=? AND owner=? AND status='pending' AND link IS NULL",
        str(b.id, 'Invoice ID'),
        u.id,
      ))
    )
      fail('If a payment link was issued, contact support to close it.', 409);
    return {};
  }
  fail('Route not found.', 404);
}

export function handler(db, cfg, files) {
  const limit = makeRateLimiter();
  return async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'",
    );
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
      const path = req.url.split('?')[0];
      if (!path.startsWith('/api/')) return files(req, res, path);
      const value = await api(
        { db, cfg, req, res, limit, secure: cfg.origin.startsWith('https://') },
        path,
      );
      if (!res.writableEnded) res.end(JSON.stringify(value));
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') {
        e.status = 409;
        e.message = 'This entry already exists. Refresh and choose a different value.';
      }
      if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', 'ER_NO_REFERENCED_ROW_2'].includes(e.code)) {
        e.status = 409;
        e.message = 'The record changed while you were working. Refresh and try again.';
      }
      if (!e.status) console.error('Request failed', e.code || e.name, e.stack?.split('\n')[1]);
      if (!res.headersSent) res.statusCode = e.status || 500;
      res.end(
        JSON.stringify({
          error: e.status ? e.message : 'Unable to process the request. Please try again.',
        }),
      );
    }
  };
}

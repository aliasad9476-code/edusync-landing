import { uid, digest, token, day, email, str, verify, fail, passwordHash } from './utils.js';
import { seed } from './study.js';
import { enqueue } from './mail.js';
export const sessionDigest = (req) =>
  digest(/(?:^|;\s*)edu_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1] || '');
export async function current(db, req, lock = false) {
  if (!req.headers.cookie?.includes('edu_session=')) return undefined;
  return await db.one(
    'SELECT u.* FROM sessions s JOIN users u ON u.id=s.owner WHERE s.digest=? AND s.expires>? AND (sample_until IS NULL OR sample_until>?)' +
      (lock ? ' FOR UPDATE' : ''),
    sessionDigest(req),
    Date.now(),
    Date.now(),
  );
}
export function clearCookie(res, secure) {
  res.setHeader(
    'Set-Cookie',
    'edu_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : ''),
  );
}
async function session(ctx, id, ttl = day * 14) {
  const { db, req, res, secure } = ctx,
    key = token();
  if (req.headers.cookie?.includes('edu_session='))
    await db.run('DELETE FROM sessions WHERE digest=?', sessionDigest(req));
  await db.run('INSERT INTO sessions VALUES(?,?,?)', digest(key), id, Date.now() + ttl);
  res.setHeader(
    'Set-Cookie',
    'edu_session=' +
      key +
      '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
      Math.ceil(ttl / 1000) +
      (secure ? '; Secure' : ''),
  );
}
async function issue(db, cfg, u, kind) {
  const t = token(),
    reset = kind === 'reset';
  const url = cfg.origin + '/#/' + kind + '/' + t;
  await db.run(
    'REPLACE INTO tokens VALUES(?,?,?,?)',
    digest(t),
    u.id,
    kind,
    Date.now() + (reset ? 1800000 : day),
  );
  const guardian = !!u.guardian;
  const message = reset
    ? 'Choose a new password within 30 minutes. The link is single use.'
    : (guardian
        ? 'A student has requested your help with an EduSync account. Approve only if you are their guardian and agree to the study workspace and data use.'
        : 'Confirm your email to activate your personal workspace.') + ' This link lasts 24 hours.';
  await enqueue(
    db,
    u.id,
    u.guardian || u.email,
    reset
      ? 'Reset your EduSync password'
      : guardian
        ? 'Review a student’s EduSync request'
        : 'Activate EduSync',
    message + '\n\n' + url + '\n\nIf you did not request this, ignore this message.',
  );
}
export async function account(ctx, route, b) {
  const { db, cfg, req, res, secure, u, limit } = ctx;
  const now = Date.now();
  if (route === 'logout') {
    if (u?.sample_until) await db.run('DELETE FROM users WHERE id=?', u.id);
    if (req.headers.cookie?.includes('edu_session='))
      await db.run('DELETE FROM sessions WHERE digest=?', sessionDigest(req));
    clearCookie(res, secure);
    return {};
  }
  if (route === 'sample') {
    if (u) fail('Sign out first to start a sample.', 409);
    const id = uid(),
      ttl = 2 * 3600000;
    await db.run(
      "INSERT INTO users(id,name,created,activated,sample_until,path) VALUES(?, 'Ayesha',?,?,?,'sample')",
      id,
      now,
      now,
      now + ttl,
    );
    await seed(db, await db.one('SELECT * FROM users WHERE id=?', id));
    await session(ctx, id, ttl);
    return {};
  }
  if (route === 'signup') {
    if (u && !u.sample_until) fail('Sign out before creating a new account.', 409);
    if (b.terms !== true || typeof b.minor !== 'boolean')
      fail('Review the account terms and choose who is registering.');
    const name = str(b.name, 'First name', 40);
    const addr = email(b.email);
    const guardian = b.minor ? email(b.guardian) : null;
    if (guardian === addr) fail('Please use a separate guardian address.');
    const hash = await passwordHash(b.password);
    if (await db.one('SELECT 1 FROM users WHERE email=?', addr))
      fail('This address is already registered. Sign in or reset your password.', 409);
    const path = b.booking ? 'demo' : 'trial';
    if (b.booking) {
      const booking = await db.one(
        "SELECT * FROM bookings WHERE digest=? AND email=? AND status='booked' AND slot<=? FOR UPDATE",
        digest(b.booking),
        guardian || addr,
        now,
      );
      if (!booking)
        fail('Use your demo email and booking link after your scheduled session, or choose a trial.');
      await db.run("UPDATE bookings SET status='joined' WHERE id=?", booking.id);
    }
    const id = uid(),
      pending = !!(cfg.mailKey || guardian);
    await db.run(
      'INSERT INTO users(id,name,email,password,guardian,created,activated,trial_end,path) VALUES(?,?,?,?,?,?,?,?,?)',
      id,
      name,
      addr,
      hash,
      guardian,
      now,
      pending ? null : now,
      pending || path === 'demo' ? null : now + day * 7,
      path,
    );
    if (pending) await issue(db, cfg, { id, email: addr, guardian }, 'confirm');
    else await session(ctx, id);
    if (u?.sample_until) await db.run('DELETE FROM users WHERE id=?', u.id);
    return { pending };
  }
  if (route === 'login') {
    const addr = email(b.email);
    limit('login:' + digest(addr), 15, 600000);
    const a = await db.one('SELECT * FROM users WHERE email=?', addr);
    if (
      !(await verify(b.password, a?.password)) ||
      !a ||
      a.password !== (await db.one('SELECT password FROM users WHERE id=? FOR UPDATE', a.id))?.password
    )
      fail('Email or password is incorrect.', 401);
    if (!a.activated) fail('Confirm the account by email first. You can request a new link below.', 403);
    if (u?.sample_until) await db.run('DELETE FROM users WHERE id=?', u.id);
    await session(ctx, a.id);
    return {};
  }
  if (route === 'forgot' || route === 'resend') {
    const addr = email(b.email);
    limit('mail:' + digest(addr), 4, 600000);
    const a = await db.one('SELECT * FROM users WHERE email=? FOR UPDATE', addr);
    if (a && Boolean(a.activated) === (route === 'forgot'))
      await issue(db, cfg, a, a.activated ? 'reset' : 'confirm');
    return { ok: true };
  }
  if (route === 'confirm' || route === 'reset') {
    const hash = route === 'reset' ? await passwordHash(b.password) : null;
    const r = await db.one(
      'SELECT t.owner,u.path,u.guardian FROM tokens t JOIN users u ON u.id=t.owner WHERE t.digest=? AND t.kind=? AND t.expires>? FOR UPDATE',
      digest(b.token),
      route,
      Date.now(),
    );
    if (!r) fail('This link has expired or has already been used. Request another link from Sign in.');
    if (hash) {
      await db.run('UPDATE users SET password=? WHERE id=?', hash, r.owner);
      await db.run('DELETE FROM sessions WHERE owner=?', r.owner);
    } else {
      if (b.approved !== true) fail('Review the request before approving.');
      await db.run(
        'UPDATE users SET activated=?,trial_end=? WHERE id=? AND activated IS NULL',
        now,
        r.path === 'trial' ? now + 7 * day : null,
        r.owner,
      );
    }
    await db.run('DELETE FROM tokens WHERE owner=?', r.owner);
    return {};
  }
  if (!u || u.sample_until) fail('Sign in with your own account.', 403);
  if (
    !(await verify(b.password, u.password)) ||
    (await db.one('SELECT password FROM users WHERE id=? FOR UPDATE', u.id))?.password !== u.password
  )
    fail('Check your current password.', 403);
  if (route === 'delete') {
    if (await db.one("SELECT 1 FROM orders WHERE owner=? AND status='pending'", u.id))
      fail('Close your pending invoice with support before deleting this account.');
    await db.run('DELETE FROM outbox WHERE owner=? OR (owner IS NULL AND recipient=?)', u.id, u.email);
    await db.run('DELETE FROM bookings WHERE email=?', u.email);
    await db.run('DELETE FROM users WHERE id=?', u.id);
    clearCookie(res, secure);
    return {};
  }
  if (route === 'password') {
    const hash = await passwordHash(b.next);
    if (!(await db.run('UPDATE users SET password=? WHERE id=? AND password=?', hash, u.id, u.password)))
      fail('Account details changed. Sign in again.', 409);
    await db.run('DELETE FROM tokens WHERE owner=?', u.id);
    await db.run('DELETE FROM sessions WHERE owner=?', u.id);
    await session(ctx, u.id);
    return {};
  }
  fail('Unknown account action.', 404);
}

import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
export const uid = randomUUID;
export const token = () => randomBytes(32).toString('hex');
export const digest = (value) => createHash('sha256').update(String(value)).digest('hex');
export const day = 86_400_000;
export const price = 300;
export const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};
export function str(v, label, limit = 100, min = 1) {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > limit || v.includes('\x00'))
    fail(label + ' must contain ' + min + '–' + limit + ' characters.');
  return v.trim();
}
export function email(v) {
  const address = str(v, 'Email', 254).toLowerCase();
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(address)) fail('Enter a valid email address.');
  return address;
}
export function int(v, lo, hi, label = 'Number') {
  if (!Number.isSafeInteger(v) || v < lo || v > hi)
    fail(label + ' must be between ' + lo + ' and ' + hi + '.');
  return v;
}
export function choice(v, values, label = 'option') {
  if (!values.includes(v)) fail('Choose a valid ' + label + '.');
  return v;
}
const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export async function passwordHash(password) {
  if (typeof password !== 'string' || password.trim().length < 10 || password.length > 128)
    fail('Use 10 to 128 characters for your password.');
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64, options);
  return salt + ':' + key.toString('hex');
}
export async function verify(password, encoded) {
  if (typeof password !== 'string' || password.length > 128) return false;
  const [salt, expected] = (encoded || 'empty:').split(':');
  const got = await derive(password, salt, 64, options);
  return Boolean(expected) && timingSafeEqual(got, Buffer.from(expected, 'hex'));
}
export function addMonth(ms) {
  // Calendar month in Pakistan time. Clamp the day at the last day of a shorter month.
  const d = new Date(ms + 5 * 3600000),
    n = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + 1, 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(n, last));
  return d.getTime() - 5 * 3600000;
}
export const expires = (u) => Math.max(u.trial_end || 0, u.paid_end || 0, u.sample_until || 0);
export const active = (u, now = Date.now()) => !!u.activated && expires(u) > now;
export function publicUser(u) {
  const status = !u.activated
    ? 'pending'
    : !active(u)
      ? 'expired'
      : u.sample_until
        ? 'sample'
        : u.paid_end > Date.now()
          ? 'paid'
          : 'trial';
  return {
    name: u.name,
    email: u.email,
    id: u.id,
    guardianAssisted: !!u.guardian,
    weeklyGoal: u.weekly_goal,
    reminders: !!u.reminders,
    status,
    trialEnd: u.trial_end,
    paidEnd: u.paid_end,
    end: expires(u),
    cancelled: !!u.cancelled,
    path: u.path,
  };
}
export function makeRateLimiter() {
  const entries = new Map();
  return (key, max, windowMs = 60000) => {
    const now = Date.now();
    if (entries.size > 5000) for (const [k, v] of entries) if (v.until < now) entries.delete(k);
    if (entries.size > 15000 && !entries.has(key)) fail('Please try again in a few minutes.', 429);
    let r = entries.get(key);
    if (!r || r.until < now) {
      r = { until: now + windowMs, count: 0 };
      entries.set(key, r);
    }
    if (++r.count > max) fail('Too many attempts. Please wait a few minutes.', 429);
  };
}

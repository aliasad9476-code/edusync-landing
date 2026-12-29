import { uid, day, price, addMonth, expires, fail } from './utils.js';
import { enqueue } from './mail.js';

export async function settle(db, id, ref, mode = 'manual') {
  const o = await db.one(
    "SELECT * FROM orders WHERE id=? AND status='pending' AND mode=? FOR UPDATE",
    id,
    mode,
  );
  if (!o || o.amount !== price) fail('No matching pending invoice.', 409);
  if (!ref || ref.length > 150 || (await db.one('SELECT 1 FROM orders WHERE reference=?', ref)))
    fail('Use a unique payment reference.', 409);
  if (mode === 'manual' && !o.link) fail('Attach a verified checkout link first.');
  const u = await db.one('SELECT * FROM users WHERE id=? FOR UPDATE', o.owner);
  const end = addMonth(Math.max(Date.now(), expires(u)));
  await db.run(
    "UPDATE orders SET status='paid',paid_at=?,valid_until=?,reference=?,link=NULL WHERE id=?",
    Date.now(),
    end,
    ref,
    id,
  );
  await db.run('UPDATE users SET paid_end=?,cancelled=0 WHERE id=?', end, u.id);
  await enqueue(
    db,
    u.id,
    u.guardian || u.email,
    'EduSync ' + (mode === 'sandbox' ? 'test ' : '') + 'receipt',
    'Invoice ' +
      id +
      ' · PKR ' +
      o.amount +
      ' for one month. Access through ' +
      new Date(end).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' }) +
      ' PKT. No automatic charge.' +
      (mode === 'sandbox' ? ' This is a simulation. No money moved.' : ''),
  );
  return { end };
}
export async function order(db, u, cfg, b) {
  if (!u.activated || u.sample_until) fail('A verified student account is required.', 403);
  if (b.agreed !== true || b.price !== price || b.mode !== (cfg.manual ? 'manual' : 'sandbox'))
    fail('Review the current plan details first.');
  if (u.paid_end > Date.now() + 7 * day) fail('Renewal opens in the final seven days of access.', 409);
  if (await db.one("SELECT id FROM orders WHERE owner=? AND status='pending'", u.id))
    fail('An invoice is already pending.', 409);
  const id = uid();
  await db.run(
    "INSERT INTO orders(id,owner,created,amount,status,mode) VALUES(?,?,?,?,'pending',?)",
    id,
    u.id,
    Date.now(),
    price,
    b.mode,
  );
  if (cfg.manual) {
    await enqueue(
      db,
      u.id,
      u.guardian || u.email,
      'EduSync invoice request',
      'Reference ' +
        id +
        '. You requested one month of student access for PKR ' +
        price +
        '. We will send a separate payment link. No charge has been made.',
    );
    return { pending: true, id };
  }
  return settle(db, id, 'sandbox-' + id, 'sandbox');
}
export async function paymentLink(db, cfg, id, link) {
  const o = await db.one(
    "SELECT u.id,u.email,u.guardian FROM orders o JOIN users u ON o.owner=u.id WHERE o.id=? AND o.mode='manual' AND o.status='pending' FOR UPDATE",
    id,
  );
  if (!o || !cfg.manual) fail('Check the pending order ID and billing mode.');
  const parsed = new URL(link);
  if (
    parsed.protocol !== 'https:' ||
    parsed.host !== cfg.checkoutHost ||
    parsed.username ||
    parsed.password
  )
    fail('Use the approved HTTPS checkout host.');
  if (await db.one('SELECT 1 FROM orders WHERE link=? AND id!=?', parsed.href, id))
    fail('Use a unique checkout link.');
  await db.run('UPDATE orders SET link=? WHERE id=?', parsed.href, id);
  await enqueue(
    db,
    o.id,
    o.guardian || o.email,
    'Review your EduSync payment',
    'Invoice ' +
      id +
      '. One month costs PKR 300. No automatic renewal. Only proceed if you requested this plan. Open the hosted checkout at ' +
      parsed.href +
      ' . Access starts after the payment is verified.',
  );
}

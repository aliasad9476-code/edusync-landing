import { today, offset, weekday, stamp, format } from '../shared.js';
import { uid, token, digest, str, email, fail } from './utils.js';
import { enqueue } from './mail.js';
export async function slots(db, now = Date.now()) {
  const taken = new Set(
    (await db.all("SELECT slot FROM bookings WHERE status='booked' AND slot>?", now)).map((x) => x.slot),
  );
  const open = [];
  for (let i = 1; i <= 10; i++) {
    const date = offset(today(now), i);
    if (weekday(date) === 0) continue;
    for (const clock of ['15:00', '17:00', '19:00']) {
      const at = stamp(date, clock);
      if (!taken.has(at)) open.push(at);
    }
  }
  return open;
}
export async function book(ctx, b) {
  const { db, cfg, limit } = ctx;
  const name = str(b.name, 'First name', 40),
    addr = email(b.email);
  if (b.consent !== true) fail('Confirm that we can contact you for the demo.');
  limit('booking:' + digest(addr), 4, 3600000);
  if (!(await slots(db)).includes(b.slot)) fail('This slot is unavailable. Pick another time.', 409);
  if (
    await db.one(
      "SELECT 1 FROM bookings WHERE email=? AND status='booked' AND slot>? FOR UPDATE",
      addr,
      Date.now(),
    )
  )
    fail(
      'A future demo is already reserved. Use the cancellation link in your confirmation to reschedule.',
      409,
    );
  const id = uid(),
    key = token();
  await db.run(
    'INSERT INTO bookings(id,name,email,slot,digest,created) VALUES(?,?,?,?,?,?)',
    id,
    name,
    addr,
    b.slot,
    digest(key),
    Date.now(),
  );
  await enqueue(
    db,
    null,
    addr,
    'Your EduSync demo',
    'Your 15-minute walkthrough is booked for ' +
      format(b.slot, { dateStyle: 'medium', timeStyle: 'short' }) +
      ' PKT. Your host will share joining details separately.\nManage this booking at ' +
      cfg.origin +
      '/#/booking/' +
      key,
  );
  return { id, key, slot: b.slot };
}
export async function booking(db, key, cancel = false) {
  const b = await db.one(
    'SELECT id,slot,status FROM bookings WHERE digest=?' + (cancel ? ' FOR UPDATE' : ''),
    digest(key),
  );
  if (!b) fail('Booking unavailable.', 404);
  if (cancel) {
    if (b.status !== 'booked' || b.slot <= Date.now()) fail('This booking cannot be cancelled.');
    await db.run("UPDATE bookings SET status='cancelled' WHERE id=?", b.id);
    b.status = 'cancelled';
  }
  return b;
}

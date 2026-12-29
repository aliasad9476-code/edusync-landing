import { uid, day } from './utils.js';
import { eventTime, stamp } from '../shared.js';
export async function enqueue(db, owner, recipient, subject, message) {
  await db.run(
    'INSERT INTO outbox(id,owner,recipient,subject,message,created) VALUES(?,?,?,?,?,?)',
    uid(),
    owner,
    recipient,
    subject,
    message,
    Date.now(),
  );
}
export async function schedule(db, now = Date.now()) {
  async function once(u, key, subject, message) {
    if (await db.run('INSERT IGNORE INTO alerts VALUES (?,?)', u.id, key))
      await enqueue(db, u.id, u.email, subject, message);
  }
  for (const u of await db.all(
    'SELECT * FROM users WHERE activated IS NOT NULL AND sample_until IS NULL',
  )) {
    const end = Math.max(u.paid_end || 0, u.trial_end || 0);
    if (end <= now) continue;
    if (!u.cancelled && end - now <= day)
      await once(
        u,
        'end:' + end,
        'EduSync access ends soon',
        'Your ' +
          (u.paid_end ? 'plan' : 'trial') +
          ' ends within 24 hours. There is no automatic charge. You can review access and export your work in Settings.',
      );
    if (!u.reminders) continue;
    for (const r of await db.all(
      "SELECT id,'tasks' kind,due_date AS day_value,due_time AS clock_value,reminder FROM tasks WHERE owner=? AND completed_at IS NULL AND reminder>0 UNION ALL SELECT id,'blocks',study_date,start_time,reminder FROM study_sessions WHERE owner=? AND completed_at IS NULL AND reminder>0",
      u.id,
      u.id,
    )) {
      const v = { date: r.day_value, time: r.clock_value.slice(0, 5), reminder: r.reminder };
      if (eventTime(v) <= now && stamp(v.date, v.time) > now)
        await once(
          u,
          r.id + ':' + eventTime(v),
          'EduSync study reminder',
          'You have a ' +
            (r.kind === 'tasks' ? 'task due' : 'study session') +
            ' at ' +
            v.time +
            ' PKT on ' +
            v.date +
            '. Open your planner to see the details.',
        );
    }
  }
}
export async function deliver(db, cfg, send = fetch) {
  if (!cfg.mailKey) return;
  const messages = await db.all(
    'SELECT * FROM outbox WHERE sent IS NULL AND attempts<5 AND next_attempt<=? ORDER BY created LIMIT 10',
    Date.now(),
  );
  for (const m of messages) {
    try {
      const response = await send('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: 'Bearer ' + cfg.mailKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': m.id,
        },
        body: JSON.stringify({ from: cfg.from, to: [m.recipient], subject: m.subject, text: m.message }),
      });
      if (!response.ok) throw Error();
      await db.run("UPDATE outbox SET sent=?,message='' WHERE id=?", Date.now(), m.id);
    } catch {
      await db.run(
        'UPDATE outbox SET attempts=attempts+1,next_attempt=? WHERE id=?',
        Date.now() + 60_000 * 2 ** m.attempts,
        m.id,
      );
      console.warn('Email queued for retry:', m.id);
    }
  }
}

import { backup } from './backup.js';
import { openStore, dbHint } from '../server/db.js';
import { settings } from '../server/config.js';
import { settle, paymentLink } from '../server/orders.js';
import { enqueue } from '../server/mail.js';
import { str, fail } from '../server/utils.js';
import { format } from '../shared.js';
const cfg = settings();
const [cmd, id, value] = process.argv.slice(2);
const date = (x) => format(x, { dateStyle: 'medium', timeStyle: 'short' }) + ' PKT';
let db;
try {
  db = await openStore(cfg.db);
  switch (cmd) {
    case 'metrics': {
      // Current accounts only. Samples and sandbox payments are separate.
      for (const path of ['trial', 'demo']) {
        const counts = await db.one(
          `SELECT COUNT(*) AS activated_accounts,
       COUNT(CASE WHEN EXISTS(SELECT 1 FROM subjects s WHERE s.owner=u.id)
       AND EXISTS(SELECT 1 FROM tasks t WHERE t.owner=u.id) THEN 1 END) AS with_subject_and_task,
       COUNT(CASE WHEN EXISTS(SELECT 1 FROM orders o WHERE o.owner=u.id AND mode='manual' AND status='paid') THEN 1 END) AS verified_paid,
       COUNT(CASE WHEN (SELECT COUNT(*) FROM orders o WHERE o.owner=u.id AND mode='manual' AND status='paid')>1 THEN 1 END) AS renewed,
       COUNT(CASE WHEN EXISTS(SELECT 1 FROM orders o WHERE o.owner=u.id AND mode='sandbox' AND status='paid') THEN 1 END) AS test_checkout
       FROM users u WHERE path=? AND activated IS NOT NULL`,
          path,
        );
        console.table([{ path, ...counts }]);
      }
      break;
    }
    case 'mail':
      if (cfg.mailKey) fail('Local mailbox is disabled when using a mail service.');
      for (const r of await db.all('SELECT * FROM outbox ORDER BY seq DESC LIMIT 40'))
        console.log(date(r.created), r.recipient, r.subject, '\n' + r.message + '\n');
      break;
    case 'bookings':
      console.table(
        (
          await db.all("SELECT id,name,email,slot FROM bookings WHERE status='booked' ORDER BY slot")
        ).map((row) => ({ ...row, slot: date(row.slot) })),
      );
      break;
    case 'invite': {
      const r = await db.one("SELECT * FROM bookings WHERE id=? AND status='booked'", id);
      if (!r || new URL(value).protocol !== 'https:')
        fail('Check the booking ID and HTTPS meeting URL.');
      await enqueue(
        db,
        null,
        r.email,
        'Join your EduSync demo',
        'Meet your host at ' + date(r.slot) + ' using ' + value,
      );
      console.log('Invitation queued.');
      break;
    }
    case 'tickets':
      console.table(
        await db.all('SELECT id,category,body,reply FROM tickets ORDER BY created DESC LIMIT 50'),
      );
      break;
    case 'reply':
      if (!(await db.run('UPDATE tickets SET reply=? WHERE id=?', str(value, 'Reply', 2000), id)))
        fail('Unknown ticket.');
      console.log('Response available in Settings.');
      break;
    case 'orders':
      console.table(
        await db.all(
          "SELECT id,amount,mode,status,link IS NOT NULL AS link_sent FROM orders WHERE status='pending' ORDER BY created",
        ),
      );
      break;
    case 'link':
      await db.atomic((tx) => paymentLink(tx, cfg, id, value));
      console.log('Link queued for delivery.');
      break;
    case 'settle':
      if (!cfg.manual || process.argv[5] !== '--verified')
        fail(
          'Verify merchant status, invoice, currency and amount independently before confirming with --verified.',
        );
      await db.atomic((tx) => settle(tx, id, str(value, 'Merchant reference', 150)));
      console.log('Access updated. Receipt queued.');
      break;
    case 'void':
      if (
        value !== '--disabled' ||
        !(await db.run(
          "UPDATE orders SET status='cancelled',link=NULL WHERE id=? AND status='pending'",
          id,
        ))
      )
        fail('Disable the unpaid link at your provider first. Use void ID --disabled.');
      console.log('Order closed.');
      break;
    case 'backup':
      await backup(db, id);
      break;
    default:
      console.log(
        'Commands: metrics | mail | bookings | invite ID URL | tickets | reply ID "message" | orders | link ID URL | settle ID REF --verified | void ID --disabled | backup PATH.sql',
      );
  }
} catch (e) {
  console.error(dbHint(e));
  process.exitCode = 1;
} finally {
  await db?.close();
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, clean } from '../server/db.js';
import { paymentLink, settle } from '../server/orders.js';
import { settings } from '../server/config.js';
import { schedule, deliver } from '../server/mail.js';
import { day, addMonth } from '../server/utils.js';
import { offset, stamp, today } from '../shared.js';
import { fixture, student, lastKey } from './fixture.js';

test('Compiled app is self-contained. Only approved static assets are public', async (t) => {
  const { call } = await fixture(t);
  const page = await (await call.fetch('/')).text();
  assert.match(page, /EduSync/);
  for (const [, asset] of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    const response = await call.fetch(asset);
    assert.equal(response.status, 200, asset);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  for (const f of [
    '/server/config.js',
    '/.env',
    '/database/EduSync-Workbench.sql',
    '/assets/%2E%2E%2Fpackage.json',
    '/package.json',
    '/reference/EduSync_Conversion_Landing_Page.html',
  ])
    assert.equal((await call.fetch(f)).status, 404);
  assert.equal((await call.fetch('/api/signup', { method: 'POST', body: '{}' })).status, 403);
  await call('export', null, 401);
  assert.throws(() => settings({ NODE_ENV: 'production' }));
});
test('MySQL records persist through a new connection pool', async (t) => {
  const { options, db } = await fixture(t);
  await db.run("INSERT INTO users(id,name,created) VALUES ('abc','Test',123)");
  const other = await openStore(options);
  try {
    assert.equal((await other.one('SELECT name FROM users')).name, 'Test');
  } finally {
    await other.close();
  }
});
test('Sample workspaces are isolated, temporary, editable and erased on sign-out', async (t) => {
  const { call, db, client } = await fixture(t);
  const other = client();
  await call('sample', {});
  await other('sample', {});
  const a = await call('session'),
    b = await other('session');
  assert.equal(a.user.status, 'sample');
  assert.notEqual(a.user.id, b.user.id);
  const task = a.data.tasks[0];
  await other('items/tasks/' + task.id, task, 404, 'PUT');
  await call('items/tasks/' + task.id, { ...task, done: true }, 200, 'PUT');
  await call('items/tasks/' + task.id, task, 409, 'PUT');
  await call('items/subjects/' + a.data.subjects[0].id, a.data.subjects[0], 409, 'DELETE');
  await call('checkout', { agreed: true, mode: 'sandbox', price: 300 }, 403);
  await call('logout', {});
  assert.equal((await call('session')).user, null);
  assert.equal((await db.one('SELECT count(*) n FROM tasks WHERE owner=?', a.user.id)).n, 0);
  await clean(db, Date.now() + day);
  assert.equal((await db.one('SELECT count(*) n FROM users')).n, 0);
});
test('Study records enforce dates, ownership, scores, version checks and deletion', async (t) => {
  const { call } = await fixture(t);
  await call('sample', {});
  const subject = (await call('items/subjects', { title: 'History', color: 'rose' })).id;
  await call('items/subjects', { title: 'history', color: 'blue' }, 409);
  const task = { date: today(), time: '15:00', type: 'Exam', priority: 'High', title: 'Quiz', subject };
  await call('items/tasks', { ...task, date: '2030-02-30' }, 400);
  await call('items/tasks', { ...task, subject: 'unknown' }, 404);
  await call('items/tasks', task);
  await call('items/blocks', { ...task, time: '23:59', duration: 60 }, 400);
  await call('items/blocks', { ...task, duration: 45, weeks: 3 });
  const blocks = (await call('session')).data.blocks.filter((x) => x.subject === subject);
  assert.deepEqual(
    blocks.map((x) => x.date),
    [today(), offset(today(), 7), offset(today(), 14)],
  );
  await call('items/blocks', { ...task, date: '2099-12-31', duration: 30, weeks: 2 }, 400);
  assert.equal((await call('session')).data.blocks.filter((x) => x.subject === subject).length, 3);
  await call('items/goals', { ...task, current: 9, target: 5, unit: 'pages' }, 400);
  const goal = await call('items/goals', { ...task, current: 2, target: 5, unit: 'pages' });
  const up = await call('items/goals/' + goal.id, { ...goal, current: 4 }, 200, 'PUT');
  assert.equal(up.current, 4);
  const quiz = await call('items/quizzes', {
    title: 'Capital cities',
    subject,
    questions: [{ prompt: 'Capital of Pakistan?', options: ['Lahore', 'Islamabad'], correct: 1 }],
  });
  const b = { quiz: quiz.id, quizVersion: quiz.updated, answers: [0], score: 100 };
  await call('items/attempts', { ...b, answers: [4] }, 400);
  await call('items/attempts', { ...b, quizVersion: 0 }, 409);
  const result = await call('items/attempts', b);
  assert.equal(result.score, 0);
  const right = await call('items/attempts', { ...b, answers: [1] });
  assert.equal(right.score, 1);
  await call('items/quizzes/' + quiz.id, quiz, 200, 'DELETE');
  assert.equal((await call('session')).data.attempts.length, 0);
});
test('Sign-up, login, private attachments, exports, help and account deletion', async (t) => {
  const { db, call, client } = await fixture(t);
  await call('signup', { ...student, terms: false }, 400);
  await call('signup', student);
  const me = await call('session');
  assert.equal(me.user.status, 'trial');
  assert.ok(Math.abs(me.user.end - Date.now() - 7 * day) < 5000);
  assert.ok(!JSON.stringify(me).includes(student.password));
  assert.notEqual((await db.one('SELECT password FROM users')).password, student.password);
  await call('logout', {});
  await call('login', { ...student, password: 'invalid' }, 401);
  await call('login', student);
  const note = await call('items/notes', { title: 'Chapter 1', body: 'outline' });
  const content = Buffer.from('Study material').toString('base64');
  await call('files/' + note.id, { name: 'spoofed.pdf', content }, 400);
  const f = await call('files/' + note.id, { name: 'notes.txt', content });
  assert.equal(await (await call.fetch('/api/files/' + f.id)).text(), 'Study material');
  const other = client();
  await other('sample', {});
  await other('files/' + f.id, null, 404);
  const snapshot = await call('export');
  assert.equal(snapshot.data.notes[0].files[0].content, content);
  await call('files/' + f.id, {}, 200, 'DELETE');
  await call('profile', { name: 'Updated', weeklyGoal: 8, reminders: true });
  await call('tickets', { category: 'Study tools', body: 'Where are notes?' });
  assert.equal((await call('session')).tickets.length, 1);
  await call('password', { password: student.password, next: 'another-long-passphrase' });
  await call('delete', { password: student.password }, 403);
  await call('delete', { password: 'another-long-passphrase' });
  assert.equal((await call('session')).user, null);
  assert.equal((await db.one('SELECT count(*) n FROM tickets')).n, 0);
});
test('Parent confirmation precedes activation. Reset links are single use and revoke sessions', async (t) => {
  const { call, db } = await fixture(t);
  await call('signup', { ...student, minor: true, guardian: student.email }, 400);
  const guardian = 'family@example.com';
  assert.equal((await call('signup', { ...student, minor: true, guardian })).pending, true);
  assert.equal((await db.one('SELECT recipient FROM outbox')).recipient, guardian);
  assert.equal((await call('session')).user, null);
  await call('login', student, 403);
  const token = await lastKey(db);
  await call('confirm', { token, approved: false }, 400);
  await call('confirm', { token, approved: true });
  await call('confirm', { token, approved: true }, 400);
  await call('login', student);
  assert.equal((await call('session')).user.guardianAssisted, true);
  await call('forgot', { email: student.email });
  const next = await lastKey(db);
  const change = { token: next, password: 'new-safe-example' };
  await call('reset', change);
  await call('reset', change, 400);
  assert.equal((await call('session')).user, null);
  await call('login', { ...student, password: change.password });
});
test('Expired access is read-restricted, exportable and renewable in sandbox', async (t) => {
  const { db, call } = await fixture(t);
  await call('signup', student);
  await call('items/notes', { title: 'Keep me' });
  await db.run('UPDATE users SET trial_end=1');
  const current = await call('session');
  assert.equal(current.user.status, 'expired');
  assert.equal(current.data, undefined);
  await call('items/notes', { title: 'Test' }, 402);
  assert.equal((await call('export')).data.notes.length, 1);
  const b = { agreed: true, price: 300, mode: 'sandbox' };
  await call('checkout', { ...b, price: 0 }, 400);
  await call('checkout', b);
  await call('checkout', b, 409);
  const paid = await call('session');
  assert.equal(paid.user.status, 'paid');
  assert.equal(paid.orders[0].amount, 300);
  assert.equal(paid.data.notes[0].title, 'Keep me');
  await call('renewal-notice', { enabled: false });
  assert.equal((await call('session')).user.cancelled, true);
});
test('Demo reservation, duplicate prevention, cancellation and direct plan after demo', async (t) => {
  const { call, db } = await fixture(t);
  const slots = await call('slots'),
    b = { slot: slots[0], name: student.name, email: student.email, consent: true };
  const first = await call('bookings', b);
  assert.equal((await call('bookings/' + first.key)).status, 'booked');
  await call('bookings', { ...b, email: 'another@example.com' }, 409);
  await call('bookings/' + first.key, {}, 200, 'DELETE');
  const second = await call('bookings', b);
  await call('signup', { ...student, booking: second.key }, 400);
  await db.run('UPDATE bookings SET slot=1 WHERE id=?', second.id);
  await call('signup', { ...student, booking: second.key });
  const a = await call('session');
  assert.equal(a.user.path, 'demo');
  assert.equal(a.user.trialEnd, null);
  assert.equal(a.user.status, 'expired');
});
test('Payment link goes through an operator. Only verified manual orders extend access', async (t) => {
  const { cfg, db, call } = await fixture(t, {
    BILLING_MODE: 'manual',
    CHECKOUT_HOST: 'pay.example.org',
    RESEND_API_KEY: 'test-only',
    MAIL_FROM: 'noreply@example.org',
  });
  await call('signup', student);
  await call('confirm', { token: await lastKey(db), approved: true });
  await call('login', student);
  const trial = (await call('session')).user.end;
  const b = { agreed: true, price: 300, mode: 'manual' };
  await call('checkout', { ...b, mode: 'sandbox' }, 400);
  const first = await call('checkout', b);
  await call('cancel-order', { id: first.id });
  const { id } = await call('checkout', b);
  await assert.rejects(() => settle(db, id, 'abc'));
  await assert.rejects(() => paymentLink(db, cfg, id, 'https://different.example.org/pay'));
  await db.atomic((tx) => paymentLink(tx, cfg, id, 'https://pay.example.org/123'));
  await call('cancel-order', { id }, 409);
  assert.equal((await call('session')).user.status, 'trial');
  await db.atomic((tx) => settle(tx, id, 'merchant-001'));
  await assert.rejects(() => settle(db, id, 'merchant-001'));
  assert.equal((await call('session')).user.end, addMonth(trial));
});
test('Pakistan calendar, month-end clamping and reminder deduplication', async (t) => {
  const { call, db } = await fixture(t);
  assert.equal(today(stamp('2026-03-31', '23:59') + 60000), '2026-04-01');
  assert.equal(today(addMonth(stamp('2028-01-31', '14:00'))), '2028-02-29');
  assert.equal(today(addMonth(stamp('2026-01-31', '14:00'))), '2026-02-28');
  await call('signup', student);
  await call('profile', { name: 'Student', weeklyGoal: 8, reminders: true });
  const date = offset(today(), 1);
  await call('items/tasks', {
    date,
    time: '16:00',
    type: 'Exam',
    priority: 'High',
    title: 'Exam',
    reminder: 30,
  });
  const now = stamp(date, '15:40');
  await schedule(db, now);
  await schedule(db, now);
  assert.equal((await db.one('SELECT count(*) n FROM outbox')).n, 1);
  const sent = [];
  await deliver(db, { mailKey: 'mock', from: 'demo@example.com' }, async (_, request) => {
    sent.push(JSON.parse(request.body));
    return { ok: true };
  });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, [student.email]);
  assert.equal((await db.one('SELECT message FROM outbox')).message, '');
});

test('Workbench views reflect task changes, quiz scores and Unicode data', async (t) => {
  const { db, call } = await fixture(t);
  await call('sample', {});
  const { user, data } = await call('session');
  const first = await db.one('SELECT * FROM v_student_progress WHERE student_id=?', user.id);
  assert.equal(first.task_count, 7);
  assert.equal(first.finished_tasks, 3);
  const example = data.tasks.find((row) => !row.done);
  const title = 'ریاضی · Maths 📘';
  await call('items/tasks/' + example.id, { ...example, title, done: true }, 200, 'PUT');
  const report = await db.one(
    'SELECT * FROM v_task_list WHERE student_id=? AND task_title=?',
    user.id,
    title,
  );
  assert.equal(report.task_status, 'Complete');
  assert.equal(report.task_title, title);
  assert.equal(
    (await db.one('SELECT finished_tasks FROM v_student_progress WHERE student_id=?', user.id))
      .finished_tasks,
    4,
  );
  const quiz = data.quizzes[0];
  await call('items/attempts', {
    quiz: quiz.id,
    quizVersion: quiz.updated,
    answers: quiz.questions.map((q) => q.correct),
  });
  assert.equal(
    (await db.one('SELECT percentage FROM v_quiz_results WHERE student_id=?', user.id)).percentage,
    100,
  );
});
test('Only one concurrent edit, reservation or checkout can commit', async (t) => {
  const { db, call, client } = await fixture(t);
  const slot = (await call('slots'))[0];
  const write = (c, path, data, method = 'POST') =>
    c.fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-EduSync': '1' },
      body: JSON.stringify(data),
    });
  async function verifyPair(a, b) {
    const replies = await Promise.all([a, b]);
    assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
    await Promise.all(replies.map((r) => r.json()));
  }
  await verifyPair(
    ...['one', 'two'].map((name) =>
      write(client(), 'bookings', { slot, email: name + '@example.org', name, consent: true }),
    ),
  );
  assert.equal((await db.one('SELECT COUNT(*) n FROM bookings')).n, 1);
  await call('signup', student);
  const n = await call('items/notes', { title: 'Original' });
  await verifyPair(
    ...['First', 'Second'].map((title) => write(call, 'items/notes/' + n.id, { ...n, title }, 'PUT')),
  );
  const pay = () => write(call, 'checkout', { price: 300, agreed: true, mode: 'sandbox' });
  await verifyPair(pay(), pay());
  assert.equal((await db.one('SELECT COUNT(*) n FROM orders')).n, 1);
});

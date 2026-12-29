import { tableFor, loadRecords, writeRecord } from './records.js';
import { isUtf8 } from 'node:buffer';
import { uid, fail, str, int, choice, active } from './utils.js';
import { colors, kinds, times, offset, today, stamp, orderByDate } from '../shared.js';
function date(s) {
  if (
    typeof s !== 'string' ||
    !/^20\d\d-\d\d-\d\d$/.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  )
    fail('Choose a valid date from 2000 to 2099.');
  return s;
}
function time(s) {
  if (typeof s !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) fail('Choose a valid time.');
  return s;
}
const limits = {
  subjects: 60,
  tasks: 1500,
  blocks: 1200,
  notes: 300,
  goals: 100,
  quizzes: 80,
  attempts: 1000,
};
async function find(db, owner, kind, id) {
  const [item] = await loadRecords(db, owner, kind, str(id, 'Item ID', 50));
  if (!item) fail('This item is unavailable. Refresh your planner.', 404);
  return item;
}
async function validate(db, user, kind, b, prior) {
  if (kind === 'attempts') {
    const q = await find(db, user.id, 'quizzes', b.quiz);
    if (b.quizVersion !== q.updated) fail('This quiz has changed. Reopen it and try again.', 409);
    if (!Array.isArray(b.answers) || b.answers.length !== q.questions.length)
      fail('Answer every question.');
    let score = 0;
    q.questions.forEach((a, i) => {
      if (int(b.answers[i], 0, a.options.length - 1) === a.correct) score++;
    });
    return {
      quiz: q.id,
      title: q.title,
      subject: q.subject,
      score,
      total: q.questions.length,
      answers: b.answers,
      date: today(),
    };
  }
  const title = str(b.title, 'Title', kind === 'subjects' ? 48 : 105);
  if (kind === 'subjects') {
    const match = await db.one('SELECT id FROM subjects WHERE owner=? AND title=?', user.id, title);
    if (match && match.id !== prior?.id) fail('You already have a subject with this name.', 409);
    return { title, color: choice(b.color, colors, 'color') };
  }
  const subject = b.subject ? (await find(db, user.id, 'subjects', b.subject)).id : '';
  const base = { title, subject };
  switch (kind) {
    case 'tasks':
    case 'blocks': {
      const common = {
        ...base,
        date: date(b.date),
        time: time(b.time),
        reminder: choice(b.reminder ?? 0, times, 'reminder'),
        description: str(b.description ?? '', 'Details', 1200, 0),
        done: b.done === true ? prior?.done || Date.now() : null,
      };
      if (kind === 'tasks')
        return {
          ...common,
          priority: choice(b.priority, ['High', 'Normal', 'Low'], 'priority'),
          type: choice(b.type, ['Homework', 'Assignment', 'Exam', 'Revision', 'Other'], 'task type'),
        };
      const duration = int(b.duration, 5, 480, 'Session length');
      if (stamp(common.date, common.time) + duration * 60000 > stamp(offset(common.date, 1), '00:00'))
        fail('The session must finish by midnight.');
      return { ...common, duration };
    }
    case 'notes':
      return { ...base, body: str(b.body || '', 'Note', 20000, 0), pinned: b.pinned === true };
    case 'goals': {
      const target = int(b.target, 1, 9999, 'Target');
      return {
        ...base,
        target,
        current: int(b.current, 0, target, 'Progress'),
        unit: str(b.unit, 'Unit', 25),
        date: date(b.date),
      };
    }
    case 'quizzes': {
      if (!Array.isArray(b.questions) || !b.questions.length || b.questions.length > 25)
        fail('Add 1 to 25 questions.');
      const questions = b.questions.map((q) => {
        if (!q || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 4)
          fail('Give each question 2 to 4 choices.');
        const options = q.options.map((o) => str(o, 'Answer choice', 160));
        if (new Set(options.map((o) => o.toLowerCase())).size !== options.length)
          fail('Each answer must be different.');
        return {
          prompt: str(q.prompt, 'Question', 300),
          options,
          correct: int(q.correct, 0, options.length - 1, 'Answer'),
        };
      });
      return { ...base, questions };
    }
  }
}
export async function workspace(db, owner, includeFiles = false) {
  const data = {};
  for (const kind of kinds) data[kind] = await loadRecords(db, owner, kind);
  const files = await db.all(
    'SELECT f.id,f.note,f.name,OCTET_LENGTH(f.content) AS size' +
      (includeFiles ? ',f.content' : '') +
      ' FROM files f JOIN notes n ON n.id=f.note WHERE n.owner=?',
    owner,
  );
  if (includeFiles) for (const file of files) file.content = file.content.toString('base64');
  for (const note of data.notes) note.files = files.filter((f) => f.note === note.id);
  const subjects = new Map(data.quizzes.map((q) => [q.id, q.subject]));
  for (const attempt of data.attempts) attempt.subject = subjects.get(attempt.quiz) || '';
  data.tasks.sort(orderByDate);
  data.blocks.sort(orderByDate);
  data.subjects.sort((a, b) => a.title.localeCompare(b.title));
  data.notes.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return data;
}
export async function change(db, user, method, kind, id, body) {
  if (!active(user)) fail('Study access has ended. You can still export your data from Settings.', 402);
  choice(kind, kinds, 'record type');
  const prior = id ? await find(db, user.id, kind, id) : null;
  if (prior && body.updated !== prior.updated)
    fail('This item changed on another screen. Refresh and try again.', 409);
  const table = tableFor(kind);
  if (method === 'DELETE' && prior) {
    if (kind === 'subjects') {
      for (const linked of ['tasks', 'blocks', 'notes', 'quizzes', 'goals']) {
        if (
          await db.one(
            'SELECT 1 FROM ' + tableFor(linked) + ' WHERE owner=? AND subject=? LIMIT 1',
            user.id,
            id,
          )
        )
          fail('Move or delete this subject’s tasks, sessions, notes, quizzes and goals first.', 409);
      }
    }
    await db.run('DELETE FROM ' + table + ' WHERE owner=? AND id=?', user.id, id);
    return { id };
  }
  if ((id ? method !== 'PUT' : method !== 'POST') || (kind === 'attempts' && id))
    fail('Unsupported change.', 405);
  const value = await validate(db, user, kind, body, prior);
  if (!prior) {
    const count = await db.one('SELECT COUNT(*) AS n FROM ' + table + ' WHERE owner=?', user.id);
    if (count.n >= limits[kind]) fail('Collection full. Export and remove older records first.');
  }
  const item = { ...value, id: id || uid(), updated: Math.max(Date.now(), (prior?.updated || 0) + 1) };
  await writeRecord(db, user.id, kind, item, !!prior);
  return item;
}
export async function getFile(db, u, id) {
  const file = await db.one(
    'SELECT f.* FROM files f JOIN notes i ON f.note=i.id WHERE f.id=? AND i.owner=?',
    id,
    u.id,
  );
  if (!file) fail('File unavailable.', 404);
  return file;
}
export async function attach(db, u, method, id, b) {
  if (!active(u)) fail('Study access has ended.', 402);
  if (u.sample_until) fail('Use your own account to add attachments.');
  if (method === 'DELETE') {
    await getFile(db, u, id);
    await db.run('DELETE FROM files WHERE id=?', id);
    return {};
  }
  await find(db, u.id, 'notes', id);
  const name = str(b.name, 'Filename', 100).replace(/[\\/<>:"|?*\x00-\x1f]/g, '_');
  const data = Buffer.from(str(b.content, 'Attachment', 2800000), 'base64');
  if (!data.length || data.length > 2097152) fail('Choose a non-empty file up to 2 MB.');
  const mime = name.toLowerCase().split('.').pop();
  const ok = { png: '89504e470d0a1a0a', jpg: 'ffd8ff', jpeg: 'ffd8ff', pdf: '255044462d' };
  if (mime === 'txt') {
    if (!isUtf8(data) || data.includes(0)) fail('Use a plain text file.');
  } else if (!Object.hasOwn(ok, mime) || !data.subarray(0, 8).toString('hex').startsWith(ok[mime]))
    fail('Attach a PDF, PNG, JPG or TXT file.');
  if ((await db.one('SELECT COUNT(*) n FROM files WHERE note=?', id)).n >= 4)
    fail('Each note can have up to 4 files.');
  if (
    (
      await db.one(
        'SELECT coalesce(sum(length(content)),0) n FROM files f JOIN notes i ON i.id=f.note WHERE i.owner=?',
        u.id,
      )
    ).n +
      data.length >
    20 * 1024 * 1024
  )
    fail('You have reached your 20 MB storage limit.');
  const key = uid();
  await db.run('INSERT INTO files VALUES (?,?,?,?,?)', key, id, name, mime, data);
  return { id: key };
}
// Called inside the same transaction as the first session. A failed series leaves no partial week.
export async function createSessions(db, u, b) {
  const count = int(b.weeks ?? 1, 1, 16, 'Weeks');
  const first = await change(db, u, 'POST', 'blocks', null, b);
  for (let n = 1; n < count; n++) {
    await change(db, u, 'POST', 'blocks', null, { ...b, date: offset(first.date, 7 * n), done: false });
  }
  return { ...first, createdCount: count };
}
export async function seed(db, u) {
  const create = async (kind, b) => (await change(db, u, 'POST', kind, null, b)).id;
  const math = await create('subjects', { title: 'Mathematics', color: 'blue' });
  const eng = await create('subjects', { title: 'English', color: 'violet' });
  const sci = await create('subjects', { title: 'Science', color: 'teal' });
  for (const [title, subject, days, time, type, done, priority] of [
    ['Finish algebra worksheet', math, 0, '17:00', 'Homework', false, 'High'],
    ['Draft an essay outline', eng, 0, '19:30', 'Assignment', false, 'Normal'],
    ['Revise the water cycle', sci, 1, '16:00', 'Revision', false, 'Normal'],
    ['Hand in lab report', sci, 3, '11:00', 'Assignment', false, 'High'],
    ['Read chapter four', eng, 0, '12:00', 'Homework', true, 'Normal'],
    ['Practise fractions', math, 0, '10:00', 'Revision', true, 'Normal'],
    ['Label a plant cell', sci, 0, '09:30', 'Homework', true, 'Low'],
  ])
    await create('tasks', {
      title,
      subject,
      date: offset(today(), days),
      time,
      type,
      done,
      priority,
      reminder: 30,
    });
  for (const [title, subject, days, time, duration] of [
    ['Algebra practice', math, 0, '15:30', 45],
    ['Essay planning', eng, 0, '18:00', 30],
    ['Science revision', sci, 1, '14:00', 60],
    ['Reading circle', eng, 2, '16:00', 45],
  ])
    await create('blocks', { title, subject, date: offset(today(), days), time, duration });
  await create('notes', {
    title: 'Solving equations',
    body: 'Keep both sides balanced.\n\nFor 3x + 4 = 19, subtract 4 on both sides. Then divide by 3.\n\nx = 5\nCheck by substituting the answer.',
    subject: math,
    pinned: true,
  });
  await create('notes', {
    title: 'The water cycle',
    body: 'Evaporation, condensation, precipitation and collection. Draw a diagram with arrows showing where water moves.',
    subject: sci,
  });
  await create('notes', {
    title: 'Essay outline',
    body: 'Opening question\nMain argument\nTwo examples from the chapter\nClosing thought',
    subject: eng,
  });
  await create('goals', {
    title: 'Read a short novel',
    subject: eng,
    unit: 'chapters',
    current: 4,
    target: 8,
    date: offset(today(), 10),
  });
  await create('goals', {
    title: 'Practise algebra',
    subject: math,
    unit: 'problems',
    current: 12,
    target: 20,
    date: offset(today(), 5),
  });
  await create('quizzes', {
    title: 'Quick algebra check',
    subject: math,
    questions: [
      { prompt: 'If 3x + 4 = 19, what is x?', options: ['3', '5', '6', '7'], correct: 1 },
      {
        prompt: 'Which expression equals 2(x + 3)?',
        options: ['2x + 3', 'x + 6', '2x + 6', '2x + 5'],
        correct: 2,
      },
    ],
  });
  await create('quizzes', {
    title: 'The water cycle',
    subject: sci,
    questions: [
      {
        prompt: 'What is the change from liquid water to water vapour called?',
        options: ['Evaporation', 'Condensation', 'Collection', 'Precipitation'],
        correct: 0,
      },
    ],
  });
}

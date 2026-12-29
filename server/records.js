// Mapping between the existing React data shape and explicit MySQL columns.
// Request parameters never supply SQL identifiers. A record type must be in this map.
const common = { title: 'title', subject: 'subject' };
const scheduled = { ...common, reminder: 'reminder', description: 'description', done: 'completed_at' };
const layout = {
  subjects: ['subjects', { title: 'title', color: 'color' }],
  tasks: [
    'tasks',
    { ...scheduled, date: 'due_date', time: 'due_time', priority: 'priority', type: 'task_type' },
  ],
  blocks: [
    'study_sessions',
    { ...scheduled, date: 'study_date', time: 'start_time', duration: 'duration' },
  ],
  notes: ['notes', { ...common, body: 'body', pinned: 'pinned' }],
  goals: [
    'goals',
    { ...common, date: 'target_date', current: 'progress', target: 'target', unit: 'unit' },
  ],
  quizzes: ['quizzes', common],
  attempts: [
    'quiz_attempts',
    {
      title: 'title',
      quiz: 'quiz',
      score: 'score',
      total: 'total',
      answers: 'answers',
      date: 'attempted_on',
    },
  ],
};
const list = (value) => (typeof value === 'string' ? JSON.parse(value) : value);
function value(key, v) {
  if (key === 'subject') return v || null;
  if (key === 'answers') return JSON.stringify(v);
  if (key === 'pinned') return Number(!!v);
  return v;
}
export function tableFor(kind) {
  if (!Object.hasOwn(layout, kind)) throw Error('Unknown study record type');
  return layout[kind][0];
}
export async function loadRecords(db, owner, kind, id = null) {
  const table = tableFor(kind);
  const fields = layout[kind][1];
  const raw = await db.all(
    'SELECT * FROM ' +
      table +
      ' WHERE owner=?' +
      (id ? ' AND id=?' : '') +
      ' ORDER BY updated DESC,id DESC',
    owner,
    ...(id ? [id] : []),
  );
  const items = raw.map((row) => {
    const item = { id: row.id, updated: row.updated };
    for (const [key, col] of Object.entries(fields)) item[key] = row[col];
    if ('subject' in item) item.subject ??= '';
    if ('time' in item) item.time = item.time.slice(0, 5);
    if (kind === 'notes') item.pinned = !!item.pinned;
    if (kind === 'attempts') item.answers = list(item.answers);
    return item;
  });
  if (kind === 'quizzes' && items.length) {
    const questions = await db.all(
      'SELECT q.* FROM quiz_questions q JOIN quizzes z ON z.id=q.quiz WHERE z.owner=?' +
        (id ? ' AND z.id=?' : '') +
        ' ORDER BY q.question_no',
      owner,
      ...(id ? [id] : []),
    );
    const groups = new Map(items.map((q) => [q.id, (q.questions = [])]));
    for (const q of questions)
      groups
        .get(q.quiz)
        .push({ prompt: q.prompt, options: list(q.answer_options), correct: q.correct_index });
  }
  return items;
}

export async function writeRecord(db, owner, kind, item, existing = false) {
  const table = tableFor(kind);
  const fields = layout[kind][1];
  const cols = Object.values(fields);
  const args = Object.keys(fields).map((key) => value(key, item[key]));
  if (existing) {
    const set = cols.map((c) => c + '=?').join(',');
    await db.run(
      'UPDATE ' + table + ' SET ' + set + ',updated=? WHERE id=? AND owner=?',
      ...args,
      item.updated,
      item.id,
      owner,
    );
  } else {
    const names = ['id', 'owner', 'updated', ...cols];
    await db.run(
      'INSERT INTO ' +
        table +
        ' (' +
        names.join(',') +
        ') VALUES (' +
        names.map(() => '?').join(',') +
        ')',
      item.id,
      owner,
      item.updated,
      ...args,
    );
  }
  if (kind === 'quizzes') {
    if (existing) await db.run('DELETE FROM quiz_questions WHERE quiz=?', item.id);
    for (const [index, q] of item.questions.entries()) {
      await db.run(
        'INSERT INTO quiz_questions(quiz,question_no,prompt,answer_options,correct_index) VALUES(?,?,?,?,?)',
        item.id,
        index + 1,
        q.prompt,
        JSON.stringify(q.options),
        q.correct,
      );
    }
  }
}

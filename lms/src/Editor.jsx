import { useState } from 'react';
import { Plus, Trash2, Check, Paperclip, Download, X } from 'lucide-react';
import { colors, today, offset, times } from '../shared';
import { useApp, Field, CheckBox, DialogActions, Modal, IconButton } from './ui';

const labels = {
  tasks: 'task',
  notes: 'note',
  subjects: 'subject',
  goals: 'goal',
  blocks: 'study session',
  quizzes: 'quiz',
};
const question = () => ({ prompt: '', options: ['', ''], correct: 0 });
function QuizBuilder({ questions, update }) {
  function edit(i, changes) {
    update(questions.map((q, k) => (i === k ? { ...q, ...changes } : q)));
  }
  return (
    <>
      {questions.map((q, i) => (
        <div className="question-box form-stack" key={i}>
          <div className="row between">
            <strong>Question {i + 1}</strong>
            {questions.length > 1 && (
              <IconButton
                title="Remove question"
                onClick={() => update(questions.filter((_, j) => i !== j))}
              >
                <Trash2 />
              </IconButton>
            )}
          </div>
          <Field label="Question">
            <textarea
              rows={2}
              required
              maxLength={300}
              value={q.prompt}
              onChange={(e) => edit(i, { prompt: e.target.value })}
            />
          </Field>
          <small>Enter the options and select the correct answer.</small>
          {q.options.map((opt, j) => (
            <div className="row option-editor" key={j}>
              <input
                type="radio"
                aria-label={'Correct answer ' + (j + 1)}
                name={'key-' + i}
                checked={q.correct === j}
                onChange={() => edit(i, { correct: j })}
              />
              <input
                required
                aria-label={'Option ' + (j + 1)}
                placeholder={'Option ' + (j + 1)}
                maxLength={160}
                value={opt}
                onChange={(e) =>
                  edit(i, { options: q.options.map((o, k) => (k === j ? e.target.value : o)) })
                }
              />
              {q.options.length > 2 && (
                <IconButton
                  title="Remove option"
                  onClick={() =>
                    edit(i, {
                      options: q.options.filter((_, k) => k !== j),
                      correct: j === q.correct ? 0 : j < q.correct ? q.correct - 1 : q.correct,
                    })
                  }
                >
                  <X />
                </IconButton>
              )}
            </div>
          ))}
          {q.options.length < 4 && (
            <button
              type="button"
              className="link row"
              onClick={() => edit(i, { options: [...q.options, ''] })}
            >
              <Plus size={16} />
              Add option
            </button>
          )}
        </div>
      ))}
      {questions.length < 25 && (
        <button type="button" className="btn line" onClick={() => update([...questions, question()])}>
          <Plus />
          Add question
        </button>
      )}
    </>
  );
}
function Uploads({ note }) {
  const { user, data, busy, send, toast } = useApp();
  const [loading, set] = useState(false);
  if (user.status === 'sample') return <small>File uploads are available in a personal account.</small>;
  if (!note.id) return <small>Save the note, then open it again to add files.</small>;
  const files = data.notes.find((it) => it.id === note.id)?.files || [];
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.size || file.size > 2097152) return toast('Select a file between 1 byte and 2 MB.', true);
    set(true);
    try {
      const content = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await send('files/' + note.id, { name: file.name, content }, 'POST', 'File added.');
    } catch {
      toast('Could not read the file.', true);
    } finally {
      set(false);
    }
  }
  return (
    <div className="attachments">
      <strong className="row">
        <Paperclip size={16} />
        Attachments · {files.length}/4
      </strong>
      {files.map((f) => (
        <div className="row" key={f.id}>
          <a className="link row grow" href={'/api/files/' + f.id} download>
            <Download size={16} />
            {f.name} ({Math.ceil(f.size / 1024)} KB)
          </a>
          <IconButton
            title="Remove file"
            disabled={busy}
            onClick={() => {
              if (confirm('Permanently remove ' + f.name + '?'))
                send('files/' + f.id, {}, 'DELETE', 'File removed.');
            }}
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      {files.length < 4 && (
        <input
          type="file"
          aria-label="Add attachment"
          accept=".pdf,.txt,.png,.jpg,.jpeg"
          onChange={upload}
          disabled={busy || loading}
        />
      )}
      <small>PDF, TXT, PNG or JPG up to 2 MB each. File changes save immediately.</small>
    </div>
  );
}
export function Editor({ kind, item = {}, close }) {
  const { data, save, remove, busy } = useApp();
  const exists = !!item.id;
  const [v, update] = useState(() => ({
    title: '',
    color: 'teal',
    subject: '',
    body: '',
    pinned: false,
    date: kind === 'goals' ? offset(today(), 7) : today(),
    time: kind === 'blocks' ? '16:00' : '18:00',
    reminder: 30,
    priority: 'Normal',
    type: 'Homework',
    duration: 45,
    weeks: 1,
    description: '',
    unit: 'chapters',
    target: 5,
    current: 0,
    questions: [question()],
    ...item,
    done: !!item.done,
  }));
  const change = (key, value) => update((s) => ({ ...s, [key]: value }));
  const field = (key, numeric = false) => ({
    value: v[key],
    onChange: (e) =>
      change(key, numeric && e.target.value !== '' ? Number(e.target.value) : e.target.value),
  });
  const task = kind === 'tasks',
    block = kind === 'blocks',
    dated = task || block,
    quiz = kind === 'quizzes',
    subject = kind === 'subjects';
  const label = labels[kind];
  const inputs = (key, values) => (
    <select {...field(key)}>
      {values.map((val) => (
        <option key={val}>{val}</option>
      ))}
    </select>
  );
  async function submit(e) {
    e.preventDefault();
    if (
      await save(
        kind,
        v,
        exists
          ? 'Changes saved.'
          : block && v.weeks > 1
            ? v.weeks + ' weekly sessions added.'
            : label[0].toUpperCase() + label.slice(1) + ' added.',
      )
    )
      close();
  }
  async function erase() {
    if (
      confirm(
        'Delete “' +
          item.title +
          '”' +
          (quiz ? ' and all its scores' : kind === 'notes' ? ' and its attachments' : '') +
          '? This cannot be undone.',
      )
    ) {
      if (await remove(kind, item)) close();
    }
  }
  return (
    <Modal title={(exists ? 'Edit ' : 'Add ') + label} close={close} wide={quiz || kind === 'notes'}>
      <form onSubmit={submit} className="form-stack">
        <Field label={subject ? 'Subject name' : 'Title'}>
          <input
            maxLength={subject ? 48 : 105}
            required
            {...field('title')}
            placeholder={
              {
                tasks: 'Finish the algebra worksheet',
                subjects: 'Mathematics',
                blocks: 'Chapter 3 revision',
                notes: 'Revision notes',
                quizzes: 'Practice quiz',
                goals: 'Read a novel',
              }[kind]
            }
          />
        </Field>
        {subject ? (
          <fieldset>
            <legend>Subject colour</legend>
            <div className="color-picker row">
              {colors.map((c) => (
                <button
                  type="button"
                  className={c}
                  aria-label={c}
                  aria-pressed={v.color === c}
                  key={c}
                  onClick={() => change('color', c)}
                >
                  {c === v.color && <Check />}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <Field label="Subject">
            <select {...field('subject')}>
              <option value="">General</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        {task && (
          <div className="two">
            <Field label="Task type">
              {inputs('type', ['Homework', 'Assignment', 'Exam', 'Revision', 'Other'])}
            </Field>
            <Field label="Priority">{inputs('priority', ['High', 'Normal', 'Low'])}</Field>
          </div>
        )}
        {dated && (
          <>
            <div className="two">
              <Field label={task ? 'Due date' : 'Session date'}>
                <input type="date" required min="2000-01-01" max="2099-12-31" {...field('date')} />
              </Field>
              <Field label={(task ? 'Due' : 'Start') + ' time · PKT'}>
                <input type="time" required {...field('time')} />
              </Field>
            </div>
            <div className={block ? 'two' : ''}>
              {block && (
                <Field label="Duration (minutes)">
                  <input type="number" min="5" max="480" required {...field('duration', true)} />
                </Field>
              )}
              <Field label="Reminder">
                <select {...field('reminder', true)}>
                  {times.map((m) => (
                    <option key={m} value={m}>
                      {m === 0 ? 'Off' : m === 1440 ? '1 day before' : m + ' min before'}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {block && !exists && (
              <Field
                label="Repeat for how many weeks?"
                hint="Enter 1 for a single session. Repeats are separate sessions you can edit individually."
              >
                <input type="number" min="1" max="16" required {...field('weeks', true)} />
              </Field>
            )}
            <Field label="Details (optional)">
              <textarea maxLength={1200} rows={3} {...field('description')} />
            </Field>
            <CheckBox checked={v.done} onChange={(e) => change('done', e.target.checked)}>
              Completed
            </CheckBox>
          </>
        )}
        {kind === 'notes' && (
          <>
            <Field label="Notes">
              <textarea
                rows={9}
                maxLength={20000}
                {...field('body')}
                placeholder="Write what you want to remember…"
              />
            </Field>
            <CheckBox checked={v.pinned} onChange={(e) => change('pinned', e.target.checked)}>
              Pin to the top
            </CheckBox>
            <Uploads note={v} />
          </>
        )}
        {kind === 'goals' && (
          <>
            <div className="two">
              <Field label="Target">
                <input type="number" min="1" max="9999" required {...field('target', true)} />
              </Field>
              <Field label="Completed">
                <input type="number" required min="0" max={v.target} {...field('current', true)} />
              </Field>
            </div>
            <Field label="Unit">
              <input required maxLength={25} {...field('unit')} />
            </Field>
            <Field label="Target date">
              <input type="date" required min="2000-01-01" max="2099-12-31" {...field('date')} />
            </Field>
          </>
        )}
        {quiz && (
          <QuizBuilder questions={v.questions} update={(questions) => change('questions', questions)} />
        )}
        <DialogActions close={close} label={exists ? 'Save changes' : 'Add ' + label}>
          {exists && (
            <IconButton
              disabled={busy}
              title={'Delete ' + label}
              className="danger-text delete"
              onClick={erase}
            >
              <Trash2 />
            </IconButton>
          )}
        </DialogActions>
      </form>
    </Modal>
  );
}

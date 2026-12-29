import { useState } from 'react';
import {
  Pencil,
  Paperclip,
  Pin,
  NotebookPen,
  Check,
  CircleHelp,
  ArrowRight,
  RotateCcw,
  Plus,
  Minus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  useApp,
  Subject,
  Empty,
  Filters,
  useFilters,
  IconButton,
  Bar,
  PanelTitle,
  Ring,
  Modal,
  Submit,
  ratio,
} from './ui';
import { Add } from './Planner';
import { today, format, monday, offset, labelDate } from '../shared';

export function Notes({ param }) {
  const { data, edit, save } = useApp();
  const filters = useFilters(param);
  const notes = data.notes.filter(filters.matches);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Notes</h1>
          <p>Collect ideas, class notes and revision files.</p>
        </div>
        <Add label="Add note" kind="notes" item={{ subject: filters.selected }} />
      </div>
      <Filters {...filters.props} placeholder="Search notes" />
      {notes.length ? (
        <div className="card-grid">
          {notes.map((n) => (
            <article key={n.id} className="panel note">
              <div className="row between">
                <Subject id={n.subject} />
                <IconButton
                  title={n.pinned ? 'Unpin' : 'Pin'}
                  className={n.pinned ? 'pinned' : ''}
                  onClick={() => save('notes', { ...n, pinned: !n.pinned })}
                >
                  {n.pinned ? <Pin fill="currentColor" /> : <Pin />}
                </IconButton>
              </div>
              <button className="note-body" onClick={() => edit('notes', n)}>
                <h2>{n.title}</h2>
                <p>{n.body || 'Open to write a note or attach a file.'}</p>
              </button>
              <div className="row between">
                <small className="row">
                  {labelDate(today(n.updated))}{' '}
                  {n.files.length > 0 && (
                    <>
                      <Paperclip size={14} />
                      {n.files.length}
                    </>
                  )}
                </small>
                <button className="link row" onClick={() => edit('notes', n)}>
                  Open <ArrowRight size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="panel">
          <Empty
            icon={NotebookPen}
            title={data.notes.length ? 'No matching notes' : 'Keep your notes here'}
            body="Create a note, save it, then reopen it to attach files."
          />
        </section>
      )}
    </>
  );
}
function Take({ quiz, close }) {
  const { save } = useApp();
  const [answers, setAnswers] = useState([]),
    [score, setScore] = useState(null);
  const ready = quiz.questions.every((_, i) => Number.isInteger(answers[i]));
  async function submit(e) {
    e.preventDefault();
    if (!ready || score) return;
    const attempt = await save('attempts', { quiz: quiz.id, answers, quizVersion: quiz.updated });
    if (attempt) {
      setScore(attempt);
      e.target.closest('dialog')?.scrollTo(0, 0);
    }
  }
  return (
    <Modal title={quiz.title} close={close} wide>
      {score && (
        <section className="callout row">
          <Ring n={score.score} d={score.total} />
          <div>
            <h3>
              {score.score} of {score.total} correct
            </h3>
            <p>Review each answer below.</p>
          </div>
        </section>
      )}
      <form onSubmit={submit} className="form-stack">
        {quiz.questions.map((q, i) => (
          <fieldset className="question-box" key={i}>
            <legend>
              {i + 1}. {q.prompt}
            </legend>
            {q.options.map((opt, j) => (
              <label
                key={j}
                className={
                  'quiz-option row ' +
                  (score ? (j === q.correct ? 'correct' : answers[i] === j ? 'incorrect' : '') : '')
                }
              >
                <input
                  type="radio"
                  name={'question' + i}
                  value={j}
                  disabled={!!score}
                  required
                  checked={answers[i] === j}
                  onChange={() => {
                    const next = answers.slice();
                    next[i] = j;
                    setAnswers(next);
                  }}
                />
                <span className="grow">{opt}</span>
                {score && j === q.correct && <Check size={17} />}
              </label>
            ))}
            {score && (
              <small>{answers[i] === q.correct ? 'Correct' : 'Answer: ' + q.options[q.correct]}</small>
            )}
          </fieldset>
        ))}
        {score ? (
          <div className="actions">
            <button
              className="btn line"
              type="button"
              onClick={() => {
                setScore(null);
                setAnswers([]);
              }}
            >
              <RotateCcw size={16} />
              Retry
            </button>
            <button type="button" className="btn primary" onClick={close}>
              Done
            </button>
          </div>
        ) : (
          <Submit disabled={!ready}>Check answers</Submit>
        )}
      </form>
    </Modal>
  );
}
export function Practice({ param }) {
  const { data, edit, remove } = useApp();
  const filters = useFilters(param);
  const [quiz, set] = useState(null);
  const quizzes = data.quizzes.filter(filters.matches);
  const attempts = data.attempts.filter((a) => quizzes.some((q) => q.id === a.quiz));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Practice</h1>
          <p>Build your own quizzes and review the answers.</p>
        </div>
        <Add kind="quizzes" label="Add quiz" item={{ subject: filters.selected }} />
      </div>
      <Filters {...filters.props} placeholder="Search quizzes" />
      {quizzes.length ? (
        <div className="card-grid">
          {quizzes.map((q) => {
            const records = attempts.filter((a) => a.quiz === q.id);
            const best = Math.max(...records.map((a) => ratio(a.score, a.total)));
            return (
              <article key={q.id} className="panel quiz-card">
                <div className="row between">
                  <Subject id={q.subject} />
                  <IconButton title={'Edit ' + q.title} onClick={() => edit('quizzes', q)}>
                    <Pencil />
                  </IconButton>
                </div>
                <h2>{q.title}</h2>
                <p>
                  {q.questions.length} question{q.questions.length !== 1 ? 's' : ''} ·{' '}
                  {records.length ? 'Best score ' + best + '%' : 'Ready to try'}
                </p>
                <button className="btn line" onClick={() => set(q)}>
                  Start quiz <ArrowRight size={16} />
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <Empty
            title="No quizzes here"
            body="Add a question with two to four answers. Choose the correct option and test yourself."
            icon={CircleHelp}
          />
        </section>
      )}
      {attempts.length > 0 && (
        <section className="panel">
          <PanelTitle>Attempt history</PanelTitle>
          {attempts.map((a) => (
            <div className="attempt row" key={a.id}>
              <div className="grow">
                <b>{a.title}</b>
                <small>{format(a.updated, { dateStyle: 'medium', timeStyle: 'short' })} PKT</small>
              </div>
              <strong>
                {a.score}/{a.total} · {ratio(a.score, a.total)}%
              </strong>
              <IconButton
                title="Delete attempt"
                onClick={() => {
                  if (confirm('Delete this score?')) remove('attempts', a);
                }}
              >
                <Trash2 />
              </IconButton>
            </div>
          ))}
        </section>
      )}
      {quiz && <Take quiz={quiz} close={() => set(null)} />}
    </>
  );
}
export function Goal({ item: g }) {
  const { edit, save, busy } = useApp();
  function adjust(n) {
    save('goals', { ...g, current: g.current + n });
  }
  return (
    <div className="goal-item">
      <div className="row between">
        <button className="goal-link" onClick={() => edit('goals', g)}>
          {g.title}
        </button>
        <IconButton title={'Edit ' + g.title} onClick={() => edit('goals', g)}>
          <Pencil />
        </IconButton>
      </div>
      <Bar n={g.current} d={g.target} />
      <div className="row between">
        <small>
          {g.current} / {g.target} {g.unit} · {g.current === g.target ? 'Complete' : labelDate(g.date)}
        </small>
        <div className="stepper row">
          <IconButton
            title={'Decrease ' + g.title}
            disabled={busy || g.current === 0}
            onClick={() => adjust(-1)}
          >
            <Minus />
          </IconButton>
          <IconButton
            title={'Increase ' + g.title}
            disabled={busy || g.current >= g.target}
            onClick={() => adjust(1)}
          >
            <Plus />
          </IconButton>
        </div>
      </div>
    </div>
  );
}
export function weekStats(data) {
  const start = monday(today()),
    days = Array.from({ length: 7 }, (_, i) => offset(start, i));
  const done = data.tasks.filter((t) => t.done && days.includes(today(t.done)));
  const minutes = data.blocks
    .filter((t) => t.done && days.includes(t.date))
    .reduce((n, t) => n + t.duration, 0);
  return { days, done, minutes };
}
export function Progress() {
  const { data, user } = useApp();
  const { days, done, minutes } = weekStats(data);
  const scores = data.attempts;
  const correct = scores.reduce((n, s) => n + s.score, 0),
    total = scores.reduce((n, s) => n + s.total, 0);
  const counts = days.map((d) => done.filter((t) => today(t.done) === d).length);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>My progress</h1>
          <p>Review this week and set your next goal.</p>
        </div>
        <Add kind="goals" label="Add goal" />
      </div>
      <div className="stats three">
        {[
          ['Weekly task goal', done.length + ' / ' + user.weeklyGoal],
          ['Study time this week', minutes + ' min'],
          ['Quiz accuracy · all time', total ? ratio(correct, total) + '%' : '—'],
        ].map(([title, n]) => (
          <div className="panel" key={title}>
            <p>{title}</p>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="dash-grid">
        <section className="panel">
          <PanelTitle>Tasks completed</PanelTitle>
          <small>
            {format(days[0])} – {format(days[6])} · By completion date
          </small>
          <div className="chart">
            {days.map((d, i) => (
              <div key={d} className={d === today() ? 'current' : ''}>
                <b>{counts[i]}</b>
                <i style={{ height: Math.max(3, (118 * counts[i]) / Math.max(1, ...counts)) }} />
                <small>{format(d, { weekday: 'short' })}</small>
              </div>
            ))}
          </div>
          <small>
            Study time counts the scheduled length of completed sessions. Quiz accuracy counts correct
            answers across all saved attempts.
          </small>
        </section>
        <section className="panel">
          <PanelTitle>Study goals</PanelTitle>
          {data.goals.length ? (
            data.goals.map((g) => <Goal item={g} key={g.id} />)
          ) : (
            <Empty
              icon={Target}
              title="Choose a target"
              body="Track chapters, questions or other units of progress."
            />
          )}
        </section>
      </div>
      <section className="panel">
        <PanelTitle href="#/tasks" label="Open tasks">
          By subject
        </PanelTitle>
        {[...data.subjects, { id: '', title: 'General' }].map((s) => {
          const tasks = data.tasks.filter((t) => t.subject === s.id);
          const n = tasks.filter((t) => t.done).length;
          return (
            <div className="subject-progress" key={s.id}>
              <div className="row between">
                <Subject id={s.id} />
                <small>
                  {n} of {tasks.length} completed
                </small>
              </div>
              <Bar n={n} d={tasks.length} />
            </div>
          );
        })}
      </section>
    </>
  );
}

import { useState } from 'react';
import {
  Bell,
  Plus,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ListChecks,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Clock3,
  Flag,
} from 'lucide-react';
import {
  useApp,
  Action,
  Subject,
  Empty,
  Tick,
  Filters,
  useFilters,
  IconButton,
  Bar,
  PanelTitle,
} from './ui';
import {
  clock,
  labelDate,
  format,
  stamp,
  today,
  offset,
  monday,
  orderByDate,
  eventTime,
} from '../shared';

export const overdue = (t) => !t.done && stamp(t.date, t.time) < Date.now();
export const reminders = (data) =>
  [...data.tasks, ...data.blocks]
    .filter(
      (t) => !t.done && t.reminder && eventTime(t) <= Date.now() && stamp(t.date, t.time) >= Date.now(),
    )
    .sort(orderByDate);
export function Add({ kind, item, label, className = 'btn primary' }) {
  const { edit } = useApp();
  return (
    <Action className={className} onClick={() => edit(kind, item)}>
      <Plus size={18} />
      {label || 'Add task'}
    </Action>
  );
}
export function Item({ item: t, compact = false }) {
  const { edit, save } = useApp();
  const kind = t.duration ? 'blocks' : 'tasks';
  return (
    <div className={'item row ' + (t.done ? 'complete ' : '') + (overdue(t) ? 'late' : '')}>
      <Tick
        title={(t.done ? 'Reopen ' : 'Complete ') + t.title}
        checked={!!t.done}
        onClick={() => save(kind, { ...t, done: !t.done })}
      />
      <button className="item-content" onClick={() => edit(kind, t)}>
        <div className="row between">
          <strong>{t.title}</strong>
          {!t.done && t.priority === 'High' && (
            <Flag aria-label="High priority" className="flag" size={15} />
          )}
        </div>
        <div className="item-meta row">
          <Subject id={t.subject} />
          {!compact && t.type && <span>{t.type}</span>}
          <span className="row due">
            {t.reminder > 0 && !t.done ? <Bell size={13} /> : <Clock3 size={13} />}
            {overdue(t) && !t.duration ? 'Overdue · ' : ''}
            {labelDate(t.date)}, {clock(t.time)}
            {t.duration ? ' · ' + t.duration + ' min' : ''}
          </span>
        </div>
      </button>
      <IconButton title={'Edit ' + t.title} className="hover-show" onClick={() => edit(kind, t)}>
        <Pencil />
      </IconButton>
    </div>
  );
}
export function Tasks({ param }) {
  const { data } = useApp();
  const filters = useFilters(data.subjects.some((s) => s.id === param) ? param : '');
  const [tab, select] = useState(
      param === 'completed' ? 'Completed' : param === 'overdue' ? 'Overdue' : 'Open',
    ),
    [sort, order] = useState('due');
  const rank = { High: 0, Normal: 1, Low: 2 };
  const groups = {
    Open: (t) => !t.done,
    Today: (t) => t.date === today() && !t.done,
    Overdue: overdue,
    Completed: (t) => !!t.done,
    All: () => true,
  };
  const filtered = data.tasks.filter(filters.matches);
  const visible = filtered.filter(groups[tab]);
  if (sort === 'priority') visible.sort((a, b) => rank[a.priority] - rank[b.priority]);
  if (sort === 'recent') visible.sort((a, b) => b.updated - a.updated);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>My tasks</h1>
          <p>Keep track of homework, assignments, revision and exams.</p>
        </div>
        <Add kind="tasks" item={{ subject: filters.selected }} />
      </div>
      <section className="panel">
        <Filters {...filters.props} placeholder="Search tasks">
          <select aria-label="Sort tasks" value={sort} onChange={(e) => order(e.target.value)}>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="recent">Last edited</option>
          </select>
        </Filters>
        <div className="tabs">
          {Object.entries(groups).map(([label, filter]) => (
            <button key={label} onClick={() => select(label)} aria-pressed={label === tab}>
              {label} <small>{filtered.filter(filter).length}</small>
            </button>
          ))}
        </div>
        {visible.length ? (
          visible.map((t) => <Item item={t} key={t.id} />)
        ) : (
          <Empty
            icon={ListChecks}
            title={data.tasks.length ? 'No tasks in this view' : 'Start with one deadline'}
            body={
              data.tasks.length
                ? 'Choose another filter or add a task.'
                : 'Add a title and due date. Tick the task when you finish.'
            }
          />
        )}
      </section>
    </>
  );
}
export function Subjects() {
  const { data, edit } = useApp();
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Subjects</h1>
          <p>Keep each subject’s work together.</p>
        </div>
        <Add kind="subjects" label="Add subject" />
      </div>
      {data.subjects.length ? (
        <div className="card-grid">
          {data.subjects.map((s) => {
            const related = (kind) => data[kind].filter((t) => t.subject === s.id);
            const tasks = related('tasks'),
              done = tasks.filter((t) => t.done).length;
            return (
              <section className={'panel subject-card ' + s.color} key={s.id}>
                <div className="row between">
                  <i className={'symbol ' + s.color}>
                    <BookOpen />
                  </i>
                  <IconButton title={'Edit ' + s.title} onClick={() => edit('subjects', s)}>
                    <Pencil />
                  </IconButton>
                </div>
                <h2>{s.title}</h2>
                <p>
                  {done} of {tasks.length} tasks complete
                </p>
                <Bar n={done} d={tasks.length} />
                <div className="subject-links">
                  {[
                    ['tasks', 'Tasks'],
                    ['notes', 'Notes'],
                    ['practice', 'Quizzes'],
                  ].map(([kind, label]) => (
                    <a key={kind} href={'#/' + kind + '/' + s.id}>
                      {label} <b>{related(kind === 'practice' ? 'quizzes' : kind).length}</b>
                      <ArrowRight size={15} />
                    </a>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <Empty
            title="Add your first subject"
            body="Choose a name and a colour, then use them on tasks, notes and quizzes."
          >
            <Add kind="subjects" label="Add subject" />
          </Empty>
        </section>
      )}
    </>
  );
}
export function Timetable() {
  const { data, edit } = useApp();
  const [day, pick] = useState(today);
  const start = monday(day),
    days = Array.from({ length: 7 }, (_, i) => offset(start, i));
  const on = (d) => [...data.blocks, ...data.tasks].filter((t) => t.date === d).sort(orderByDate);
  const visible = on(day);
  const weekBlocks = data.blocks.filter((s) => days.includes(s.date));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Timetable</h1>
          <p>Study sessions and deadlines in Pakistan time.</p>
        </div>
        <Add kind="blocks" item={{ date: day }} label="Add session" />
      </div>
      <div className="panel calendar">
        <div className="row between wrap">
          <h2>
            {format(start)} – {format(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}
          </h2>
          <div className="row">
            <IconButton title="Previous week" onClick={() => pick(offset(day, -7))}>
              <ChevronLeft />
            </IconButton>
            <button className="btn line small" onClick={() => pick(today())}>
              Today
            </button>
            <IconButton title="Next week" onClick={() => pick(offset(day, 7))}>
              <ChevronRight />
            </IconButton>
          </div>
        </div>
        <div className="dates">
          {days.map((d) => (
            <button
              key={d}
              aria-pressed={d === day}
              aria-current={d === today() ? 'date' : undefined}
              onClick={() => pick(d)}
            >
              <small>{format(d, { weekday: 'short' })}</small>
              <strong>{Number(d.slice(-2))}</strong>
              <div className="dots">
                {on(d)
                  .slice(0, 3)
                  .map((t) => (
                    <i key={t.id} />
                  ))}
              </div>
            </button>
          ))}
        </div>
        <small>
          This week · {weekBlocks.length} study sessions ·{' '}
          {weekBlocks.reduce((a, b) => a + b.duration, 0)} min planned
        </small>
      </div>
      <section className="panel">
        <PanelTitle
          action={
            <button className="link row" onClick={() => edit('tasks', { date: day })}>
              <Plus size={17} />
              Add task
            </button>
          }
        >
          {format(day, { weekday: 'long', day: 'numeric', month: 'short' })}
        </PanelTitle>
        {visible.length ? (
          visible.map((t) => <Item key={t.id} item={t} />)
        ) : (
          <Empty
            title="This day is open"
            icon={CalendarDays}
            body="Reserve some time to read, revise or work on an assignment."
          >
            <Add kind="blocks" item={{ date: day }} label="Add session" className="btn line" />
          </Empty>
        )}
      </section>
    </>
  );
}

import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ListChecks,
  NotebookPen,
  BrainCircuit,
  ChartNoAxesCombined,
  Settings2,
  LogOut,
  Menu,
  X,
  Bell,
  ArrowRight,
  Plus,
  Clock3,
  ChevronRight,
  GraduationCap,
  Check,
  ClipboardList,
} from 'lucide-react';
import { today, format } from '../shared';
import { AppContext, useApp, Brand, IconButton, PanelTitle, Empty, Ring, Modal } from './ui';
import { Add, Item, Tasks, Subjects, Timetable, overdue, reminders } from './Planner';
import { Notes, Practice, Progress, Goal, weekStats } from './Study';
import { Settings } from './Settings';
import { Editor } from './Editor';

const pages = {
  dashboard: ['Dashboard', LayoutDashboard, Dashboard],
  tasks: ['My tasks', ListChecks, Tasks],
  planner: ['Timetable', CalendarDays, Timetable],
  subjects: ['Subjects', BookOpen, Subjects],
  notes: ['Notes', NotebookPen, Notes],
  practice: ['Practice', BrainCircuit, Practice],
  progress: ['Progress', ChartNoAxesCombined, Progress],
  settings: ['Settings', Settings2, Settings],
};
function Dashboard() {
  const { data, user, edit } = useApp();
  const pending = data.tasks.filter((t) => !t.done),
    late = pending.filter(overdue);
  const sessions = data.blocks.filter((t) => t.date === today());
  const { done, minutes } = weekStats(data);
  const next = pending.slice(0, 4);
  const remaining = sessions.filter((t) => !t.done).length;
  const empty = !data.subjects.length && !data.tasks.length && !data.notes.length && !data.blocks.length;
  const setup = [
    ['subjects', 'Add a subject'],
    ['tasks', 'Set a deadline'],
    ['blocks', 'Plan a session'],
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            {empty ? 'Welcome, ' : 'Hi, '}
            {user.name.split(' ')[0]}!
          </h1>
          <p>
            {empty
              ? 'Make this planner yours. Start with a subject or a deadline.'
              : pending.length +
                ' open task' +
                (pending.length === 1 ? '' : 's') +
                ' · ' +
                remaining +
                ' study session' +
                (remaining === 1 ? '' : 's') +
                ' left today.'}
          </p>
        </div>
        <Add kind="tasks" />
      </div>
      {!empty && user.status === 'trial' && setup.some(([key]) => !data[key].length) && (
        <section className="panel guided-start">
          <h2>Set up your week</h2>
          <div className="row wrap">
            {setup.map(([key, label]) =>
              data[key].length ? (
                <span className="row" key={key}>
                  <Check size={16} />
                  {label}
                </span>
              ) : (
                <button className="link row" key={key} onClick={() => edit(key)}>
                  <Plus size={16} />
                  {label}
                </button>
              ),
            )}
          </div>
        </section>
      )}
      {empty && (
        <div className="panel onboard">
          <div>
            <i className="symbol teal">
              <GraduationCap />
            </i>
            <h2>What are you studying?</h2>
            <p>
              Group assignments, notes and quizzes by subject. You can always change the name or colour
              later.
            </p>
          </div>
          <Add kind="subjects" label="Add subject" className="btn line" />
        </div>
      )}
      <div className="summary-grid">
        <a className="summary-goal panel row" href="#/progress">
          <Ring size={79} n={done.length} d={user.weeklyGoal} />
          <div>
            <span>Weekly goal</span>
            <strong>
              {done.length} / {user.weeklyGoal} tasks
            </strong>
            <small>Completed this week</small>
          </div>
          <ChevronRight size={18} />
        </a>
        <a className="mini-stat panel" href="#/tasks/overdue">
          <div className="row between">
            <i className="symbol amber">
              <ClipboardList />
            </i>
            <ChevronRight size={17} />
          </div>
          <strong>{late.length} overdue</strong>
          <small>Across all subjects</small>
        </a>
        <a className="mini-stat panel" href="#/planner">
          <div className="row between">
            <i className="symbol violet">
              <Clock3 />
            </i>
            <ChevronRight size={17} />
          </div>
          <strong>{minutes} min</strong>
          <small>Studied this week</small>
        </a>
      </div>
      <div className="dash-grid">
        <div className="stack">
          <section className="panel">
            <PanelTitle href="#/tasks">Up next</PanelTitle>
            {next.length ? (
              next.map((t) => <Item key={t.id} item={t} compact />)
            ) : (
              <Empty
                icon={ListChecks}
                title="No open tasks"
                body="Add a deadline to plan what’s next."
              />
            )}
            <Add kind="tasks" label="Add task" className="link row panel-add" />
          </section>
          <section className="panel">
            <PanelTitle href="#/notes">Recent notes</PanelTitle>
            {data.notes.length ? (
              [...data.notes]
                .sort((a, b) => b.updated - a.updated)
                .slice(0, 3)
                .map((n) => <NoteLine key={n.id} note={n} />)
            ) : (
              <Add kind="notes" label="Add note" className="link row panel-add" />
            )}
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <PanelTitle href="#/planner" label="Full week">
              Today’s sessions
            </PanelTitle>
            {sessions.length ? (
              sessions.map((t) => <Item key={t.id} item={t} compact />)
            ) : (
              <p className="pad-y">Your timetable is open today.</p>
            )}
            <Add kind="blocks" label="Add session" className="link row panel-add" />
          </section>
          <section className="panel">
            <PanelTitle href="#/progress">Study goals</PanelTitle>
            {data.goals.slice(0, 2).map((g) => (
              <Goal key={g.id} item={g} />
            ))}
            <Add kind="goals" label="Add goal" className="link row panel-add" />
          </section>
        </div>
      </div>
    </>
  );
}
function NoteLine({ note }) {
  const { edit } = useApp();
  return (
    <button className="row note-line-link" onClick={() => edit('notes', note)}>
      <NotebookPen size={18} />
      <span className="grow">{note.title}</span>
      <ChevronRight size={16} />
    </button>
  );
}
export function Workspace({ page, param }) {
  const ctx = useApp(),
    { user, data, logout, clear } = ctx;
  const [menu, setMenu] = useState(false),
    [alerts, setAlerts] = useState(false),
    [modal, setModal] = useState(null);
  const [now, setTime] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setTime(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    setMenu(false);
    setModal(null);
    setAlerts(false);
  }, [page, param]);
  const isSample = user.status === 'sample',
    entries = Object.entries(pages);
  const active = data && Object.hasOwn(pages, page) ? page : data ? 'dashboard' : 'settings';
  const Content = pages[active][2];
  const notices = data ? reminders(data) : [];
  function edit(kind, item = {}) {
    clear();
    setAlerts(false);
    setModal({ kind, item });
  }
  const close = () => {
    clear();
    setModal(null);
  };
  const days = Math.ceil((user.end - now) / 86400000);
  return (
    <AppContext.Provider value={{ ...ctx, edit }}>
      <div className="workspace">
        {menu && (
          <button className="drawer-bg" aria-label="Close navigation" onClick={() => setMenu(false)} />
        )}
        <aside className={menu ? 'shown' : ''}>
          <div className="row between">
            <Brand home="dashboard" />
            <IconButton className="mobile" title="Close menu" onClick={() => setMenu(false)}>
              <X />
            </IconButton>
          </div>
          <nav aria-label="Workspace">
            <div className="sidebar-caption">My workspace</div>
            {entries
              .filter(([id]) => data || id === 'settings')
              .map(([id, [label, ItemIcon]]) => (
                <a
                  key={id}
                  href={'#/' + id}
                  aria-current={id === active ? 'page' : undefined}
                  onClick={() => setMenu(false)}
                >
                  <ItemIcon />
                  {label}
                  {id === 'tasks' && <b>{data.tasks.filter((t) => !t.done).length}</b>}
                </a>
              ))}
          </nav>
          <div className="side-bottom">
            <div className="account-box">
              <strong>
                {isSample
                  ? 'Sample planner'
                  : !data
                    ? 'Plan required'
                    : user.status === 'paid'
                      ? 'Monthly plan'
                      : 'Free trial'}
              </strong>
              <small>
                {isSample
                  ? 'Use sample details only.'
                  : !data
                    ? 'Export or renew in Settings.'
                    : days + ' day' + (days !== 1 ? 's' : '') + ' left'}
              </small>
              <a className="link row" href={isSample ? '#/signup' : '#/settings'}>
                {isSample ? 'Start free trial' : 'Manage plan'} <ArrowRight size={15} />
              </a>
            </div>
            <button className="signout row" onClick={logout}>
              <LogOut size={18} />
              {isSample ? 'Exit sample' : 'Sign out'}
            </button>
          </div>
        </aside>
        <div className="workbody">
          <header className="workbar row between">
            <div className="row">
              <IconButton className="mobile" title="Open menu" onClick={() => setMenu(true)}>
                <Menu />
              </IconButton>
              <span className="row workdate">
                <CalendarDays size={17} />
                {format(today(now), { weekday: 'long', day: 'numeric', month: 'long' })}
              </span>
              <div className="mobile">
                <Brand home="dashboard" />
              </div>
            </div>
            <div className="row">
              {isSample && (
                <a className="tag teal" href="#/signup">
                  Sample · Start trial
                </a>
              )}
              {data && (
                <IconButton className="alert-button" title="Reminders" onClick={() => setAlerts(true)}>
                  <Bell />
                  {!!notices.length && <i>{notices.length}</i>}
                </IconButton>
              )}
              <a href="#/settings" aria-label="Profile settings" className="row user-link">
                <span>{user.name[0].toUpperCase()}</span>
                <b>{user.name}</b>
              </a>
            </div>
          </header>
          <main id="main" tabIndex="-1" className="work-main">
            <Content param={param} key={active + param} />
          </main>
        </div>
        {data && (
          <nav className="bottom-nav mobile" aria-label="Quick links">
            {[...entries.slice(0, 3), entries[4]].map(([id, [label, LinkIcon]]) => (
              <a key={id} aria-current={active === id ? 'page' : undefined} href={'#/' + id}>
                <LinkIcon />
                {label === 'Dashboard' ? 'Home' : label}
              </a>
            ))}
            <button onClick={() => setMenu(true)}>
              <Menu />
              More
            </button>
          </nav>
        )}
        {data && alerts && (
          <Modal title="Reminders" close={() => setAlerts(false)}>
            {notices.length ? (
              notices.map((t) => <Item key={t.id} item={t} compact />)
            ) : (
              <Empty
                title="No reminders due"
                icon={Bell}
                body="Choose a reminder when adding a task or study session. It will appear here before the scheduled time."
              />
            )}
          </Modal>
        )}
        {data && modal && <Editor {...modal} close={close} />}
      </div>
    </AppContext.Provider>
  );
}

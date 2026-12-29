import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  NotebookPen,
  Bell,
  Menu,
  X,
  Play,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import { useApp, Action, Brand, Modal, IconButton, Ring, Tick } from './ui';
import { today, offset, format, monday } from '../shared';

const features = [
  [
    ClipboardCheck,
    'blue',
    'Know what’s due',
    'Keep homework, assignments and exams in one list. Sort your next steps by subject, date or priority.',
  ],
  [
    Clock3,
    'teal',
    'Make time to study',
    'Block out a revision session on your timetable. Set a reminder so you can start on time.',
  ],
  [
    NotebookPen,
    'violet',
    'Remember what you learn',
    'Keep notes and files with each subject, build a practice quiz and watch your goals move forward.',
  ],
];
const steps = [
  [
    'Choose how to start',
    'Take a seven-day trial or book a 15-minute guided demo. You can start without a payment card.',
  ],
  [
    'Plan your first week',
    'Add a subject, give your homework a due date and set aside time for revision.',
  ],
  ['Decide if it fits', 'Subscribe for a month when you’re ready. Each renewal is your choice.'],
];
const faq = [
  [
    'Do I need a school account?',
    'No. EduSync is a personal workspace for students in any class, from school through university. You can choose your subjects and organise them yourself.',
  ],
  [
    'Is there a permanent free plan?',
    'The trial lasts seven days. After that, study tools require a monthly subscription. You can still sign in to download your work or delete your account.',
  ],
  [
    'How do younger students get started?',
    'If you’re under 18, ask a parent or guardian to help with registration, demo bookings and payments. A separate guardian email is required to approve your account.',
  ],
  [
    'Can I see the planner before I sign up?',
    'Yes. Open the sample planner to try practice questions, notes and tasks. Changes disappear when you sign out or the two-hour sample ends. Please use sample information only.',
  ],
  [
    'Will I be charged automatically?',
    'No. The trial needs no card. A subscription adds one month to your access. Let it end to stop, or renew manually during the final seven days or after expiry.',
  ],
];
const demoTasks = [
  ['Finish maths worksheet', 'Maths', 'blue', '4:00 PM'],
  ['Write English essay', 'English', 'violet', '6:30 PM'],
  ['Review plant cells', 'Science', 'teal', '8:00 PM'],
];
function Preview() {
  const [day, setDay] = useState(today);
  const [done, mark] = useState({ [today() + '2']: true });
  const dates = Array.from({ length: 7 }, (_, i) => offset(monday(day), i));
  const tasks =
    day === today()
      ? demoTasks
      : [
          ['Practise fractions', 'Maths', 'blue', '3:30 PM'],
          ['Read chapter four', 'English', 'violet', '5:00 PM'],
          ['Label a diagram', 'Science', 'teal', '7:00 PM'],
        ];
  const n = tasks.filter((_, i) => done[day + i]).length;
  const { sample, busy } = useApp();
  return (
    <div className="preview-stage">
      <div className="speckle" aria-hidden="true" />
      <svg className="fly" viewBox="0 0 198 116" fill="none" aria-hidden="true">
        <path
          d="M1 105C31 82 85 103 83 74C81 54 55 71 83 77C111 83 128 55 137 37"
          stroke="#239f9b"
          strokeWidth="2.2"
          strokeDasharray="5 7"
          strokeLinecap="round"
        />
        <path
          d="M118 20L191 5L160 70L149 38Z"
          fill="#8cd7e9"
          stroke="#155670"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path
          d="M149 38L191 5L141 31L135 49Z"
          fill="#fff"
          stroke="#155670"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
      <div className="preview">
        <header className="row between">
          <div>
            <div className="sample-label">
              <span />
              Sample planner
            </div>
            <h2>{day === today() ? 'Today’s plan' : format(day, { weekday: 'long' }) + '’s plan'}</h2>
          </div>
          <div className="row preview-count">
            <small>
              <b>{n} of 3</b>
              <br />
              complete
            </small>
            <Ring n={n} d={3} size={57} />
          </div>
        </header>
        <div className="preview-date row between">
          <strong>{format(day, { month: 'long', year: 'numeric' })}</strong>
          <div className="row">
            <IconButton title="Previous sample week" onClick={() => setDay(offset(day, -7))}>
              <ChevronLeft />
            </IconButton>
            <IconButton title="Next sample week" onClick={() => setDay(offset(day, 7))}>
              <ChevronRight />
            </IconButton>
          </div>
        </div>
        <div className="dates">
          {dates.map((d) => (
            <button key={d} aria-pressed={d === day} onClick={() => setDay(d)}>
              <small>{format(d, { weekday: 'short' })}</small>
              <strong>{Number(d.slice(-2))}</strong>
            </button>
          ))}
        </div>
        {tasks.map(([title, subject, color, time], i) => (
          <div className={'preview-task row ' + (done[day + i] ? 'complete' : '')} key={i}>
            <Tick
              checked={!!done[day + i]}
              onClick={() => mark({ ...done, [day + i]: !done[day + i] })}
              title={title}
            />
            <div className="grow">
              <b>{title}</b>
              <div className="row">
                <span className={'tag ' + color}>{subject}</span>
                <small>{time}</small>
              </div>
            </div>
            <i className={'task-accent ' + color} />
          </div>
        ))}
        <button className="link row sample-link" disabled={busy} onClick={sample}>
          <Play size={15} fill="currentColor" /> Explore sample planner <ArrowRight size={16} />
        </button>
      </div>
      <div className="floating row" aria-hidden="true">
        <i className="symbol amber">
          <Bell size={22} />
        </i>
        <div>
          <b>Study reminder</b>
          <small>Maths in 15 min</small>
        </div>
      </div>
    </div>
  );
}
export function Choices() {
  return (
    <div className="choices row">
      <Action href="#/signup">
        Start 7-day free trial <ArrowRight size={19} />
      </Action>
      <Action href="#/book" className="btn line">
        <CalendarDays size={19} />
        Book a demo
      </Action>
    </div>
  );
}
export function PolicyLinks() {
  const { setInfo } = useApp();
  return (
    <div className="row policy">
      {['Privacy', 'Terms', 'Help'].map((t) => (
        <button key={t} onClick={() => setInfo(t)} type="button">
          {t}
        </button>
      ))}
    </div>
  );
}
export function Info({ topic }) {
  const { setInfo, state, user } = useApp();
  return (
    <Modal title={topic} close={() => setInfo('')}>
      <div className="info">
        {topic === 'Privacy' ? (
          <>
            <h3>What your planner stores</h3>
            <p>
              Your name, email, password hash, guardian address when required, study records, files,
              support messages and billing activity are stored on this server. A session cookie keeps you
              signed in. EduSync uses no advertising trackers.
            </p>
            <p>
              People responsible for the server can access its database. Keep passwords, personal IDs and
              sensitive material out of notes and tickets. Other student accounts cannot browse your
              workspace.
            </p>
            <h3>Email and retention</h3>
            <p>
              {state.mail
                ? 'A mail provider delivers account and reminder messages.'
                : 'This installation stores emails in a local developer mailbox.'}{' '}
              Demo records are removed 30 days after the appointment. Sample data lasts up to two hours.
              Unconfirmed accounts last up to three days. Background cleanup runs while the server is on.
            </p>
            <p>
              Export or delete a personal account in Settings. Data stays available for export after plan
              expiry. Separate backups, external payment records and delivered emails can remain outside
              the app.
            </p>
          </>
        ) : topic === 'Terms' ? (
          <>
            <h3>Personal study access</h3>
            <p>
              Use EduSync for your own learning. Upload only files you have permission to use. A parent
              or guardian must help students under 18 approve and pay for an account.
            </p>
            <p>
              Choose a seven-day trial or book a demo. A demo reservation does not start a trial. Plan
              access costs PKR {state.price} per student for one calendar month. Each renewal is manual.
              You can stop at the end of the current period by taking no action. The exact end date
              appears in Settings.
            </p>
            <p>
              {state.mode === 'sandbox'
                ? 'This installation simulates payments. No money is collected.'
                : 'Ask support for the applicable refund terms before paying. Payment requests need a separate hosted payment and manual confirmation.'}{' '}
              Study tools lock after expiry. Export and account controls stay available.
            </p>
          </>
        ) : (
          <>
            <h3>Getting started</h3>
            <p>
              Add your first subject, then choose Add task to enter a deadline. Open Timetable to plan
              the time you need. Dates and times follow Pakistan time.
            </p>
            <p>
              Signed-in students can open a help request under Settings. For account access, use the
              password reset or confirmation options on the sign-in page.
            </p>
            {!state.mail && (
              <p>
                Local project mode saves email links on the server. The project owner can open the test
                mailbox with <code>npm run ops -- mail</code>.
              </p>
            )}
            {user ? (
              <Action href="#/settings" onClick={() => setInfo('')}>
                Open settings
              </Action>
            ) : (
              <Action href="#/login" onClick={() => setInfo('')}>
                Sign in
              </Action>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
export function Landing() {
  const [menu, toggle] = useState(false);
  const { state } = useApp();
  return (
    <div className="marketing">
      <header className="topnav">
        <div className="container row">
          <Brand />
          <nav className={menu ? 'open' : ''} aria-label="Site navigation">
            {[
              ['features', 'Features'],
              ['steps', 'How it works'],
              ['pricing', 'Pricing'],
              ['faqs', 'FAQs'],
            ].map(([id, label]) => (
              <a href={'#' + id} key={id} onClick={() => toggle(false)}>
                {label}
              </a>
            ))}
          </nav>
          <div className="nav-actions row">
            <a className="sign-in" href="#/login">
              Sign in
            </a>
            <Action href="#/signup">Start free trial</Action>
            <IconButton
              title="Menu"
              className="mobile"
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </IconButton>
          </div>
        </div>
      </header>
      <main id="main" tabIndex="-1">
        <section className="hero">
          <div className="container hero-grid">
            <div className="pitch">
              <div className="eyebrow row">
                <GraduationCap size={19} />
                Personal planner for students
              </div>
              <h1>
                All your study plans.
                <br />
                <span>
                  One clear place.
                  <svg viewBox="0 0 390 16" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 14Q154 -12 388 9Q184 0 2 14" fill="#76d8cc" />
                  </svg>
                </span>
              </h1>
              <p>
                Keep homework, assignment deadlines, notes and study timetables together in your own
                personal workspace.
              </p>
              <Choices />
              <div className="price-note row">
                <ShieldCheck size={18} />
                No card needed. Then PKR {state.price}/month if you subscribe.
              </div>
            </div>
            <Preview />
          </div>
        </section>
        <section className="container section" id="features">
          <div className="section-heading">
            <span>Study tools</span>
            <h2>From your first task to your final exam</h2>
          </div>
          <div className="three">
            {features.map(([Icon, color, title, body]) => (
              <article key={title} className="feature">
                <i className={'symbol ' + color}>
                  <Icon />
                </i>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="soft" id="steps">
          <div className="container section">
            <div className="section-heading">
              <span>How it works</span>
              <h2>A simple start to your study week</h2>
            </div>
            <div className="three steps">
              {steps.map(([title, body], i) => (
                <article key={title}>
                  <strong>{i + 1}</strong>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="container section" id="pricing">
          <div className="pricing">
            <div>
              <span className="kicker">Student plan</span>
              <h2>
                PKR {state.price}
                <small> / month</small>
              </h2>
              <p>One student. One month at a time.</p>
              <p>
                Choose a trial or a demo first. There’s no permanent free plan and no automatic renewal.
              </p>
              <Choices />
            </div>
            <ul>
              {[
                'Personal subjects and deadlines',
                'Weekly timetable and reminders',
                'Notes with 20 MB of file storage',
                'Practice quizzes and score history',
                'Study goals and progress reports',
              ].map((t) => (
                <li key={t}>
                  <Check />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="container section faq" id="faqs">
          <div className="section-heading">
            <span>FAQs</span>
            <h2>Questions before you start?</h2>
          </div>
          {faq.map(([title, body]) => (
            <details key={title}>
              <summary>
                {title}
                <ChevronDown size={19} />
              </summary>
              <p>{body}</p>
            </details>
          ))}
          <div className="end">
            <BookOpen />
            <h2>Plan your studies. Own your progress.</h2>
            <Choices />
          </div>
        </section>
      </main>
      <footer>
        <div className="container row between">
          <Brand />
          <small>EduSync · A personal LMS for students</small>
          <PolicyLinks />
        </div>
      </footer>
    </div>
  );
}

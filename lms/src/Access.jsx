import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Mail,
  CalendarCheck,
  ShieldCheck,
  CircleCheck,
} from 'lucide-react';
import { useApp, go, api, Brand, Action, CheckBox, Field, Password, Submit } from './ui';
import { format, today } from '../shared';
import { PolicyLinks } from './Landing';

const headings = {
  login: ['Welcome back', 'Sign in to your personal study planner.'],
  signup: ['Start your free trial', 'Seven days of full access. No payment card needed.'],
  book: ['Book a demo', 'Choose a 15-minute walkthrough of the student planner.'],
  join: ['Continue after your demo', 'Create your account, then review the monthly plan.'],
  forgot: ['Reset your password', 'Enter the email you use to sign in.'],
  resend: [
    'Get a new confirmation link',
    'Enter your student email. For younger students the link goes to a guardian.',
  ],
  confirm: [
    'Confirm this account',
    'If you are a guardian, review this request together with the student.',
  ],
  reset: ['Choose a new password', 'This will sign out all existing sessions.'],
  booking: ['Your demo', 'Manage your appointment in Pakistan time.'],
};
function LocalInbox() {
  const { state } = useApp();
  return !state.mail ? (
    <p className="subtle mailbox">
      Local mode stores messages on the server. Run <code>npm run ops -- mail</code> in a second terminal
      to view the links.
    </p>
  ) : null;
}
function Booking({ param }) {
  const { send, busy, toast, state } = useApp();
  const [record, set] = useState(null),
    [error, failure] = useState('');
  useEffect(() => {
    api('bookings/' + param)
      .then(set)
      .catch((e) => failure(e.message));
  }, [param]);
  if (!record) return <p role="status">{error || 'Checking appointment…'}</p>;
  const future = record.slot > Date.now();
  return (
    <div className="form-stack">
      <div className="callout row">
        <CalendarCheck />
        <div>
          <h3>
            {record.status === 'cancelled'
              ? 'Booking cancelled'
              : record.status === 'joined'
                ? 'Account created'
                : future
                  ? 'Your time is reserved'
                  : 'Scheduled demo time reached'}
          </h3>
          <p>{format(record.slot, { dateStyle: 'full', timeStyle: 'short' })} PKT</p>
        </div>
      </div>
      {record.status === 'booked' && future && (
        <>
          <p>
            Keep this page link private. It lets you cancel the booking and continue to sign-up after
            your demo.{' '}
            {state.mail
              ? 'Your host will send joining details separately.'
              : 'This is a local booking. A host must arrange the meeting separately.'}
          </p>
          <button
            className="btn line"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href);
                toast('Link copied.');
              } catch {
                toast('Copy the address from your browser.', true);
              }
            }}
          >
            <Copy size={17} />
            Copy private booking link
          </button>
          <button
            disabled={busy}
            className="link danger-text"
            onClick={async () => {
              if (confirm('Cancel this demo reservation?')) {
                const res = await send('bookings/' + param, {}, 'DELETE');
                if (res) set(res);
              }
            }}
          >
            Cancel this demo
          </button>
          <LocalInbox />
        </>
      )}
      {record.status === 'booked' && !future && (
        <>
          <p>
            Use the same contact email as your booking. For under-18 students this is the guardian’s
            email.
          </p>
          <Action href={'#/join/' + param}>
            Continue to subscription <ArrowRight />
          </Action>
        </>
      )}
      {record.status === 'cancelled' && <Action href="#/book">Choose another time</Action>}
      {record.status === 'joined' && <Action href="#/login">Sign in</Action>}
    </div>
  );
}
function Dates({ slot, pick }) {
  const [times, set] = useState(null),
    [day, select] = useState(null),
    [error, failure] = useState('');
  useEffect(() => {
    api('slots')
      .then((list) => {
        set(list);
        if (list.length) select(today(list[0]));
      })
      .catch((e) => failure(e.message));
  }, []);
  if (!times?.length)
    return (
      <p>
        {error ||
          (times
            ? 'All available appointments are booked. Please return later.'
            : 'Loading available times…')}
      </p>
    );
  return (
    <div className="form-stack">
      <Field label="Demo date">
        <select
          value={day || ''}
          onChange={(e) => {
            select(e.target.value);
            pick(null);
          }}
        >
          {[...new Set(times.map((t) => today(t)))].map((d) => (
            <option key={d} value={d}>
              {format(d, { dateStyle: 'full' })}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend>Available times · PKT</legend>
        <div className="slot-picker">
          {times
            .filter((t) => today(t) === day)
            .map((t) => (
              <button type="button" key={t} aria-pressed={t === slot} onClick={() => pick(t)}>
                {format(t, { hour: 'numeric', minute: '2-digit', hour12: true })}
              </button>
            ))}
        </div>
      </fieldset>
    </div>
  );
}
export function Access({ page, param }) {
  const { send, state, user, setInfo, sample, logout } = useApp();
  const [who, choose] = useState(''),
    [slot, pick] = useState(null),
    [message, setMessage] = useState(''),
    [version, inc] = useState(0);
  const signup = page === 'signup' || page === 'join',
    book = page === 'book',
    login = page === 'login',
    confirm = page === 'confirm',
    reset = page === 'reset';
  const [title, subtitle] = headings[page];
  const actions = {
    signup: 'Start 7-day free trial',
    join: 'Create student account',
    login: 'Sign in',
    book: 'Reserve my demo',
    confirm: 'Approve account',
    forgot: 'Send reset link',
    resend: 'Request confirmation',
    reset: 'Save password',
  };
  const finished = ['confirm', 'reset'].includes(page);
  async function submit(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    if (signup) {
      b.minor = who === 'minor';
      b.terms = !!b.terms;
      if (page === 'join') b.booking = param;
    }
    if (book) {
      b.slot = slot;
      b.consent = !!b.consent;
    }
    if (confirm) b.approved = !!b.approved;
    if (finished) b.token = param;
    const result = await send(book ? 'bookings' : signup ? 'signup' : page, b);
    if (!result) {
      if (book) {
        pick(null);
        inc((v) => v + 1);
      }
      return;
    }
    if (book) return go('booking/' + result.key);
    if (login || (signup && !result.pending)) return go(page === 'join' ? 'settings' : 'dashboard');
    setMessage(
      confirm
        ? 'Your account is ready. Sign in to continue.'
        : reset
          ? 'Password updated. Sign in with your new password.'
          : signup
            ? b.minor
              ? 'Ask your parent or guardian to open the approval email.'
              : 'Open your confirmation email to activate your account.'
            : 'If an eligible account exists, a link is on its way to the registered inbox or guardian.',
    );
  }
  const already = user && user.status !== 'sample' && (signup || login);
  return (
    <div className="access-page">
      <div className="container row between">
        <Brand />
        <a className="link row" href="#/">
          <ArrowLeft size={16} />
          {user ? 'Back to planner' : 'Home'}
        </a>
      </div>
      <main tabIndex="-1" id="main" className="access-card panel">
        <i className="symbol teal">
          {message ? (
            finished ? (
              <CircleCheck />
            ) : (
              <Mail />
            )
          ) : book || page === 'booking' ? (
            <CalendarDays />
          ) : (
            <ShieldCheck />
          )}
        </i>
        <h1>{message ? (finished ? 'All set' : 'Check your inbox') : title}</h1>
        {message ? (
          <div className="form-stack">
            <p>{message}</p>
            {!finished && <LocalInbox />}
            <Action href="#/login">Go to sign in</Action>
          </div>
        ) : already ? (
          <div className="form-stack">
            <p>You are signed in as {user.name}.</p>
            <Action href="#/dashboard">Open dashboard</Action>
            <button onClick={logout} className="link">
              Sign out
            </button>
          </div>
        ) : (
          <>
            <p className="subtitle">{subtitle}</p>
            {page === 'booking' ? (
              <Booking param={param} />
            ) : (
              <form onSubmit={submit} className="form-stack">
                {signup && (
                  <>
                    <div className="note-line row">
                      <Check size={17} />
                      {page === 'join' ? 'One month' : 'After the trial'} · PKR {state.price}/month, no
                      auto-renewal
                    </div>
                    {user?.status === 'sample' && (
                      <small>
                        Creating an account ends the sample. Sample records won’t carry over.
                      </small>
                    )}
                    <Field label="Who is registering?">
                      <select required value={who} onChange={(e) => choose(e.target.value)}>
                        <option value="">Choose one</option>
                        <option value="minor">Student under 18 with a guardian</option>
                        <option value="adult">Student aged 18 or above</option>
                      </select>
                    </Field>
                  </>
                )}
                {book && <Dates slot={slot} pick={pick} key={version} />}
                {(signup || book) && (
                  <Field label="First name">
                    <input name="name" autoComplete="given-name" required maxLength={40} />
                  </Field>
                )}
                {!finished && (
                  <Field
                    label={book ? 'Contact email' : 'Student email'}
                    hint={
                      book ? 'Under 18? Ask your parent or guardian to book using their own email.' : ''
                    }
                  >
                    <input
                      type="email"
                      name="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      placeholder="name@example.com"
                    />
                  </Field>
                )}
                {signup && who === 'minor' && (
                  <Field
                    label="Parent or guardian email"
                    hint="An adult must approve the account. Recovery and payment emails also go here."
                  >
                    <input name="guardian" type="email" required maxLength={254} />
                  </Field>
                )}
                {(login || signup || reset) && (
                  <Password current={login} label={reset ? 'New password' : 'Password'} />
                )}
                {signup && (
                  <CheckBox name="terms" required>
                    I agree to the{' '}
                    <button type="button" className="link" onClick={() => setInfo('Terms')}>
                      terms
                    </button>{' '}
                    and have read the{' '}
                    <button className="link" type="button" onClick={() => setInfo('Privacy')}>
                      privacy notice
                    </button>
                    .
                  </CheckBox>
                )}
                {book && (
                  <CheckBox name="consent" required>
                    I am 18 or older and agree to be contacted about this demo for myself or a student in
                    my care.
                  </CheckBox>
                )}
                {confirm && (
                  <CheckBox name="approved" required>
                    I requested this account or am the student’s guardian. I approve the use of EduSync
                    under its terms and privacy notice.
                  </CheckBox>
                )}
                <Submit disabled={book && !slot}>
                  {actions[page]} <ArrowRight size={17} />
                </Submit>
                {login && (
                  <div className="row between wrap">
                    <a className="link" href="#/forgot">
                      Forgot password?
                    </a>
                    <a className="link" href="#/resend">
                      Resend confirmation
                    </a>
                  </div>
                )}
                {book && <LocalInbox />}
              </form>
            )}
            {(signup || login || page === 'forgot' || page === 'resend') && (
              <div className="bottom-note">
                {login ? (
                  <>
                    New to EduSync?{' '}
                    <a className="link" href="#/signup">
                      Start free trial
                    </a>
                  </>
                ) : (
                  <a className="link" href="#/login">
                    Back to sign in
                  </a>
                )}
              </div>
            )}
            {book && (
              <button className="link sample-link" onClick={sample}>
                Explore the sample planner now
              </button>
            )}
          </>
        )}
      </main>
      <PolicyLinks />
    </div>
  );
}

import { useState } from 'react';
import { Download, WalletCards, LockKeyhole, Trash2 } from 'lucide-react';
import { format } from '../shared';
import {
  useApp,
  go,
  Action,
  Field,
  Submit,
  CheckBox,
  Password,
  Modal,
  DialogActions,
  PanelTitle,
} from './ui';
import { PolicyLinks } from './Landing';

export const dateTime = (ms) => format(ms, { dateStyle: 'medium', timeStyle: 'short' }) + ' PKT';
export function Plan() {
  const { user, state, send, busy } = useApp();
  const [checkout, open] = useState(false);
  const sandbox = state.mode === 'sandbox',
    expired = user.status === 'expired',
    paid = user.status === 'paid';
  const pending = state.orders.find((o) => o.status === 'pending');
  const allowed = !paid || user.end - Date.now() < 7 * 86400000;
  const label = paid
    ? 'Monthly subscription'
    : expired
      ? user.end
        ? 'Access ended'
        : 'Continue after your demo'
      : 'Seven-day free trial';
  async function pay(e) {
    e.preventDefault();
    const result = await send(
      'checkout',
      { price: state.price, mode: state.mode, agreed: true },
      'POST',
      sandbox ? 'Test month added. No money was charged.' : 'Invoice request saved.',
    );
    if (result) open(false);
  }
  return (
    <section className="panel plan">
      <div className="row between wrap">
        <span className="kicker row">
          <WalletCards size={18} />
          Student plan
        </span>
        <span className="tag teal">{sandbox ? 'Sandbox' : 'Manual payment'}</span>
      </div>
      <h2>{label}</h2>
      {!!user.end && (
        <p>
          {expired ? 'Ended' : 'Access until'} {dateTime(user.end)}
        </p>
      )}
      <p>
        PKR {state.price} per student per month. Renew manually or let access end. There is no automatic
        charge.
      </p>
      {expired && (
        <p>Your study tools are paused. Export and account controls remain available below.</p>
      )}
      {pending ? (
        <div className="callout">
          <b>Invoice requested</b>
          <p>
            Check {user.guardianAssisted ? 'your guardian’s' : 'your'} inbox for the payment link. Access
            updates after payment verification. Contact support if you have already paid.
          </p>
          <button
            disabled={busy}
            className="link"
            onClick={() => send('cancel-order', { id: pending.id })}
          >
            Withdraw request
          </button>
        </div>
      ) : allowed ? (
        <Action onClick={() => open(true)}>
          {sandbox ? 'Try test checkout' : paid ? 'Review renewal' : 'Review subscription'}
        </Action>
      ) : (
        <small>Renewal opens during the last seven days.</small>
      )}
      {!expired && (
        <CheckBox
          disabled={busy}
          checked={!user.cancelled}
          onChange={(e) => send('renewal-notice', { enabled: e.target.checked })}
        >
          Email me before access ends.
        </CheckBox>
      )}
      {state.orders.length > 0 && (
        <details>
          <summary>Billing history ({state.orders.length})</summary>
          {state.orders.map((o) => (
            <div key={o.id} className="order">
              <b>
                PKR {o.amount} · {o.mode === 'sandbox' ? 'Test · ' : ''}
                {o.status}
              </b>
              <small>
                {dateTime(o.created)} · {o.id}
              </small>
              {!!o.valid_until && <small>Access until {dateTime(o.valid_until)}</small>}
            </div>
          ))}
        </details>
      )}
      {checkout && (
        <Modal title={sandbox ? 'Test checkout' : 'Monthly subscription'} close={() => open(false)}>
          <form className="form-stack" onSubmit={pay}>
            <div className="row between">
              <strong>1 student · 1 month</strong>
              <h2>PKR {state.price}</h2>
            </div>
            <p>
              Includes subjects, homework, timetable, notes, quizzes and progress. Your extra month
              starts{' '}
              {expired
                ? 'when payment is confirmed'
                : 'after your current access ends on ' + dateTime(user.end)}
              . There’s no automatic renewal.
            </p>
            {sandbox ? (
              <div className="callout">
                This is a simulation. No card details are required and no money will move.
              </div>
            ) : (
              <p>
                A payment request will go to{' '}
                {user.guardianAssisted ? 'your parent or guardian' : 'your registered email'}. Check the
                amount and refund terms before paying on the provider’s site. An operator confirms the
                payment.
              </p>
            )}
            <CheckBox required>
              I understand the {sandbox ? 'test' : 'payment'} process and the one-month term.
            </CheckBox>
            <DialogActions
              close={() => open(false)}
              label={sandbox ? 'Simulate payment' : 'Request invoice'}
            />
          </form>
        </Modal>
      )}
    </section>
  );
}
function AccountControls() {
  const { send, busy } = useApp();
  const [modal, set] = useState('');
  async function submit(e) {
    e.preventDefault();
    const result = await send(
      modal,
      Object.fromEntries(new FormData(e.target)),
      'POST',
      modal === 'password' ? 'Password updated.' : 'Account deleted.',
    );
    if (result) {
      if (modal === 'delete') go('');
      set('');
    }
  }
  return (
    <section className="panel controls">
      <PanelTitle>Account and data</PanelTitle>
      <p>
        Download your profile, planner records, attachments, support messages and billing history in one
        JSON file.
      </p>
      <a className="btn line" href="/api/export" download>
        <Download size={17} />
        Export my data
      </a>
      <button className="btn line" onClick={() => set('password')}>
        <LockKeyhole size={17} />
        Change password
      </button>
      <button className="btn danger-text" onClick={() => set('delete')}>
        <Trash2 size={17} />
        Delete account
      </button>
      {modal && (
        <Modal title={modal === 'delete' ? 'Delete account' : 'Change password'} close={() => set('')}>
          <form className="form-stack" onSubmit={submit}>
            {modal === 'delete' && (
              <p>
                This permanently removes your account, work and local plan history. Download your records
                first. Deletion does not issue a refund.
              </p>
            )}
            <Password current label="Current password" />
            {modal === 'password' ? (
              <Password name="next" label="New password" />
            ) : (
              <CheckBox required>I understand that I can’t undo this.</CheckBox>
            )}
            <DialogActions
              close={() => set('')}
              label={modal === 'delete' ? 'Delete permanently' : 'Change password'}
              disabled={busy}
            />
          </form>
        </Modal>
      )}
    </section>
  );
}
function Support() {
  const { send, state } = useApp();
  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    if (await send('tickets', Object.fromEntries(new FormData(form)), 'POST', 'Request saved.'))
      form.reset();
  }
  return (
    <section className="panel">
      <PanelTitle>Help requests</PanelTitle>
      <form onSubmit={submit} className="form-stack">
        <Field label="Topic">
          <select name="category">
            {['Account', 'Study tools', 'Billing', 'Other'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field
          label="Message"
          hint="Keep passwords and payment details private. Replies appear here after the operator responds."
        >
          <textarea name="body" minLength={5} maxLength={2000} required rows={3} />
        </Field>
        <Submit>Send request</Submit>
      </form>
      {state.tickets.map((t) => (
        <div className="ticket" key={t.id}>
          <small>
            {t.category} · {dateTime(t.created)}
          </small>
          <p>{t.body}</p>
          {t.reply ? (
            <div className="callout">
              <b>Reply</b>
              <p>{t.reply}</p>
            </div>
          ) : (
            <small>Awaiting reply</small>
          )}
        </div>
      ))}
    </section>
  );
}
export function Settings() {
  const { user, state, send, logout } = useApp();
  const sample = user.status === 'sample';
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    await send(
      'profile',
      {
        name: form.get('name'),
        weeklyGoal: Number(form.get('weeklyGoal')),
        reminders: !!form.get('reminders'),
      },
      'POST',
      'Preferences saved.',
    );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p>Personal details, study preferences and plan.</p>
        </div>
      </div>
      <div className="dash-grid settings">
        <div className="stack">
          {sample ? (
            <section className="panel plan">
              <span className="kicker">Sample planner</span>
              <h2>Explore the study tools</h2>
              <p>
                Changes disappear at {dateTime(user.end)} or when you leave the sample. Use sample
                details only.
              </p>
              <Action href="#/signup">Start a 7-day trial</Action>
              <button className="link" onClick={logout}>
                Exit sample
              </button>
            </section>
          ) : (
            <Plan />
          )}
          <section className="panel">
            <PanelTitle>Study preferences</PanelTitle>
            <form onSubmit={submit} className="form-stack">
              <Field label="First name">
                <input required name="name" maxLength={40} defaultValue={user.name} />
              </Field>
              {user.email && (
                <Field label="Student email">
                  <input value={user.email} readOnly />
                </Field>
              )}
              <Field
                label="Weekly task goal"
                hint="The study week starts on Monday. All times are in Pakistan time."
              >
                <input
                  type="number"
                  name="weeklyGoal"
                  defaultValue={user.weeklyGoal}
                  required
                  min={1}
                  max={100}
                />
              </Field>
              {!sample && (
                <CheckBox defaultChecked={user.reminders} name="reminders">
                  Email me the reminders I set on tasks and study sessions.
                </CheckBox>
              )}
              {!sample && !state.mail && (
                <small>
                  Local emails stay in the project mailbox. In-app reminders appear under the bell.
                </small>
              )}
              <Submit>Save preferences</Submit>
            </form>
          </section>
        </div>
        <div className="stack">
          {!sample && (
            <>
              <AccountControls />
              <Support />
            </>
          )}
          <section className="panel controls">
            <PanelTitle>Privacy and support</PanelTitle>
            <p>
              {sample
                ? 'You are working with example data.'
                : user.guardianAssisted
                  ? 'Your guardian receives recovery and payment messages.'
                  : 'Recovery and payment messages go to your student email.'}
            </p>
            <PolicyLinks />
          </section>
        </div>
      </div>
    </>
  );
}

import { useState, useEffect, useRef, createContext, useContext, useId } from 'react';
import { X, Check, Search, Eye, EyeOff, ChevronRight, BookOpen, TriangleAlert } from 'lucide-react';
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export const go = (path) => {
  window.location.hash = '#/' + path;
};
export async function api(path, body, method = body ? 'POST' : 'GET') {
  let response;
  try {
    response = await fetch('/api/' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json', 'X-EduSync': '1' } : {},
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw Error('Connection lost. Check that EduSync is running and try again.');
  }
  const result = await response
    .json()
    .catch(() => ({ error: 'Invalid server response. Try reloading.' }));
  if (!response.ok || result.error)
    throw Object.assign(Error(result.error || 'Please try again.'), { status: response.status });
  return result;
}
export function Brand({ home = '' }) {
  return (
    <a className="brand" href={'#/' + home} aria-label="EduSync home">
      <img width="48" height="32" alt="" src="/book.svg" />
      <span>
        Edu<b>Sync</b>
      </span>
    </a>
  );
}
export function IconButton({ title, children, className = '', ...props }) {
  return (
    <button aria-label={title} title={title} type="button" className={'icon ' + className} {...props}>
      {children}
    </button>
  );
}
export function Action({ className = 'btn primary', children, href, ...props }) {
  return href ? (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ) : (
    <button type="button" className={className} {...props}>
      {children}
    </button>
  );
}
export function Modal({ title, close, children, wide = false }) {
  const ref = useRef(),
    name = useId();
  const { error, clear } = useApp();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function exit() {
    clear();
    close();
  }
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      aria-labelledby={name}
      onCancel={exit}
      onClick={(e) => {
        if (e.target === ref.current) exit();
      }}
    >
      <div className="dialog-wrap">
        <div className="dialog-title">
          <h2 id={name}>{title}</h2>
          <IconButton title="Close" onClick={exit}>
            <X />
          </IconButton>
        </div>
        {children}
        {error && (
          <div role="alert" className="warning row">
            <TriangleAlert size={18} />
            <span>{error}</span>
            <IconButton title="Dismiss" onClick={clear}>
              <X />
            </IconButton>
          </div>
        )}
      </div>
    </dialog>
  );
}
export function CheckBox({ children, ...props }) {
  return (
    <label className="checkbox">
      <input type="checkbox" {...props} />
      <span>{children}</span>
    </label>
  );
}
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={'field ' + className}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Password({ label = 'Password', current = false, name = 'password' }) {
  const [show, toggle] = useState(false);
  return (
    <Field label={label} hint={current ? '' : 'Use at least 10 characters.'}>
      <span className="password">
        <input
          name={name}
          type={show ? 'text' : 'password'}
          autoComplete={current ? 'current-password' : 'new-password'}
          minLength={current ? 1 : 10}
          maxLength={128}
          required
        />
        <IconButton title={show ? 'Hide password' : 'Show password'} onClick={() => toggle(!show)}>
          {show ? <EyeOff /> : <Eye />}
        </IconButton>
      </span>
    </Field>
  );
}
export function Submit({ children, className = 'btn primary', disabled = false }) {
  const { busy } = useApp();
  return (
    <button className={className} disabled={busy || disabled} type="submit">
      {busy ? 'Saving…' : children}
    </button>
  );
}
export const ratio = (n, d) => (d ? Math.min(100, Math.round((n / d) * 100)) : 0);
export function Ring({ n, d, size = 64 }) {
  const p = ratio(n, d);
  return (
    <div
      className="ring"
      style={{ width: size, height: size, fontSize: size * 0.227 }}
      aria-label={p + '% complete'}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="19" stroke="#e3f0ef" />
        <circle
          cx="22"
          cy="22"
          r="19"
          stroke="currentColor"
          strokeDasharray={p + ' 100'}
          pathLength="100"
          strokeLinecap="round"
        />
      </svg>
      <strong>{p}%</strong>
    </div>
  );
}
export function Bar({ n, d }) {
  return (
    <div role="progressbar" aria-label="Progress" aria-valuenow={ratio(n, d)} className="bar">
      <i style={{ width: ratio(n, d) + '%' }} />
    </div>
  );
}
export function Tick({ checked, onClick, title }) {
  return (
    <button
      type="button"
      className={'tick ' + (checked ? 'checked' : '')}
      role="checkbox"
      aria-checked={checked}
      aria-label={title}
      onClick={onClick}
    >
      <span>{checked && <Check size={14} strokeWidth={3.3} />}</span>
    </button>
  );
}
export function Empty({ title, body, children, icon: Icon = BookOpen }) {
  return (
    <section className="empty">
      <i className="symbol teal">
        <Icon />
      </i>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {children}
    </section>
  );
}
export function SearchBox({ placeholder, value, onChange }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function PanelTitle({ children, href, label = 'View all', action }) {
  return (
    <header className="panel-title">
      <h2>{children}</h2>
      {href && (
        <a className="link row" href={href}>
          {label}
          <ChevronRight size={16} />
        </a>
      )}
      {action}
    </header>
  );
}
export function DialogActions({ close, children, label = 'Save changes', disabled = false }) {
  return (
    <div className="actions">
      {children}
      <button className="btn line" type="button" onClick={close}>
        Cancel
      </button>
      <Submit disabled={disabled}>{label}</Submit>
    </div>
  );
}
export function Subject({ id }) {
  const { data } = useApp();
  const subject = data.subjects.find((s) => s.id === id);
  if (!subject) return <span className="tag">General</span>;
  return (
    <span className={'tag ' + subject.color}>
      <i />
      {subject.title}
    </span>
  );
}
export function Filters({ q, setQ, subject, setSubject, placeholder, children }) {
  const { data } = useApp();
  return (
    <div className="filters">
      <SearchBox value={q} onChange={setQ} placeholder={placeholder} />
      <select
        aria-label="Filter by subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
      >
        <option value="">All subjects</option>
        <option value="general">General</option>
        {data.subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </select>
      {children}
    </div>
  );
}
export function useFilters(defaultSubject = '') {
  const [q, setQ] = useState(''),
    [subject, setSubject] = useState(defaultSubject);
  function matches(t) {
    return (
      (!subject || subject === (t.subject || 'general')) &&
      [t.title, t.body, t.description, t.type].join(' ').toLowerCase().includes(q.trim().toLowerCase())
    );
  }
  return {
    matches,
    props: { q, setQ, subject, setSubject },
    selected: subject === 'general' ? '' : subject,
  };
}

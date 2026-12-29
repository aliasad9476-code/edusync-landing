import { createRoot } from 'react-dom/client';
import { useState, useRef, useEffect } from 'react';
import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { AppContext, api, go, Brand, IconButton } from './ui';
import { Landing, Info } from './Landing';
import { Access } from './Access';
import { Workspace } from './Workspace';
import './base.css';
import './landing.css';
import './workspace.css';

const readRoute = () => location.hash.slice(1).replace(/^\//, '');
const publicPages = [
  'signup',
  'login',
  'forgot',
  'resend',
  'reset',
  'confirm',
  'book',
  'booking',
  'join',
];
function App() {
  const [route, setRoute] = useState(readRoute);
  const [state, setState] = useState(null),
    [notice, setNotice] = useState(null),
    [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const working = useRef(false),
    load = useRef(0),
    timer = useRef();
  const clear = () => setNotice(null);
  function toast(message, error = false) {
    clearTimeout(timer.current);
    setNotice({ message, error });
    if (!error) timer.current = setTimeout(clear, 3400);
  }
  async function refresh() {
    const n = ++load.current;
    const next = await api('session');
    if (n === load.current) setState(next);
    return next;
  }
  useEffect(() => {
    const routeChanged = () => {
      setRoute(readRoute());
      setInfo('');
      if (!working.current) setNotice((n) => (n?.error ? null : n));
    };
    window.addEventListener('hashchange', routeChanged);
    refresh().catch((e) => toast(e.message, true));
    const focus = () => {
      if (!working.current) refresh().catch(() => {});
    };
    window.addEventListener('focus', focus);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') focus();
    }, 60000);
    return () => {
      clearTimeout(timer.current);
      clearInterval(interval);
      window.removeEventListener('hashchange', routeChanged);
      window.removeEventListener('focus', focus);
    };
  }, []);
  const [page = '', key = ''] = route.split('/');
  const user = state?.user;
  const isPublic = publicPages.includes(page);
  useEffect(() => {
    if (!state) return;
    document.getElementById('main')?.focus({ preventScroll: true });
    const section = document.getElementById(page);
    if (section && page !== 'main') section.scrollIntoView();
    else window.scrollTo(0, 0);
    document.title =
      (page ? page[0].toUpperCase() + page.slice(1) : user ? 'Dashboard' : 'Personal study planner') +
      ' · EduSync';
  }, [route, !!state, user?.id]);
  async function send(path, body = {}, method = 'POST', success) {
    if (working.current) return null;
    working.current = true;
    setBusy(true);
    clear();
    try {
      const result = await api(path, body, method);
      await refresh();
      if (success) toast(success);
      return result;
    } catch (e) {
      if (e.status === 409 || e.status === 402 || e.status === 401) await refresh().catch(() => {});
      toast(e.message, true);
      return null;
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  const sample = async () => {
    if (user || (await send('sample'))) go('dashboard');
  };
  const logout = async () => {
    if (await send('logout')) go('');
  };
  const save = (kind, item, message) =>
    send(
      'items/' + kind + (item.id ? '/' + item.id : ''),
      { ...item, done: !!item.done },
      item.id ? 'PUT' : 'POST',
      message,
    );
  const remove = (kind, item) =>
    send('items/' + kind + '/' + item.id, { updated: item.updated }, 'DELETE', 'Deleted.');
  const error = notice?.error ? notice.message : '';
  const ctx = {
    user,
    state,
    data: state?.data,
    toast,
    error,
    clear,
    send,
    busy,
    refresh,
    save,
    remove,
    sample,
    logout,
    setInfo,
    info,
  };
  if (!state)
    return (
      <div className="loading">
        <Brand />
        <p>{error || 'Opening your planner…'}</p>
        {error && (
          <button className="btn primary" onClick={() => location.reload()}>
            Retry
          </button>
        )}
      </div>
    );
  return (
    <AppContext.Provider value={ctx}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      {isPublic ? (
        <Access page={page} param={key} key={route} />
      ) : user ? (
        <Workspace page={page} param={key} />
      ) : (
        <Landing />
      )}
      {info && <Info topic={info} />}
      {notice && (
        <div className={'toast row ' + (error ? 'bad' : '')} role={error ? 'alert' : 'status'}>
          {error ? <TriangleAlert /> : <CircleCheck />}
          <span>{notice.message}</span>
          <IconButton title="Dismiss" onClick={clear}>
            <X />
          </IconButton>
        </div>
      )}
    </AppContext.Provider>
  );
}
createRoot(document.getElementById('root')).render(<App />);

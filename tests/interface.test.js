import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { fixture } from './fixture.js';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../server/config.js';

// Run the built React bundle with a DOM, in-process API fixture and isolated cookies.
// This exercises interactions, not browser layout or native focus handling.
test('Student journey through the compiled interface', { timeout: 45000 }, async (t) => {
  const { url, call } = await fixture(t);
  const dom = new JSDOM(readFileSync(join(ROOT, 'dist/index.html'), 'utf8'), {
    url,
    pretendToBeVisual: true,
  });
  const w = dom.window;
  for (const k of [
    'window',
    'document',
    'navigator',
    'location',
    'HTMLElement',
    'HTMLDialogElement',
    'Element',
    'Node',
    'Event',
    'MutationObserver',
    'getComputedStyle',
    'FileReader',
    'FormData',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ])
    Object.defineProperty(globalThis, k, { value: w[k], configurable: true });
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLElement.prototype.scrollTo = () => {};
  w.scrollTo = () => {};
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  globalThis.confirm = () => true;
  const network = globalThis.fetch;
  const testFetch = async (path, opts) => {
    if (typeof path === 'string' && path.startsWith('/api/')) return call.fetch(path, opts);
    return network(path, opts);
  };
  Object.defineProperty(globalThis, 'fetch', { value: testFetch, writable: true, configurable: true });
  // Preserve the fixture's real clock while preventing app timers keeping the runner alive.
  const timers = new Set();
  for (const name of ['setTimeout', 'setInterval']) {
    const fn = globalThis[name];
    globalThis[name] = (...args) => {
      const h = fn(...args);
      timers.add(h);
      return h;
    };
  }
  t.after(() => {
    for (const handle of timers) clearTimeout(handle);
    w.close();
  });
  const { screen, within, waitFor, configure } = await import('@testing-library/dom');
  const { default: userEvent } = await import('@testing-library/user-event');
  configure({
    asyncUtilTimeout: 3000,
    getElementError: (message) =>
      new Error(
        String(message).slice(0, 450) + '\nVisible text: ' + document.body.textContent.slice(-600),
      ),
  });
  const user = userEvent.setup({ document, delay: null });
  const modulePath = w.document.querySelector('script[type=module]').getAttribute('src');
  await import(pathToFileURL(join(ROOT, 'dist', modulePath)).href);
  const heading = (name) => screen.findByRole('heading', { name });
  const button = (name, container = screen) => container.findByRole('button', { name });
  const click = async (name) => user.click(await button(name));
  const field = (name) => screen.getByLabelText(name);
  const visit = async (name, title) => {
    w.location.hash = '#/' + name;
    await heading(title);
  };
  const dialog = async () => within(await screen.findByRole('dialog'));
  const closed = () => waitFor(() => assert.ok(!document.querySelector('dialog')));
  await heading(/All your study plans/i);
  const tick = screen.getByRole('checkbox', { name: 'Finish maths worksheet' });
  await user.click(tick);
  assert.equal(tick.getAttribute('aria-checked'), 'true');
  await click(/Explore sample planner/);
  await heading('Hi, Ayesha!');
  await visit('subjects', 'Subjects');
  await click('Add subject');
  const addSubject = await dialog();
  await user.type(field('Subject name'), 'Computing');
  await user.click(await button('Add subject', addSubject));
  await closed();
  await heading('Computing');
  await visit('tasks', 'My tasks');
  await click('Add task');
  const task = await dialog();
  await user.type(field('Title'), 'Study HTML');
  await user.selectOptions(field('Subject'), 'Computing');
  await user.click(await button('Add task', task));
  await closed();
  await user.click(await screen.findByRole('checkbox', { name: 'Complete Study HTML' }));
  await waitFor(() => assert.ok(!screen.queryByText('Study HTML')));
  await click(/Completed/);
  await screen.findByText('Study HTML');
  await visit('planner', 'Timetable');
  await click('Add session');
  const session = await dialog();
  await user.type(field('Title'), 'Evening maths');
  await user.click(await button('Add study session', session));
  await closed();
  await screen.findByText('Evening maths');
  await visit('notes', 'Notes');
  await click('Add note');
  const note = await dialog();
  await user.type(field('Title'), 'Reading list');
  await user.type(field('Notes'), 'Revisit chapter three');
  await user.click(await button('Add note', note));
  await closed();
  await heading('Reading list');
  await visit('practice', 'Practice');
  await user.click((await screen.findAllByRole('button', { name: 'Start quiz' }))[0]);
  const quiz = await dialog();
  const radios = quiz.getAllByRole('radio');
  for (const option of radios)
    if (['5', '2x + 6', 'Evaporation'].includes(option.parentElement.textContent))
      await user.click(option);
  await click('Check answers');
  await heading(/of \d correct/);
  await click('Done');
  await closed();
  await heading('Attempt history');
  await visit('progress', 'My progress');
  await click('Increase Read a short novel');
  await screen.findByText(/5 \/ 8 chapters/);
  await click('Exit sample');
  await heading(/All your study plans/i);
  await visit('signup', 'Start your free trial');
  await user.selectOptions(field('Who is registering?'), 'adult');
  await user.type(field('First name'), 'Zara');
  await user.type(field('Student email'), 'example@example.org');
  await user.type(w.document.querySelector('input[name=password]'), 'not-a-real-passphrase');
  await user.click(screen.getByRole('checkbox'));
  await click('Start 7-day free trial');
  await heading('Welcome, Zara!');
  await visit('settings', 'Settings');
  await click('Try test checkout');
  await user.click((await dialog()).getByRole('checkbox'));
  await click('Simulate payment');
  await closed();
  await heading('Monthly subscription');
  await click('Sign out');
  await heading(/All your study plans/i);
  await visit('book', 'Book a demo');
  await click(/3:00/);
  await user.type(field('First name'), 'Jamie');
  await user.type(field(/Contact email/), 'demo@example.org');
  await user.click(screen.getByRole('checkbox'));
  await click('Reserve my demo');
  await heading('Your time is reserved');
  await click('Cancel this demo');
  await heading('Booking cancelled');
});

export const colors = ['teal', 'blue', 'violet', 'amber', 'rose', 'green'];
export const kinds = ['subjects', 'tasks', 'blocks', 'notes', 'goals', 'quizzes', 'attempts'];
export const times = [0, 15, 30, 60, 1440];
export const zone = 'Asia/Karachi';
export function today(ms = Date.now()) {
  return new Date(Number(ms) + 5 * 3600_000).toISOString().slice(0, 10);
}
export const offset = (date, days) => today(Date.parse(date + 'T12:00:00+05:00') + days * 86400000);
export const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay();
export const monday = (date) => offset(date, -((weekday(date) + 6) % 7));
export const stamp = (date, time) => Date.parse(date + 'T' + time + ':00+05:00');
export const format = (value, opts = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...opts }).format(
    typeof value === 'string' ? stamp(value, '12:00') : value,
  );
export const clock = (t) =>
  new Date(stamp('2000-01-01', t)).toLocaleTimeString('en-US', {
    timeZone: zone,
    hour: 'numeric',
    minute: '2-digit',
  });
export const labelDate = (dt, base = today()) =>
  dt === base
    ? 'Today'
    : dt === offset(base, 1)
      ? 'Tomorrow'
      : dt === offset(base, -1)
        ? 'Yesterday'
        : format(dt, {
            day: 'numeric',
            month: 'short',
            ...(base.slice(0, 4) !== dt.slice(0, 4) ? { year: 'numeric' } : {}),
          });
export const orderByDate = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
export const eventTime = (t) => stamp(t.date, t.time) - t.reminder * 60000;

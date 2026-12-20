const IN = 'en-IN';

export const ymd = (d) => {
  const x = new Date(d);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
};

// "Today" in India Standard Time as YYYY-MM-DD, regardless of the device timezone.
export const todayYmd = () => ymd(new Date(Date.now() + 5.5 * 3600 * 1000));

export const addDaysYmd = (s, n) => ymd(new Date(new Date(`${s}T00:00:00Z`).getTime() + n * 86400000));

export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString(IN, { ...opts, timeZone: d.length === 10 || String(d).endsWith('T00:00:00.000Z') ? 'UTC' : 'Asia/Kolkata' }) : '—';

export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString(IN, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—';

export const fmtDay = (d) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });

// "17:00" -> "5:00 PM"
export const fmtTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const monthOf = (s) => s.slice(0, 7);
export const monthLabel = (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString(IN, { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export const pct = (v) => (v == null ? '—' : `${v}%`);

// Same bands as the server (backend/src/utils/logic.js) so live previews match what is saved.
export const gradeFor = (p) => (p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'D' : p >= 35 ? 'E' : 'F');

export const gradeTone = (g) => (['A+', 'A'].includes(g) ? 'ok' : ['B', 'C'].includes(g) ? 'brand' : ['D', 'E'].includes(g) ? 'warn' : 'bad');

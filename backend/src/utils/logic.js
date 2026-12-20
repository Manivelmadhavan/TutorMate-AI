// Pure helpers, unit-tested in test/logic.test.js

const gradeFor = (pct) => {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  if (pct >= 35) return 'E';
  return 'F';
};

const round1 = (n) => Math.round(n * 10) / 10;

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// Half-open intervals: 10:00-11:00 and 11:00-12:00 do not overlap.
const overlaps = (aStart, aEnd, bStart, bEnd) => toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);

// Dense ranking by marks (ties share a rank, next rank skips): 95, 90, 90, 80 -> 1, 2, 2, 4
const withRanks = (rows, key = 'marksObtained') => {
  const sorted = [...rows].sort((a, b) => b[key] - a[key]);
  return rows.map((r) => ({ ...r, rank: sorted.findIndex((x) => x[key] === r[key]) + 1 }));
};

const attendancePct = (records) => {
  if (!records.length) return null;
  const attended = records.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
  return round1((attended / records.length) * 100);
};

// Calendar date (no time) from YYYY-MM-DD, stored as UTC midnight to match @db.Date.
const dateOnly = (s) => new Date(`${s}T00:00:00.000Z`);
// "Today" is the calendar date in India Standard Time, as UTC midnight (matches @db.Date storage).
const todayUtc = () => {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
};
const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1)), to: new Date(Date.UTC(y, m, 1)) };
};

// Homework is due at the end of the chosen day in India Standard Time.
const endOfDayIST = (s) => new Date(`${s}T23:59:59.000+05:30`);

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');

module.exports = { gradeFor, round1, toMinutes, overlaps, withRanks, attendancePct, dateOnly, todayUtc, monthRange, toCsv, endOfDayIST };

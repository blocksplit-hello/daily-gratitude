// Pure functions only: no page, storage or clock access, so everything here can be tested.

export const MILESTONES = [7, 14, 30, 50, 100, 200, 365];
export const REPEAT_WINDOW_DAYS = 7;
export const BACKUP_EVERY_DAYS = 14;

const DAY = 86400000;
const toUTC = d => { const [y, m, day] = d.split('-').map(Number); return Date.UTC(y, m - 1, day); };

// The phone's own calendar date, as YYYY-MM-DD.
export function localDate(now) {
  const p = n => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
export const addDays = (d, n) => new Date(toUTC(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY);

export function isDate(d) {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
    && !Number.isNaN(toUTC(d)) && new Date(toUTC(d)).toISOString().slice(0, 10) === d;
}

// The current streak survives until midnight: it counts back from today, or from yesterday
// if today has no entry yet.
export function stats(dates, today) {
  const days = [...new Set(dates)].filter(d => d <= today).sort();
  const has = new Set(days);
  let current = 0;
  for (let d = has.has(today) ? today : addDays(today, -1); has.has(d); d = addDays(d, -1)) current++;
  let best = 0, run = 0, prev = null;
  for (const d of days) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best, total: days.length };
}

// After the first year, every further 365 days is a milestone.
export function milestone(streak) {
  const isYear = streak > 365 && streak % 365 === 0;
  const reached = MILESTONES.includes(streak) || isYear;
  const next = MILESTONES.find(m => m > streak) ?? (Math.floor(streak / 365) + 1) * 365;
  return { reached, next, toGo: next - streak };
}

const FILLER = new Set(('a an and the my our your his her their its it is was are were be been being am i me we you he she they '
  + 'to of in on at for with from by as that this these those so very really just had have has having got get getting '
  + 'good great nice lovely amazing wonderful grateful thankful being able some all up out').split(' '));

export function keyWords(text) {
  return new Set((text.toLowerCase().normalize('NFKC').replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || [])
    .filter(w => !FILLER.has(w))
    .map(w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)));
}

export function similar(a, b) {
  const x = keyWords(a), y = keyWords(b);
  if (!x.size || !y.size) return false;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return shared / Math.min(x.size, y.size) >= 0.66;
}

// The most recent day in the past week with something similar, or null.
export function findRepeat(text, entries, today) {
  return entries
    .filter(e => { const n = daysBetween(e.date, today); return n >= 1 && n <= REPEAT_WINDOW_DAYS; })
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .find(e => e.items.some(i => similar(text, i)))?.date ?? null;
}

export function pickPast(entries, today, random = Math.random) {
  const past = entries.filter(e => e.date < today);
  return past.length ? past[Math.floor(random() * past.length)] : null;
}

export function backupDue(entries, lastBackup, today) {
  if (!entries.length) return false;
  const first = entries.map(e => e.date).sort()[0];
  return daysBetween(lastBackup || first, today) >= BACKUP_EVERY_DAYS;
}

export function cleanEntry(e) {
  if (!e || !isDate(e.date) || !Array.isArray(e.items) || e.items.length !== 3) return null;
  if (!e.items.every(i => typeof i === 'string' && i.trim())) return null;
  return {
    date: e.date,
    items: e.items.map(i => i.trim()),
    intention: typeof e.intention === 'string' ? e.intention.trim() : '',
    savedAt: typeof e.savedAt === 'string' ? e.savedAt : null
  };
}

export const makeBackup = (entries, today) =>
  JSON.stringify({ app: 'daily-gratitude', version: 1, exported: today, entries }, null, 2);

// Throws a readable message if the file isn't one of ours. All or nothing: a damaged entry stops the restore.
export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("That file isn't a Daily Gratitude backup."); }
  if (data?.app !== 'daily-gratitude' || !Array.isArray(data.entries)) throw new Error("That file isn't a Daily Gratitude backup.");
  const entries = data.entries.map(cleanEntry);
  if (entries.includes(null)) throw new Error('That backup is damaged, so nothing was restored.');
  return entries;
}

import * as L from './logic.js';
import { allEntries, putEntries } from './db.js';
import { PROMPTS } from './prompts.js';

const NAME = 'Charlie';
const $ = id => document.getElementById(id);
const items = [$('i0'), $('i1'), $('i2')];
const fields = [...items, $('intention')];
const today = () => L.localDate(new Date());
const store = {
  get(k) { try { return localStorage.getItem('dg-' + k); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem('dg-' + k) : localStorage.setItem('dg-' + k, v); } catch { /* private mode */ } }
};

let entries = [];
let shownDay = today();
let editing = null;   // date being edited, or null for a new entry
let past = null;      // the look-back entry, chosen once each time the app opens
let saving = false;

const dayName = (d, opts) => new Intl.DateTimeFormat('en-AU', { ...opts, timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const find = d => entries.find(e => e.date === d);

function setPalette(p) {
  document.documentElement.dataset.palette = p;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}

function grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
function raiseSun(n) { $('sun').style.setProperty('--up', n); }
const filled = () => items.filter(t => t.value.trim()).length;

function nudge(i) {
  const d = L.findRepeat(items[i].value, entries, editing || shownDay);
  $('n' + i).textContent = d ? `You wrote something similar on ${dayName(d, { weekday: 'long' })}. What was different about it this time?` : '';
}

function saveDraft() {
  store.set('draft', fields.some(f => f.value) ? JSON.stringify({ day: shownDay, editing, values: fields.map(f => f.value) }) : null);
}
function readDraft() {
  try {
    const d = JSON.parse(store.get('draft'));
    return d && Array.isArray(d.values) && d.values.length === 4 ? d : null;
  } catch { return null; }
}

function showWrite(values = ['', '', '', '']) {
  $('done').hidden = true;
  $('write').hidden = false;
  const h = new Date().getHours();
  $('greeting').textContent = editing ? 'Edit your entry' : `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${NAME}`;
  $('save').textContent = editing ? 'Save changes' : 'Start my day';
  $('cancel').hidden = !editing;
  $('prompt').textContent = $('error').textContent = '';
  fields.forEach((f, i) => { f.value = values[i]; grow(f); });
  items.forEach((_, i) => nudge(i));
  raiseSun(filled());
}

function showDone() {
  $('write').hidden = true;
  $('done').hidden = false;
  raiseSun(3);
  const e = find(shownDay);
  const s = L.stats(entries.map(x => x.date), shownDay);
  const m = L.milestone(s.current);
  $('streak').textContent = s.current === 1 ? 'Day 1. A good start.' : m.reached ? `${s.current} days in a row. Milestone reached!` : `${s.current} days in a row`;
  $('next').textContent = `${plural(m.toGo, 'day')} to your ${m.next}-day milestone`;
  $('intentCard').hidden = !e.intention;
  $('intentText').textContent = e.intention;
  $('pastTitle').textContent = past ? `On ${dayName(past.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, you were grateful for` : 'Looking back';
  $('pastItems').replaceChildren(...(past ? past.items : ['From tomorrow, a past entry will appear here.']).map(t => {
    const li = document.createElement('li');
    li.textContent = t;
    return li;
  }));
  $('totals').textContent = `${plural(s.total, 'entry').replace('entrys', 'entries')} in total. Best streak: ${plural(s.best, 'day')}.`;
  $('backupNudge').hidden = !L.backupDue(entries, store.get('lastBackup'), shownDay);
}

function render() {
  const draft = readDraft();
  // An unfinished edit reopens. An unfinished new entry carries over, even past midnight.
  if (draft?.editing && find(draft.editing)) { editing = draft.editing; return showWrite(draft.values); }
  editing = null;
  if (find(shownDay)) showDone();
  else showWrite(draft && !draft.editing ? draft.values : undefined);
}

fields.forEach((f, i) => {
  f.addEventListener('input', () => {
    if (/\n/.test(f.value)) f.value = f.value.replace(/\s*\n+\s*/g, ' ');
    grow(f);
    raiseSun(filled());
    $('error').textContent = '';
    saveDraft();
  });
  f.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    fields[i + 1] ? fields[i + 1].focus() : f.blur();
  });
  if (i < 3) f.addEventListener('blur', () => nudge(i));
});

let lastPrompt = -1;
$('idea').onclick = () => {
  let n;
  do n = Math.floor(Math.random() * PROMPTS.length); while (n === lastPrompt);
  lastPrompt = n;
  $('prompt').textContent = PROMPTS[n];
  $('idea').textContent = 'Another idea';
};

$('write').onsubmit = async ev => {
  ev.preventDefault();
  if (saving) return;
  const empty = items.find(t => !t.value.trim());
  if (empty) {
    const left = 3 - filled();
    $('error').textContent = left === 3 ? 'Add three things to save. Small ones count.' : `Add ${left} more to save. Small ones count.`;
    empty.focus();
    return;
  }
  // A new entry belongs to the day it's saved. An edit keeps its original day.
  const day = editing || today();
  const old = find(day);
  if (old && !editing) { $('error').textContent = 'You already have an entry for today. Close and reopen the app to see it.'; return; }
  const entry = L.cleanEntry({ date: day, items: items.map(t => t.value), intention: $('intention').value, savedAt: old?.savedAt || new Date().toISOString() });
  saving = true;
  try {
    await putEntries([entry]);
  } catch {
    $('error').textContent = "That didn't save. Your words are still here, so please try again.";
    return;
  } finally { saving = false; }
  entries = [...entries.filter(e => e.date !== day), entry];
  store.set('draft', null);
  editing = null;
  if (shownDay !== today()) { shownDay = today(); past = L.pickPast(entries, shownDay); }
  document.activeElement?.blur();
  render();
  window.scrollTo(0, 0);
  if (!$('done').hidden) $('streak').focus({ preventScroll: true });
  navigator.storage?.persist?.().catch(() => {});
};

$('edit').onclick = () => {
  const e = find(shownDay);
  editing = shownDay;
  showWrite([...e.items, e.intention]);
  window.scrollTo(0, 0);
};
$('cancel').onclick = () => { store.set('draft', null); editing = null; render(); window.scrollTo(0, 0); };

function showLastBackup() {
  const d = store.get('lastBackup');
  $('lastBackup').textContent = d ? `Last backup: ${dayName(d, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'No backup yet.';
}
function openSettings() {
  $('backupMsg').textContent = '';
  showLastBackup();
  document.querySelector(`input[value="${document.documentElement.dataset.palette}"]`).checked = true;
  $('settings').showModal();
}
$('openSettings').onclick = $('goBackup').onclick = openSettings;
$('closeSettings').onclick = () => $('settings').close();
$('settings').addEventListener('close', () => { if (!$('done').hidden) showDone(); });
$('palettes').onchange = e => { store.set('palette', e.target.value); setPalette(e.target.value); };

$('backup').onclick = async () => {
  if (!entries.length) { $('backupMsg').textContent = 'There are no entries to back up yet.'; return; }
  const name = `daily-gratitude-${today()}.json`;
  const file = new File([L.makeBackup(entries, today())], name, { type: 'application/json' });
  let shared = false;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); shared = true; }
    catch (e) { if (e.name === 'AbortError') { $('backupMsg').textContent = 'Backup cancelled.'; return; } }
  }
  if (!shared) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  store.set('lastBackup', today());
  showLastBackup();
  $('backupMsg').textContent = 'Backup created. Check that it is in Files.';
};

$('restore').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0];
  $('file').value = '';
  if (!f) return;
  try {
    // Entries already on the phone always win; a restore only adds missing days.
    const add = L.readBackup(await f.text()).filter(e => !find(e.date));
    await putEntries(add);
    entries = await allEntries();
    past ||= L.pickPast(entries, shownDay);
    if (!editing) render();
    $('backupMsg').textContent = add.length ? `Restored ${add.length === 1 ? '1 entry' : add.length + ' entries'}.` : 'Everything in that backup is already here.';
  } catch (e) {
    $('backupMsg').textContent = e instanceof Error && e.message.startsWith('That ') ? e.message : "The restore didn't work. Your current entries haven't changed.";
  }
};

// iPhones keep apps open in the background, so a new day has to be noticed on return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || today() === shownDay || saving) return;
  shownDay = today();
  past = L.pickPast(entries, shownDay);
  render();
});

const savedPalette = store.get('palette');
setPalette(['first-light', 'fresh-start', 'open-sky'].includes(savedPalette) ? savedPalette : 'first-light');
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setPalette(document.documentElement.dataset.palette));

const isPhone = /iPhone|iPad/.test(navigator.userAgent);
$('install').hidden = !isPhone || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

try {
  entries = await allEntries();
  past = L.pickPast(entries, shownDay);
  render();
} catch {
  // Don't offer an empty form when existing entries couldn't be read.
  $('install').hidden = false;
  $('install').textContent = "Your entries couldn't be opened. Close the app and open it again.";
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

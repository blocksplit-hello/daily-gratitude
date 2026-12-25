import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as L from '../logic.js';

const E = (date, ...items) => ({ date, items: [...items, 'x1', 'y1', 'z1'].slice(0, 3), intention: '' });
const run = (from, n) => Array.from({ length: n }, (_, i) => L.addDays(from, i));

test('streak counts today, and survives until midnight if today is empty', () => {
  assert.equal(L.stats(['2026-12-24', '2026-12-25', '2026-12-26'], '2026-12-26').current, 3);
  assert.equal(L.stats(['2026-12-24', '2026-12-25'], '2026-12-26').current, 2);
  assert.equal(L.stats(['2026-12-24'], '2026-12-26').current, 0);
});
test('a missed day resets the streak but keeps total and best', () => {
  assert.deepEqual(L.stats([...run('2026-12-01', 5), '2026-12-07'], '2026-12-07'), { current: 1, best: 5, total: 6 });
});
test('streaks cross daylight saving, new year and leap day', () => {
  assert.equal(L.stats(run('2027-03-30', 10), '2027-04-08').current, 10);
  assert.equal(L.stats(run('2027-12-28', 70), L.addDays('2027-12-28', 69)).current, 70);
});
test('milestones', () => {
  assert.deepEqual(L.milestone(7), { reached: true, next: 14, toGo: 7 });
  assert.deepEqual(L.milestone(8), { reached: false, next: 14, toGo: 6 });
  assert.deepEqual(L.milestone(365), { reached: true, next: 730, toGo: 365 });
  assert.equal(L.milestone(730).reached, true);
});
test('repeats are spotted, different things are not', () => {
  assert.ok(L.similar('My morning coffee', 'coffee in the morning'));
  assert.ok(L.similar('Mum', 'Lunch with Mum'));
  assert.ok(L.similar("A good night's sleep", 'good nights sleep'));
  assert.ok(!L.similar('Morning run', 'Morning coffee'));
  assert.ok(!L.similar('a good', 'a great'));
  assert.ok(!L.similar('', 'coffee'));
});
test('repeats only look at the past week and never at today', () => {
  const es = [E('2026-12-10', 'coffee'), E('2026-12-19', 'coffee'), E('2026-12-26', 'coffee')];
  assert.equal(L.findRepeat('coffee', es, '2026-12-26'), '2026-12-19');
  assert.equal(L.findRepeat('coffee', es, '2026-12-18'), null);
});
test('look-back never shows today', () => {
  assert.equal(L.pickPast([E('2026-12-26', 'a')], '2026-12-26'), null);
  assert.equal(L.pickPast([E('2026-12-25', 'a'), E('2026-12-26', 'b')], '2026-12-26', () => 0.99).date, '2026-12-25');
});
test('backup nudge after a fortnight', () => {
  const es = [E('2026-12-01', 'a')];
  assert.equal(L.backupDue(es, null, '2026-12-14'), false);
  assert.equal(L.backupDue(es, null, '2026-12-15'), true);
  assert.equal(L.backupDue(es, '2026-12-10', '2026-12-15'), false);
  assert.equal(L.backupDue([], null, '2026-12-15'), false);
});
test('backups round-trip, and bad files are refused', () => {
  const es = [L.cleanEntry(E('2026-12-25', 'a'))];
  assert.deepEqual(L.readBackup(L.makeBackup(es, '2026-12-25')), es);
  assert.throws(() => L.readBackup('nope'));
  assert.throws(() => L.readBackup('{"app":"undertone","entries":[]}'));
  assert.throws(() => L.readBackup(L.makeBackup([...es, { date: '2026-02-31', items: ['a', 'b', 'c'] }], 'x')), /damaged/);
});
test('text is readable in every palette', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const sets = [...css.matchAll(/\[data-palette="([^"]+)"\]\s*\{([^}]+)\}/g)];
  assert.equal(sets.length, 6);
  for (const [, name, body] of sets) {
    const c = Object.fromEntries([...body.matchAll(/--(\w+):(#\w{6})/g)].map(m => [m[1], m[2]]));
    for (const [a, b, min] of [['text', 'bg', 4.5], ['text', 'card', 4.5], ['sub', 'bg', 4.5], ['sub', 'card', 4.5], ['accent', 'bg', 4.5], ['on', 'accent', 4.5], ['line', 'card', 3]]) {
      assert.ok(ratio(c[a], c[b]) >= min, `${name}: ${a} on ${b} is ${ratio(c[a], c[b]).toFixed(2)}`);
    }
  }
});
test('every offline file exists', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const [, f] of sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g))
    if (f !== './') assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
});

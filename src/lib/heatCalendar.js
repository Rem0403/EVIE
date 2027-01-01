import { startOfDay } from './format.js';
import { HISTORY_STEPS } from './summary.js';

// The timeline's activity calendar: month pages and a year of small months, each day shaded by
// how many entries it has. Days use the phone's local time, like the rest of EVIE, and are built
// with calendar arithmetic so a daylight-saving change never skips or doubles a day.

// The kinds of entry the timeline tells apart, each with its own color. Meds is everything about their medicines:
// doses, changes and side effects.
export const ENTRY_KINDS = [
  ['seizure', 'Seizures'],
  ['med', 'Meds'],
  ['sleep', 'Sleep'],
  ['behavior', 'Behavior'],
  ['goal', 'Goals'],
  ['note', 'Notes'],
  ['handoff', 'Handoffs'],
];
export const kindOf = (type) => (['medchange', 'sideeffect'].includes(type) ? 'med' : type);

// The kinds logged each local day, in the order above: Map(midnight ms → ['seizure', 'note']).
export function dayKinds(entries) {
  const found = new Map();
  for (const e of entries) {
    const key = startOfDay(e.occurredAt);
    if (!found.has(key)) found.set(key, new Set());
    found.get(key).add(kindOf(e.type));
  }
  return new Map([...found].map(([key, kinds]) => [key, ENTRY_KINDS.map(([kind]) => kind).filter((kind) => kinds.has(kind))]));
}

const addDays = (ms, n) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return d.getTime();
};

// 0 for nothing logged, then 1–4 in even steps up to the busiest day shown.
export function heatLevel(count, max) {
  return count > 0 ? Math.ceil((count / max) * 4) : 0;
}

// The oldest day the calendar shades. The timeline loads entries from exactly `historyDays`
// days ago, so that day is only partly there and is left out. A young circle starts at the day
// it began, or at its oldest entry if one was logged with an earlier date (the demo week does this).
export function firstLoadedDay(now, historyDays, createdAt, entries = []) {
  const first = addDays(startOfDay(now - historyDays * 24 * 3600 * 1000), 1);
  if (!createdAt) return first;
  const oldest = entries.reduce((min, e) => Math.min(min, e.occurredAt), createdAt);
  return Math.max(first, startOfDay(oldest));
}

// The smallest history window (in days) that loads everything from `start` on.
export function historyFor(now, start) {
  const days = Math.ceil((now - start) / (24 * 3600 * 1000)) + 1; // +1: the oldest day must be loaded in full
  return HISTORY_STEPS.find((step) => step >= days) || HISTORY_STEPS[HISTORY_STEPS.length - 1];
}

// Entries per local day: Map(midnight ms → count).
export function dayCounts(entries) {
  const counts = new Map();
  for (const e of entries) {
    const key = startOfDay(e.occurredAt);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

// The busiest day between two midnights (inclusive); at least 1, so levels never divide by zero.
export function maxCount(counts, from, to) {
  let max = 1;
  for (const [key, n] of counts) if (key >= from && key <= to && n > max) max = n;
  return max;
}

export const monthTitle = (year, month) =>
  new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

// One month as Monday-first weeks; days outside the month are null. Days before `firstDay`
// (not loaded) or after today are `inRange: false` and unshaded, so they never look quiet.
export function monthGrid(year, month, { counts, firstDay, now, max }) {
  const today = startOfDay(now);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const cells = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) {
    const date = new Date(year, month, d).getTime();
    const inRange = date >= firstDay && date <= today;
    const count = inRange ? counts.get(date) || 0 : 0;
    cells.push({ date, day: d, inRange, count, level: inRange ? heatLevel(count, max) : 0, isToday: date === today });
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { year, month, title: monthTitle(year, month), weeks };
}

// Twelve months on one shared scale, so a busy March and a quiet November compare honestly.
export function yearGrid(year, { counts, firstDay, now }) {
  const max = maxCount(counts, new Date(year, 0, 1).getTime(), new Date(year, 11, 31).getTime());
  return Array.from({ length: 12 }, (_, month) => ({
    ...monthGrid(year, month, { counts, firstDay, now, max }),
    title: new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long' }),
  }));
}

// The nearest older and newer days that have entries. `keys` are day midnights, newest first.
export function neighborDays(keys, current) {
  const i = keys.indexOf(current);
  return { older: i >= 0 && i < keys.length - 1 ? keys[i + 1] : null, newer: i > 0 ? keys[i - 1] : null };
}

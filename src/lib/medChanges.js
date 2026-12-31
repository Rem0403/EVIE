import { formatSlot, sameMedName } from './meds.js';
import { labelOf, SIDE_EFFECTS } from './format.js';

// When someone saves a different medicine, dose or time in the care plan, the old one is replaced, so what
// changed is kept as its own timeline entry (type 'medchange'). A side effect is one too (type 'sideeffect').
// EVIE only says what was logged and when: never that a medicine caused something.

const TEXT_MAX = 300; // sizes match validEntry in firestore.rules
const NAME_MAX = 200;

// "500mg", "500 mg" and "1,000 mg" vs "1000 mg" are the same dose. Only a comma that groups thousands is
// dropped: "1,5 mg" is one and a half.
const doseKey = (dose = '') => dose.toLowerCase().replace(/,(?=\d{3}(?!\d))/g, '').replace(/\s+/g, '');
const timesText = (times) => times.map(formatSlot).join(', ');
const doses = (rows) => [...new Map(rows.map((r) => [doseKey(r.dose), r.dose])).values()].filter(Boolean).join(' and ');
const full = (rows) => rows.map((r) => `${r.dose || 'No dose listed'} at ${timesText(r.times)}`).join(', ');
const timesOf = (rows) => rows.flatMap((r) => r.times).sort();
// What is given when: the same whichever way the rows are split up or ordered.
const plan = (rows) => rows.flatMap((r) => r.times.map((t) => `${t} ${doseKey(r.dose)}`)).sort().join('|');

// One medicine can be several rows ("Keppra 500 mg" in the morning, "750 mg" at night), so each is compared whole.
function byMedicine(meds) {
  const groups = [];
  for (const med of meds) {
    const group = groups.find((g) => sameMedName(g.name, med.name));
    if (group) group.rows.push(med);
    else groups.push({ name: med.name, rows: [med] });
  }
  return groups;
}

// What saving `after` over `before` (both lists of medicines) would change: [{ medName, change, from, to }], where
// change is 'changed' | 'started' | 'stopped'. Purpose, notes, photos and how a name is written don't count.
export function medChanges(before = [], after = []) {
  const [old, now] = [byMedicine(before), byMedicine(after)];
  const found = [];
  const add = (medName, change, from, to) => found.push({
    medName: medName.slice(0, NAME_MAX), change, from: from.slice(0, TEXT_MAX), to: to.slice(0, TEXT_MAX),
  });
  for (const g of now) {
    const was = old.find((o) => sameMedName(o.name, g.name));
    if (!was) {
      add(g.name, 'started', '', doses(g.rows));
      continue;
    }
    if (plan(was.rows) === plan(g.rows)) continue;
    const sameTimes = String(timesOf(was.rows)) === String(timesOf(g.rows));
    const oneDose = [was, g].every((x) => new Set(x.rows.map((r) => doseKey(r.dose))).size === 1);
    if (sameTimes && oneDose) add(g.name, 'changed', doses(was.rows) || 'No dose listed', doses(g.rows) || 'No dose listed');
    else if (oneDose && doseKey(was.rows[0].dose) === doseKey(g.rows[0].dose)) add(g.name, 'changed', timesText(timesOf(was.rows)), timesText(timesOf(g.rows)));
    else add(g.name, 'changed', full(was.rows), full(g.rows));
  }
  for (const o of old) if (!now.some((g) => sameMedName(g.name, o.name))) add(o.name, 'stopped', doses(o.rows), '');
  return found;
}

// How many side effects were logged since a change. One logged for a different medicine isn't counted.
export const effectsSince = (change, entries) => entries.filter((e) => e.type === 'sideeffect'
  && e.occurredAt >= change.occurredAt && (!e.medName || sameMedName(e.medName, change.medName))).length;

const shortDate = (ms) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const ASK_MOST = 4; // so the question stays short enough to save and to read aloud

// A question for the doctor about the side effects in a care summary (entries of type 'sideeffect').
export function sideEffectQuestion(entries) {
  const days = entries.map((e) => e.occurredAt).sort((a, b) => a - b);
  const [first, last] = [shortDate(days[0]), shortDate(days[days.length - 1])];
  const counts = new Map();
  for (const e of entries) for (const k of e.effects || []) counts.set(k, (counts.get(k) || 0) + 1);
  const noticed = [...counts].sort((a, b) => b[1] - a[1]).slice(0, ASK_MOST)
    .map(([k, n]) => (k === 'other' ? 'something else' : labelOf(SIDE_EFFECTS, k).toLowerCase()) + (n > 1 ? ` (${n} times)` : ''));
  return `${first === last ? `On ${first}` : `From ${first} to ${last}`} we noticed: ${noticed.join(', ')}. Could this be a side effect of a medicine?`;
}

import { sameMedName } from './meds.js';

// How much of a medicine is left, and when to refill it. Kept on the circle as supply[id]:
// { left, each, refill, at }, where id is the medicine's supplyId, each is how much one dose uses, refill is
// 'YYYY-MM-DD' and at is when it was counted. left and refill are each optional. Logging a dose takes some off,
// and deleting that log puts it back (data/planMeds.js). A dose from before the count was already out of the bottle.

const DAY = 24 * 3600 * 1000;
export const LOW_DAYS = 7;

// One medicine in the care plan: cleanMeds() never allows the same name twice at the same time.
export const medKey = (m) => `${m.name}|${m.times.join()}`;

export const supplyOf = (circle, med) => (med?.supplyId && circle.supply?.[med.supplyId]) || null;
const counted = (supply) => typeof supply?.left === 'number';

// How many tablets or ml a dose says it is: "1000 mg (2 × 500 mg tablets)" is 2, "250 mg (5 ml of 50 mg/ml)"
// is 5. null when it doesn't say.
export function doseCount(dose = '') {
  const tablets = dose.match(/\((\d*(?:\.\d+)?)(½?) ×/);
  if (tablets && (tablets[1] || tablets[2])) return (Number(tablets[1]) || 0) + (tablets[2] ? 0.5 : 0);
  const ml = dose.match(/(\/\s*)?\b(\d+(?:\.\d+)?)\s*ml\b/i);
  return ml && !ml[1] && Number(ml[2]) > 0 ? Number(ml[2]) : null;
}
const inMl = (med) => doseCount(med.dose) !== null && !/×/.test(med.dose);

// What logging this dose takes off a count: { supplyId, used }, or {} when nothing. med: the care plan's medicine
// it was logged from; without one, the only counted medicine by that name.
export function doseUse(circle, entry, med) {
  if (entry.status !== 'given' && entry.status !== 'rescue') return {};
  const named = med ? [med] : (circle.meds || []).filter((m) => sameMedName(m.name, entry.medName || ''));
  const tracked = named.filter((m) => counted(supplyOf(circle, m)));
  if (tracked.length !== 1) return {};
  const [m] = tracked;
  const supply = supplyOf(circle, m);
  if (entry.occurredAt < supply.at) return {};
  const used = (entry.dose || '') === (m.dose || '') ? supply.each : doseCount(entry.dose) ?? supply.each;
  return { supplyId: m.supplyId, used };
}

// Whether deleting this log puts its amount back: not when the bottle was counted again since.
export function givesBack(circle, entry) {
  const supply = entry.supplyId && circle.supply?.[entry.supplyId];
  return counted(supply) && entry.used > 0 && entry.occurredAt >= supply.at;
}

const dateOf = (iso) => new Date(`${iso}T00:00`);
const tidy = (n) => String(Number(n.toFixed(2)));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// { left: '28 left · 14 days', refill: 'Refill Jan 4', low }, or null when it isn't tracked.
export function supplyText(circle, med, now = Date.now()) {
  const supply = supplyOf(circle, med);
  if (!supply) return null;
  const left = counted(supply) ? Math.max(0, supply.left) : null;
  const days = left === null ? null : Math.floor(left / (supply.each * med.times.length));
  const due = supply.refill ? dateOf(supply.refill).getTime() : null;
  return {
    left: left === null ? '' : `${tidy(left)}${inMl(med) ? ' ml' : ''} left · ${plural(days, 'day')}`,
    refill: due === null ? '' : `Refill ${dateOf(supply.refill).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    low: (days !== null && days <= LOW_DAYS) || (due !== null && due <= now + LOW_DAYS * DAY),
  };
}

// The refill form → what to save, or an error to show. Both empty stops tracking (null).
export function cleanSupply({ left, each, refill }, now = Date.now()) {
  const n = left === '' ? null : Number(left);
  const per = Number(each);
  if (n !== null && !(n >= 0 && n <= 10000)) return [null, 'Enter how many are left, from 0 to 10,000.'];
  if (!(per > 0 && per <= 1000)) return [null, 'Enter how much one dose uses.'];
  if (n === null && !refill) return [null, null];
  // To the minute, as a dose's time is: one logged in the same minute as the count still counts.
  return [{ ...(n === null ? {} : { left: n }), each: per, ...(refill ? { refill } : {}), at: now - (now % 60000) }, null];
}

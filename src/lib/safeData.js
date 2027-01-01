// What a circle's members save is read by everyone in it, and someone could save junk past the app (a list where
// a name belongs) that would crash every phone, Emergency info included. So data is checked as it's read: values
// of the wrong type are left out, and everything the app itself saves comes through unchanged.

const isText = (v) => typeof v === 'string';
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isPlain = (v) => isText(v) || typeof v === 'boolean' || Number.isFinite(v);
const isTime = (v) => isText(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v) => isText(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isDay = (v) => Number.isInteger(v) && v >= 0 && v <= 6;
const listOf = (ok) => (v) => (Array.isArray(v) ? v.filter(ok) : undefined);
const only = (ok) => (v) => (ok(v) ? v : undefined);
const text = only(isText);
const texts = listOf(isText);
const number = only(Number.isFinite);

// The fields named in shape go through its checks; any other is kept if it's plain or a list of text.
function shaped(data, shape) {
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    const check = Object.hasOwn(shape, key) ? shape[key] : (v) => (Array.isArray(v) ? texts(v) : only(isPlain)(v));
    const kept = check(value);
    if (kept !== undefined) out[key] = kept;
  }
  return out;
}
const rows = (fix) => (v) => (Array.isArray(v) ? v.filter(isMap).map(fix).filter(Boolean) : undefined);
const mapOf = (fix) => (v) => (isMap(v)
  ? Object.fromEntries(Object.entries(v).filter(([, x]) => isMap(x)).map(([k, x]) => [k, fix(x)]).filter(([, x]) => x)) : undefined);

const MED = { name: text, dose: text, times: listOf(isTime), purpose: text, notes: text, photoId: text, supplyId: text };
const med = (m) => isText(m.name) && { dose: '', times: [], ...shaped(m, MED) };

const CONTACT = { name: text, phone: text, role: text, doctorType: text };
const contact = (c) => (isText(c.name) || isText(c.phone)) && { name: '', phone: '', ...shaped(c, CONTACT) };

const SHIFT = { name: text, days: listOf(isDay), start: only(isTime), end: only(isTime), note: text };
const shift = (s) => isText(s.name) && Array.isArray(s.days) && isTime(s.start) && isTime(s.end) && { note: '', ...shaped(s, SHIFT) };

const FILE = { id: text, name: text, type: text, size: number, on: text };
const file = (f) => isText(f.id) && isText(f.name) && shaped(f, FILE);

const hours = rows((h) => isDay(h.day) && isTime(h.start) && isTime(h.end) && h);
const available = (a) => isText(a.name) && { ...shaped(a, { hours }), name: a.name };

// left only means something beside how much one dose uses.
const supply = (s) => {
  const { left, ...rest } = shaped(s, { left: number, each: number, at: number, refill: only(isDate) });
  return left !== undefined && rest.each > 0 ? { left, ...rest } : rest;
};

const PROFILE = {
  emergencyNumber: only((v) => isText(v) && /^\d{2,6}$/.test(v)),
  diagnosisOther: text, communication: text, helps: text, avoid: text, allergies: text, rescuePlan: text, routine: text,
  diagnoses: texts, behaviorKind: texts, behaviorBefore: texts, behaviorHelped: texts, sideEffects: texts, seizureAfter: texts,
  contacts: rows(contact),
};
const CIRCLE = {
  name: text, personName: text, joinCode: text, memberIds: texts, createdAt: (v) => v,
  profile: (p) => (isMap(p) ? shaped(p, PROFILE) : undefined),
  meds: rows(med), schedule: rows(shift), documents: rows(file), availability: mapOf(available), supply: mapOf(supply),
};
export const safeCircle = (data) => shaped(data, CIRCLE);

// A log is never dropped, only the junk in it. Its times are already numbers by now (data/entries.js).
const TEXT = ['type', 'createdBy', 'createdByName', 'note', 'attachmentsOn', 'seizureType', 'clipStatus', 'clipOn', 'photoStatus', 'photoOn',
  'medName', 'dose', 'status', 'slot', 'kind', 'goalId', 'goalTitle', 'result', 'change', 'from', 'to', 'supplyId'];
const LISTS = ['triggers', 'after', 'before', 'helped', 'effects'];
const ENTRY = {
  ...Object.fromEntries([...TEXT.map((k) => [k, text]), ...LISTS.map((k) => [k, texts])]),
  occurredAt: number, createdAt: number, bedtime: number, wakeTime: number, durationSec: number, used: number, attachments: rows(file),
};
export const safeEntry = (entry) => shaped(entry, ENTRY);

// The medication picker's helpers: reading RxTerms strengths, formatting brand and generic
// names, and writing the dose a caregiver picked. Data: NLM RxTerms (see scripts/build-medicines.mjs).
// EVIE never proposes a dose: these only describe the strength and count a person chose.

const KEEP_CAPS = new Set(['XR', 'ER', 'SR', 'CR', 'DR', 'XL', 'ODT', 'HCT', 'HFA', 'LA', 'CD', 'IR', 'PM', 'AM', 'ES', 'EC', 'DS']);
const UNITS = new Set(['MG', 'MCG', 'ML', 'G']);

// "KEPPRA XR" -> "Keppra XR"; "VALTOCO 10 MG DOSE KIT" -> "Valtoco 10 mg Dose Kit".
export function brandCase(s) {
  return s.split(' ').map((w) => {
    const up = w.toUpperCase();
    if (KEEP_CAPS.has(up)) return up;
    if (UNITS.has(up)) return w.toLowerCase();
    if (/\d/.test(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

// RxTerms writes some generics in tall-man lettering ("levETIRAcetam"); EVIE shows them plainly,
// keeping release letters as written on the box ("levetiracetam XR").
export const genericCase = (s) => s.split(' ').map((w) => (KEEP_CAPS.has(w.toUpperCase()) ? w.toUpperCase() : w.toLowerCase())).join(' ');

// "Keppra (levetiracetam)", "levetiracetam (Keppra)", or just "melatonin" with no other name.
export function savedName(entry) {
  return entry.other?.length ? `${entry.name} (${entry.other[0]})` : entry.name;
}

const STRENGTH = /^(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|unt)(?:\/(\d+(?:\.\d+)?)?\s*ml)?(?:\s+(.*))?$/i;

// "500 mg Tab", "500 mg/5ml Sol", "1,000 mg Tab"; anything else ("0.5% Gel", "5-12.5-40 mg Tab") is text only.
export function parseStrength(text) {
  const plain = text.replace(/^\d{1,3}(?:,\d{3})+/, (n) => n.replace(/,/g, ''));
  const m = plain.match(STRENGTH);
  if (!m) return { text, form: '', kind: 'other' };
  const [, amount, unit, per, form = ''] = m;
  const liquid = /\/(\d+(?:\.\d+)?)?\s*ml/i.test(plain);
  return {
    text,
    amount: Number(amount),
    unit: unit.toLowerCase(),
    ...(liquid ? { per: per ? Number(per) : 1, perUnit: 'ml' } : {}),
    form,
    kind: liquid ? 'liquid' : /\b(Tab|Cap)\b/i.test(form) ? 'solid' : 'other',
  };
}

// Float noise trimmed (0.30000000000000004 -> 0.3) without rounding real digits (0.0625 stays);
// with halves, 0.5 -> "½" and 1.5 -> "1½".
export function formatNumber(n, halves = false) {
  if (halves && Number.isInteger(n * 2) && !Number.isInteger(n)) return `${Math.floor(n) || ''}½`;
  return String(Number(n.toPrecision(10)));
}

// The readout under the picker and the text saved as the dose.
export function doseText(strength, { count = 1, ml = 5 } = {}) {
  const { amount, unit, kind } = strength;
  const a = `${formatNumber(amount ?? 0)} ${unit}`;
  if (kind === 'solid') {
    if (count === 1) return { readout: a, saved: a };
    const total = `${formatNumber(amount * count)} ${unit}`;
    const n = formatNumber(count, true);
    const noun = `${/Cap/i.test(strength.form) ? 'capsule' : 'tablet'}${count > 1 ? 's' : ''}`;
    return { readout: `${n} × ${a} = ${total}`, saved: `${total} (${n} × ${a} ${noun})` };
  }
  if (kind === 'liquid') {
    const total = `${formatNumber((ml / strength.per) * amount)} ${unit}`;
    const per = strength.per === 1 ? `${a}/ml` : `${a}/${formatNumber(strength.per)} ml`;
    return { readout: `${formatNumber(ml)} ml = ${total}`, saved: `${total} (${formatNumber(ml)} ml of ${per})` };
  }
  const text = strength.text.toLowerCase();
  return { readout: text, saved: text };
}

// Epilepsy and autism medicines sort first within each group (spec §2).
export const PRIORITY = [
  'levetiracetam', 'valproate', 'divalproex', 'lamotrigine', 'oxcarbazepine', 'carbamazepine', 'lacosamide', 'topiramate',
  'zonisamide', 'clobazam', 'clonazepam', 'diazepam', 'midazolam', 'cannabidiol',
  'risperidone', 'aripiprazole', 'guanfacine', 'clonidine', 'melatonin',
];
const ROUTE_ORDER = ['Oral Pill', 'Oral Liquid', 'Chewable', 'Oral Disintegrating', 'Oral Suspension Tablet'];

// [name, form, isBrand, other, strengths] rows from src/data/medicines.json -> objects.
export function toEntries(json) {
  return json.meds.map(([name, form, isBrand, other, strengths]) => {
    const folded = [fold(name), ...other.map(fold)]; // folded once here, not on every keystroke
    return { name, form, brand: !!isBrand, other, strengths, folded, priority: folded.some((n) => PRIORITY.some((p) => n.includes(p))) ? 0 : 1 };
  });
}

function fold(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

// Groups: name starts with the text, another name starts with it, name contains it, another name contains it.
// Within a group: epilepsy/autism medicines, then the usual routes (pills first), then alphabetical.
export function searchMedicines(entries, query, limit = 8) {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const found = [];
  for (const e of entries) {
    const [name, ...others] = e.folded;
    const group = name.startsWith(q) ? 0
      : others.some((o) => o.startsWith(q)) ? 1
        : name.includes(q) ? 2
          : others.some((o) => o.includes(q)) ? 3 : -1;
    if (group < 0) continue;
    const route = ROUTE_ORDER.indexOf(e.form);
    found.push({ e, key: [group, e.priority, route < 0 ? ROUTE_ORDER.length : route], name });
  }
  found.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || a.name.localeCompare(b.name));
  return found.slice(0, limit).map((f) => f.e);
}

// The list is loaded on first use (a separate hashed file, kept offline by the service worker).
// A failed load is forgotten, so the next try can succeed; until then fields work as plain text.
export let MEDICINE_LIST_VERSION = null;
let loading = null;
export function loadMedicines() {
  loading ||= import('../data/medicines.json')
    .then((m) => {
      MEDICINE_LIST_VERSION = m.default.version;
      return toEntries(m.default);
    })
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}

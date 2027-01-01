import { distance, otherName, parseStrength, pickFor, savedName } from './medicines.js';

// Works out which medicine a label's text names, from the RxTerms list. It only suggests: a person
// confirms every reading, so when anything is unclear it says so (strength: null, or several
// candidates) instead of picking. It never reads how much to take.

const MAX_CANDIDATES = 4;

// Release letters change the medicine, so they have to agree. Labels say ER where RxTerms says XR.
const EXTENDED = new Set(['xr', 'er', 'xl', 'sr', 'cr', 'la', 'cd']);
const DELAYED = new Set(['dr', 'ec']);
const releaseOf = (word) => (EXTENDED.has(word) ? 'extended' : DELAYED.has(word) ? 'delayed' : null);

// Words printed on labels that are also (part of) a product's name.
const LABEL_WORDS = new Set((
  'take one two three four half tablet tablets capsule capsules mouth daily twice every hours hour days day night bedtime morning evening '
  + 'with without food water milk refill refills pharmacy pharmacist prescription generic brand substitute caution federal law prohibits '
  + 'transfer this drug any person other than patient whom prescribed doctor date discard after before store keep from children '
  + 'reach shake well needed pain fever cold cough allergy relief sleep calm focus care health plus complete advanced maximum extra strength '
  + 'original formula adult adults kids infant infants baby gentle natural pure clear fresh first aid total ultra active balance daytime nighttime '
  + 'oral solution suspension liquid syrup drops cream ointment spray injection sodium acid calcium extended delayed release name address phone '
  + 'street road avenue drive mail label warning drowsiness dizziness alcohol driving vehicle machine sunlight quantity supply directions active '
  + 'ingredient ingredients made distributed manufactured professional natures nature family medical center clinic hospital united states'
).split(' '));

// Common inactive ingredients that are also sold on their own. A box lists them under its real medicine.
const INACTIVE = new Set((
  'propylene glycol|polyethylene glycol 400|polysorbate 80|polyvinyl alcohol|povidone|hypromellose|methylcellulose|carboxymethylcellulose|cellulose|'
  + 'glycerin|sorbitol|mannitol|xylitol|dimethicone|simethicone|starch|talc|gelatin|lecithin|triacetin|silicon dioxide|zinc oxide|calcium carbonate|'
  + 'sodium chloride|castor oil|mineral oil|soybean oil|petrolatum|menthol'
).split('|'));
const isInactive = (entry) => entry.name.toLowerCase().split('/').every((part) => INACTIVE.has(part));

// Names printed on labels that the medicine list files under another one.
const ALSO = [[/\bdivalproex\b/g, 'valproate'], [/\bvalproic\s+acid\b/g, 'valproate']];

const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const wordsOf = (s) => fold(s).replace(/\([^)]*\)/g, ' ').match(/[a-z]+|\d+(?:\.\d+)?/g) || [];

// Each listed name's words and release letters, split once: a label is compared with all of them.
const split = new WeakMap();
function partsOf(entry) {
  if (!split.has(entry)) {
    const all = wordsOf(entry.name);
    split.set(entry, { main: all.filter((w) => !releaseOf(w) && w !== 'hr'), release: all.map(releaseOf).find(Boolean) || null });
  }
  return split.get(entry);
}

const slack = (word) => (word.length >= 11 ? 2 : word.length >= 6 ? 1 : 0);

// "Take 2 tablets (1,000 mg total) by mouth" is how much to take, not the strength, which is 500 mg.
// Tome, por and al are for labels printed in Spanish.
const TELLS = /\b(take|give|chew|swallow|dissolve|drink|place|use|dose|exceed|more than|max(imum)?(?! strength)|tome|tomar)\b/i;
const TOLD = /^[\s)\]]*(en )?(total|by mouth|por)\b|^[ )\]]*(orally|daily|once|twice|every|per d(ay|ose)|a day|at (bed|night)|in the (morning|afternoon|evening)|cada|al d[ií]a)/i;

// "1 mg/mI": the l of ml is easily read as an I, a 1 or a |, and a liquid must never pass for a tablet.
const clearUnits = (text) => text.replace(/([\d/]\s*)m[I1|](?![A-Za-z0-9])/g, '$1ml');
// "1 mg/" and then nothing readable: it's per something, so it isn't a tablet's strength. ("5 mg/325 mg" is two.)
const PER_WHAT = /^\s*\/\s*(?:\d*\.?\d+)?\s*(?:$|\n|\?|m(?!c?g\b))/i;
// "Each 5 mL contains 300 mg": a liquid's strength, written the long way. An unreadable number is left unknown.
const EACH_ML = /\b(?:each|cada)[ \t]+([^\s]{1,5}[ \t]*)??m[lL]\b\s*(?:contains?|contiene)\b([^\d\n]*\n?[^\d\n]{0,40})(\d*\.?\d+)\s*(mg|mcg|g|units?)\b/gi;
const perEach = (_, per = '1', between, amount, unit) => `${between}${amount} ${unit}/${/^\d*\.?\d+\s*$/.test(per) ? `${per.trim()} ml` : '?'}`;

// Amounts printed on the label: [{ amount, unit, per, told }], told meaning it's in the directions. A
// number with a loose digit in front of it ("2 5 mg") may have lost its decimal point, so it isn't trusted.
export function strengthsIn(text) {
  const plain = clearUnits(text)
    .replace(/\b\d[\doO]*(?=\s*m?c?g\b)/gi, (n) => n.replace(/o/gi, '0'))
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(EACH_ML, perEach);
  const found = [];
  const re = /(\d+[ \t]+)?(\d*\.?\d+)\s*(mg|mcg|g|units?)\b(?:\s*(?:\/|per)\s*(\d*\.?\d+)?\s*ml\b)?/gi;
  for (const m of plain.matchAll(re)) {
    const [all, loose, amount, unit] = m;
    const before = plain[m.index - 1];
    if (loose || /^0\d/.test(amount) || (before && /[\d.,\-/]/.test(before))) continue; // "05 mg" was 0.5
    const perMl = /ml\b/i.test(all);
    if (!perMl && PER_WHAT.test(plain.slice(m.index + all.length))) continue;
    const line = plain.slice(plain.lastIndexOf('\n', m.index) + 1, m.index);
    found.push({
      amount: Number(amount), unit: unit.toLowerCase().replace(/^units$/, 'unit'), per: perMl ? Number(m[4] || 1) : null,
      told: TELLS.test(line) || TOLD.test(plain.slice(m.index + all.length)),
    });
  }
  return found;
}

const inMcg = ({ amount, unit }) => amount * ({ g: 1e6, mg: 1e3, mcg: 1 }[unit] ?? NaN);
function sameStrength(printed, listed) {
  // A packet of powder is never a tablet, and the other way round.
  if (printed.packet && !printed.per ? !/\b(Pwdr|Granules)\b/i.test(listed.form) : listed.kind === 'other') return false;
  if (!!printed.per !== !!listed.per) return false;
  const [a, b] = [inMcg(printed) / (printed.per || 1), inMcg(listed) / (listed.per || 1)];
  return Math.abs(a - b) <= b * 1e-6;
}

// The directions can't say what the strength is, but they can show it was misread: "take 250 mg" isn't a
// whole or half number of 750 mg tablets.
function agrees(listed, told) {
  return listed.per || told.every((t) => {
    const halves = (inMcg(t) / inMcg(listed)) * 2;
    return t.per || !(Math.round(halves) < 1 || Math.abs(halves - Math.round(halves)) > 1e-6);
  });
}

// The label's release letters. "DR" alone is usually a doctor, so letters only count beside the
// medicine: right after its name or a unit, or right before a strength or the word tablet. ("LA 70401"
// is Louisiana.)
function labelRelease(tokens, nameWords) {
  if (tokens.some((t, i) => (/^(sustained|controlled|prolonged)$/.test(t) || distance('extended', t, 1) <= 1) && /^rel/.test(tokens[i + 1] || ''))) return 'extended';
  if (tokens.some((t) => /^prolong(ee|ada)$/.test(t))) return 'extended'; // the same, in French or Spanish
  if (tokens.some((t, i) => t === 'delayed' && /^rel/.test(tokens[i + 1] || ''))) return 'delayed';
  for (let i = 0; i < tokens.length; i += 1) {
    const kind = releaseOf(tokens[i]);
    if (!kind) continue;
    if (nameWords.has(tokens[i - 1]) || /^(mg|hr|hour|sod|sodium|hcl)$/.test(tokens[i - 1] || '')
      || /^(tab|cap)/.test(tokens[i + 1] || '') || (/^\d/.test(tokens[i + 1] || '') && /^mc?g$/.test(tokens[i + 2] || ''))) return kind;
  }
  return null;
}

// "Vigabatrin for Oral Solution, 500 mg, 1 packet"
const isPacket = (text) => /\b(powder|packets?|granules|for\s+(oral\s+)?(solution|suspension))\b/i.test(text) && !/\b(tabs?|tablets?|caps?|capsules?|sprinkles?)\b/i.test(text);

const formOf = (text) => (/\b(odt|disintegrat\w*)\b/i.test(text) ? 'Oral Disintegrating'
  : /\bchew\w*/i.test(text) ? 'Chewable'
    : /\b(soln?|solution|susp\w*|syrup|liquid|elixir)\b|\/\s*\d*\s*ml\b/i.test(text) ? 'Oral Liquid'
      : /\b(tabs?|tablets?|caps?|capsules?)\b/i.test(text) ? 'Oral Pill' : null);

// The strengths of this medicine that are printed on the label, as indexes into entry.strengths.
function strengthsOn(entry, printed, dosage, tokens) {
  let matches = [...new Set(printed.flatMap((p) => entry.strengths.map((s, i) => (sameStrength(p, parseStrength(s)) ? i : -1)).filter((i) => i >= 0)))];
  // Delayed release is part of the strength in the list ("250 mg DR Tab"), not of the name.
  const isDelayed = (i) => /\b(DR|EC)\b/.test(entry.strengths[i]);
  if (matches.some(isDelayed) && labelRelease(tokens, new Set(wordsOf(entry.name))) === 'delayed') matches = matches.filter(isDelayed);
  // Special versions (a sensor tablet, a PMDD pack) say so on the label.
  const plain = matches.filter((i) => !(entry.strengths[i].match(/\b(sensor|pmdd)\b/gi) || []).some((w) => !tokens.includes(w.toLowerCase())));
  if (plain.length) matches = plain;
  // 500 mg as a tablet and as a capsule: the label's own word settles it, or the person does.
  if (matches.length > 1 && dosage) {
    const same = matches.filter((i) => dosage.test(entry.strengths[i]));
    if (same.length === 1 && new Set(matches.map((i) => parseStrength(entry.strengths[i]).amount)).size === 1) matches = same;
  }
  return matches;
}

// Release letters aside, whether two entries are the same drug: Keppra and levetiracetam XR are.
const plainName = (s) => wordsOf(s).filter((w) => !releaseOf(w)).join(' ');
export function sameDrug(a, b) {
  const names = (e) => [e.name, ...e.other].map(plainName);
  const theirs = names(b);
  return names(a).some((n) => theirs.includes(n));
}

// text: what was read off the photo. Returns the likeliest medicines, best first:
// [{ entry, strength }], strength being the index of the one printed on the label, or null when it
// wasn't read, isn't one this medicine comes in, or more than one is printed.
export function readLabel(entries, text) {
  const tokens = wordsOf(ALSO.reduce((t, [from, to]) => t.replace(from, to), fold(text)));
  // A long name can be read in two pieces ("LEVET IRACETAM"), so each word is also tried with the next.
  const halves = tokens.slice(1).map((t, i) => tokens[i] + t).filter((t) => t.length >= 6 && /^[a-z]+$/.test(t));
  const words = [...new Set([...tokens.filter((t) => t.length >= 4 && /[a-z]/.test(t)), ...halves].filter((t) => !LABEL_WORDS.has(t)))];
  if (!words.length) return [];
  const packet = isPacket(text);
  const amounts = strengthsIn(text).map((a) => ({ ...a, packet }));
  const printed = amounts.filter((a) => !a.told);
  const told = amounts.filter((a) => a.told);
  const form = formOf(clearUnits(text));
  const [tab, cap] = [/\b(tabs?|tablets?)\b/i.test(text), /\b(caps?|capsules?|sprinkles?)\b/i.test(text)];
  const dosage = tab === cap ? null : tab ? /\bTab\b/i : /\bCap\b/i;
  const exact = new Set([...words, ...tokens]);
  const byLength = new Map();
  for (const t of words) byLength.set(t.length, [...(byLength.get(t.length) || []), t]);
  // The word on the label nearest to a listed one: { t, d }, or null. Kept, since many names share words.
  const nearest = new Map();
  const nearestTo = (w) => {
    if (exact.has(w)) return { t: w, d: 0 };
    if (!nearest.has(w)) {
      const max = slack(w);
      let best = null;
      for (let n = w.length - max; max && n <= w.length + max; n += 1) {
        for (const t of byLength.get(n) || []) {
          const d = distance(w, t, max);
          if (d <= max && (!best || d < best.d)) best = { t, d };
        }
      }
      nearest.set(w, best);
    }
    return nearest.get(w);
  };

  const hits = [];
  for (const entry of entries) {
    const { main, release } = partsOf(entry);
    if (!main.some((w) => w.length >= 4 && !LABEL_WORDS.has(w))) continue;
    let off = 0;
    const used = [];
    for (const w of main) {
      const best = nearestTo(w);
      if (!best) { off = -1; break; }
      off += best.d;
      used.push(best.t);
    }
    if (off < 0) continue;
    const matches = strengthsOn(entry, printed, dosage, tokens);
    // A misspelled name alone isn't enough: a person's name can be one letter from a medicine's.
    if (off > 0 && !matches.length && !strengthsOn(entry, told, dosage, tokens).length) continue;
    hits.push({ entry, main, off, used, release, matches });
  }
  if (!hits.length) return [];

  // "FOR KEPPRA" under the name means the bottle holds the generic. On a curved bottle the generic's
  // own name is often cut off, and the brand mustn't take its place.
  // ("FOR" is sometimes read as "F OR", so the two words before it are looked at together.)
  const standsFor = new Set(tokens.filter((t, i) => /(for|of|to)$/.test(`${tokens[i - 2] || ''}${tokens[i - 1] || ''}`)));
  const isStandIn = (h) => h.entry.brand && standsFor.has(h.used[0]);
  for (const h of hits.filter(isStandIn)) {
    for (const entry of entries) {
      if (entry.brand || !h.entry.other.includes(entry.name)) continue;
      const known = hits.find((o) => o.entry === entry);
      if (known && known.off <= h.off) continue;
      if (known) hits.splice(hits.indexOf(known), 1); // it was there as a near miss, its first letter cut off
      hits.push({ entry, ...partsOf(entry), off: h.off, used: h.used, matches: strengthsOn(entry, printed, dosage, tokens) });
    }
  }

  // "CITALOPRAM" can be the end of escitalopram with its start round the side of the bottle. When a longer
  // name comes in the same strength, both are offered and the person says which.
  for (const h of hits.filter((o) => o.off === 0 && !o.entry.brand && o.main.length === 1 && o.main[0].length >= 7)) {
    for (const entry of entries) {
      if (entry.brand || !entry.folded[0].includes(h.main[0])) continue;
      const known = hits.find((o) => o.entry === entry);
      if (known?.off === 0) continue;
      const { main } = partsOf(entry);
      if (main.length !== 1 || main[0] === h.main[0] || !main[0].endsWith(h.main[0])) continue;
      const matches = strengthsOn(entry, printed, dosage, tokens);
      if (known) hits.splice(hits.indexOf(known), 1); // it was there as a near miss
      if (matches.length) hits.push({ entry, ...partsOf(entry), off: 0, used: h.used, matches });
    }
  }

  // Correctly read names beat near misses, unless the near miss is all there is.
  const read = hits.some((h) => h.off === 0) ? hits.filter((h) => h.off === 0) : hits;
  const active = read.filter((h) => !isInactive(h.entry));
  const clean = active.length ? active : read;
  // "hydrocodone acetaminophen" also names acetaminophen; keep only the fuller name.
  const full = clean.filter((h) => !clean.some((o) => o.used.length > h.used.length && h.used.every((w) => o.used.includes(w))));
  const wanted = labelRelease(tokens, new Set(full.flatMap((h) => h.used)));
  const right = wanted ? full.filter((h) => h.release === wanted) : full;
  const pool = right.length ? right : full;

  const score = (h) => h.used.join('').length * 2 - h.off * 6
    + (h.matches.length ? 12 : 0)
    + ((packet && !printed.some((p) => p.per) ? / Powder$/.test(h.entry.form) : form && h.entry.form === form) ? 6 : 0)
    + (h.entry.form.startsWith('Oral') || h.entry.form === 'Chewable' ? 1 : 0)
    - (h.release && !wanted ? 8 : 0) // offered in case its letters weren't read, after the plain one
    - (isStandIn(h) ? 24 : 0);
  // Where the list names no brand for a generic, the one on the label is shown ("GENERIC FOR CONCERTA").
  const asPrinted = (entry) => {
    const brand = !otherName(entry) && hits.find((o) => o.off === 0 && o.entry.brand && o.entry.other.includes(entry.name));
    return brand ? { ...entry, printed: brand.entry.name } : entry;
  };
  const sure = !wanted || right.length > 0 || (wanted === 'delayed' && pool.some((h) => h.matches.some((i) => /\b(DR|EC)\b/.test(h.entry.strengths[i]))));
  const isPill = (h) => h.entry.form === 'Oral Pill';
  const seen = new Set();
  const ranked = pool
    .map((h) => ({ h, s: score(h) }))
    .sort((a, b) => b.s - a.s || a.h.entry.name.localeCompare(b.h.entry.name) || isPill(b.h) - isPill(a.h))
    .filter(({ h }) => {
      // The same product in another form is only worth offering when it comes in the printed strength.
      if (printed.length && !h.matches.length && pool.some((o) => o.matches.length && o.main.join() === h.main.join())) return false;
      const key = `${h.entry.name}|${h.entry.form}`;
      return !seen.has(key) && seen.add(key);
    });
  // A brand with several ingredients ("Donnatal") is always offered, or one of them could pass for the whole medicine.
  const top = ranked.slice(0, MAX_CANDIDATES);
  const brand = ranked.find(({ h }) => h.off === 0 && h.entry.brand && !isStandIn(h));
  if (brand && !top.some(({ h }) => h.entry.name === brand.h.entry.name)) top[MAX_CANDIDATES - 1] = brand;
  return top
    .map(({ h }) => ({ entry: asPrinted(h.entry), strength: sure && h.matches.length === 1 && agrees(parseStrength(h.entry.strengths[h.matches[0]]), told) ? h.matches[0] : null }));
}

// The same drug and the same release: Keppra and levetiracetam, but not levetiracetam XR.
const sameMedicine = (a, b) => !!a && sameDrug(a, b) && partsOf(a).release === partsOf(b).release;

// The medicines this person already has ({ name, dose, from }), with the listed one each name means.
export const recognize = (entries, meds) => meds.map((m) => ({ ...m, entry: readLabel(entries, m.name)[0]?.entry }));

// How many or how much a saved dose is, if this strength could have made it.
function amountIn(entries, { name, dose }, entry, index) {
  const own = pickFor([{ ...entry, strengths: [entry.strengths[index]] }], entry.name, dose);
  if (own?.exact) return own;
  const strength = parseStrength(entry.strengths[index]);
  const listed = strength.kind === 'liquid' && pickFor(entries, name, dose); // 100 mg/ml is also 500 mg/5 ml
  return listed?.exact && sameStrength(strength, parseStrength(listed.entry.strengths[listed.index])) ? listed : null;
}

// What a confirmed label fills in: { name, dose, from, pick }. index: the strength, or null when it isn't
// known. known: from recognize(), most trusted first. When the label is for one of them its own name is
// kept: the schedule matches doses by name, so a bottle of levetiracetam has to log as Keppra if the care
// plan says Keppra, or that dose would still look due. Its dose is kept too, if this strength made it.
// Otherwise how much is left for a person to set (count and ml are ''): it isn't read off the label.
export function fillIn(entries, entry, index, known) {
  const same = known.filter((m) => sameMedicine(m.entry, entry));
  const trusted = same.filter((m) => m.from === same[0].from);
  const usual = trusted.length === 1 && entry.strengths.length && index !== null ? amountIn(entries, trusted[0], entry, index) : null;
  return {
    name: same[0]?.name || savedName(entry),
    dose: usual ? trusted[0].dose : '',
    from: same[0]?.from,
    pick: { entry, index: index ?? 0, count: usual ? usual.count : '', ml: usual ? usual.ml : '' },
  };
}

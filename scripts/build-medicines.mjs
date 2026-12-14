// Builds src/data/medicines.json from NLM's RxTerms release (https://lhncbc.nlm.nih.gov/MOR/RxTerms).
// Run by hand when a new monthly release is out:
//   node scripts/build-medicines.mjs path/to/RxTerms202612.txt "RxTerms 202612"
// Each entry: [name, form (route), isBrand 0|1, other names, strengths as RxTerms text].
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { brandCase, genericCase } from '../src/lib/medicines.js';

const namePart = (displayName) => displayName.slice(0, displayName.lastIndexOf(' (')).trim() || displayName;
const leadingNumber = (s) => {
  const m = s.replace(/^(\d{1,3}(?:,\d{3})+)/, (n) => n.replace(/,/g, '')).match(/^\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : Infinity;
};
// "levetiracetam 500 MG Oral Tablet" -> "levetiracetam"; "{1 (0.1 ML) (diazepam 100 MG/ML ...) } Pack" -> "diazepam".
const genericFromFull = (full) => {
  const m = full.match(/([a-z][a-z\-/ ]*?)\s+\d+(?:\.\d+)?\s*(?:MG|MCG|UNT|ML|%)/i);
  return m ? genericCase(m[1].trim()) : '';
};

export function buildMedicines(text, version) {
  const [header, ...lines] = text.split(/\r?\n/).filter(Boolean);
  const cols = header.split('|');
  const rows = lines
    .map((line) => Object.fromEntries(line.split('|').map((v, i) => [cols[i], v])))
    .filter((r) => !r.SUPPRESS_FOR && !r.IS_RETIRED);

  const byRxcui = new Map(rows.map((r) => [r.RXCUI, r]));
  const entries = new Map(); // DISPLAY_NAME -> { name, form, brand, other:Set, strengths:Set, rxcuis:Set }
  for (const r of rows) {
    const brand = !!r.BRAND_NAME;
    let e = entries.get(r.DISPLAY_NAME);
    if (!e) {
      const raw = namePart(r.DISPLAY_NAME);
      e = { name: brand ? brandCase(raw) : genericCase(raw), form: r.ROUTE, brand, other: new Set(), strengths: new Set(), rxcuis: new Set() };
      entries.set(r.DISPLAY_NAME, e);
    }
    e.rxcuis.add(r.RXCUI);
    if (r.STRENGTH && r.STRENGTH !== 'mixed') e.strengths.add(`${r.STRENGTH} ${r.NEW_DOSE_FORM}`.trim().replace(/\bunt\b/gi, 'units')); // RxTerms abbreviates units
    if (brand) {
      const generic = byRxcui.get(r.GENERIC_RXCUI);
      const g = generic ? genericCase(namePart(generic.DISPLAY_NAME)) : genericFromFull(r.FULL_GENERIC_NAME);
      if (g) e.other.add(g);
    }
  }

  // A generic's other names: up to 3 brands that point at any of its RXCUIs, best known first
  // (most strengths linked to it; ties keep file order), so "levetiracetam (Keppra)", not a rare brand.
  const genericByRxcui = new Map();
  for (const e of entries.values()) if (!e.brand) for (const id of e.rxcuis) genericByRxcui.set(id, e);
  const brandCounts = new Map(); // generic entry -> Map(brand name -> rows)
  for (const r of rows) {
    if (!r.BRAND_NAME) continue;
    const g = genericByRxcui.get(r.GENERIC_RXCUI);
    if (!g) continue;
    const counts = brandCounts.get(g) || brandCounts.set(g, new Map()).get(g);
    const b = brandCase(namePart(r.DISPLAY_NAME));
    counts.set(b, (counts.get(b) || 0) + 1);
  }
  for (const [g, counts] of brandCounts) {
    const ranked = [...counts].map(([b, n], i) => ({ b, n, i })).sort((x, y) => y.n - x.n || x.i - y.i);
    for (const { b } of ranked.slice(0, 3)) g.other.add(b);
  }

  const meds = [...entries.values()].map((e) => [
    e.name, e.form, e.brand ? 1 : 0, [...e.other],
    [...e.strengths].sort((a, b) => leadingNumber(a) - leadingNumber(b) || a.localeCompare(b)),
  ]);
  return { version, meds };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, version] = process.argv.slice(2);
  if (!file || !version) {
    console.error('Usage: node scripts/build-medicines.mjs path/to/RxTermsYYYYMM.txt "RxTerms YYYYMM"');
    process.exit(1);
  }
  const out = buildMedicines(readFileSync(file, 'utf8'), version);
  const json = JSON.stringify(out);
  writeFileSync(new URL('../src/data/medicines.json', import.meta.url), json);
  console.log(`Wrote ${out.meds.length} medicines (${(json.length / 1024).toFixed(0)} KB) to src/data/medicines.json`);
}

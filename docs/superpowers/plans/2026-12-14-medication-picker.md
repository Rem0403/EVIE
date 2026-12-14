# Medication Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let caregivers find a medicine by brand or generic name from NLM's RxTerms list, save it under both names, and enter the dose as a real strength (stepped slider) plus how many.

**Architecture:**
- A Node script turns the RxTerms release into a compact `src/data/medicines.json`, loaded on demand with a dynamic `import()`.
- Pure helpers in `src/lib/medicines.js` parse strengths, format names, search and build dose text.
- Two components (`StrengthSlider`, `MedicinePicker`) replace the plain name and dose inputs in `MedsEditor` and `QuickLog`.
- Nothing new is stored: only the existing `name`/`medName` and `dose` strings.

**Tech Stack:** React 18, Vite 8 (JSON dynamic import, hashed assets), Vitest 5 + Testing Library (jsdom), plain CSS tokens, Node 22 for the build script.

**Spec:** `docs/superpowers/specs/2026-12-14-medication-picker-design.md`

## Global Constraints

- **Never `git commit` or `git push`.** Leave every change uncommitted; the user commits. (Claude Code also denies these commands.)
- **Run tests from `D:\evie`, with a capital D.** In bash, `cd /D/evie`.
- **No new npm dependencies.**
- **No Firestore rules change.** Fill only the existing `name`/`dose` (care plan) and `medName`/`dose` (Quick log entries).
- **Source data:** `RxTerms202612.txt`, version string `"RxTerms 202612"`. It is already downloaded, read-only, at `D:/temp/claude/22876a41d32874fc/8fc22bef-ea6b-42d1-88c4-e788072cfbd7/scratchpad/rxterms-download/RxTerms202612.txt`. It is pipe-separated with a header row.
- **Copy, verbatim:**
  - "Use '…' as typed" (the typed text replaces …)
  - "Other dose"
  - "Use the dose on the prescription label."
  - Readouts: "2 × 500 mg = 1000 mg" and "5 ml = 500 mg"
  - Saved dose: "1000 mg (2 × 500 mg tablets)", "500 mg (5 ml of 500 mg/5 ml)", "10% spray"
- **Saved name:** "Keppra (levetiracetam)" for a picked brand, "levetiracetam (Keppra)" for a picked generic with a brand, "melatonin" for a generic with none.
- **NLM credit, verbatim, on the Privacy page:**
  - "This product uses publicly available data courtesy of the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product."
  - "Medicine list: RxTerms, December 2026. It may not include the newest medicines; you can always type a name."
  - "It is not the intention of NLM to provide specific medical advice, but rather to provide users with information to better understand their health and their medications. NLM urges you to consult with a qualified physician for medical advice."
- **Style:** tokens only (`styles.test.js` enforces this), rem sizes with labels at 0.875rem or larger, 48px targets, no bounce or spring, US English.
- **Never propose a dose.** The count starts at 1, the ml at 5, and the slider at the first (lowest) strength.

**Plan ruling, a small departure from spec §1:** the JSON keeps each strength as its RxTerms text ("500 mg Tab"), and `parseStrength` reads it at runtime instead of the build script storing parsed objects. That means one parser (reused by project C), and a file about a third smaller. The parsed fields are exactly the spec's `{ amount, unit, per, perUnit, form, text }`.

## Review Focus

1. **A medication field used before the list has loaded, or offline on first use:** it must behave as plain text with no error. *Task 5 test:* "works as plain text when the list fails to load".
2. **A care plan with an existing combined name ("Keppra (levetiracetam)") opened for editing:** it must show as-is, with no picker and no doubled names. *Task 6 test:* "keeps an existing saved name untouched".
3. **Long combination names at 320px** (e.g. "amlodipine/hydrochlorothiazide/olmesartan"): suggestions wrap and nothing scrolls sideways. *Task 6, browser check step.*
4. **Fractions and tiny strengths** (½ × 0.125 mg): no float noise like 0.0625000001. *Task 1 test:* "formats ½ tablets and small strengths without rounding noise".
5. **The 1,000 mg comma format** must parse as 1000, not 1. *Task 1 test:* "reads thousands separators".

---

### Task 1: Strength parsing, names and dose text

**Files:**
- Create: `src/lib/medicines.js`
- Test: `src/lib/medicines.test.js`

**Interfaces:**
- Produces:
  - `parseStrength(text: string) -> { text, amount?: number, unit?: string, per?: number, perUnit?: 'ml', form: string, kind: 'solid'|'liquid'|'other' }`
  - `brandCase(s: string) -> string`
  - `genericCase(s: string) -> string`
  - `savedName(entry: { name, brand: boolean, other: string[] }) -> string`
  - `doseText(strength, { count = 1, ml = 5 } = {}) -> { readout: string, saved: string }`
  - `formatNumber(n: number) -> string` (½ → "½", 1.5 → "1½" only when `halves` is true; otherwise up to 3 decimals with trailing zeros trimmed)

- [ ] **Step 1: Write the failing tests**
```js
import { describe, expect, it } from 'vitest';
import { brandCase, doseText, genericCase, parseStrength, savedName } from './medicines.js';

describe('parseStrength', () => {
  it('reads tablets and capsules as solids', () => {
    expect(parseStrength('500 mg Tab')).toMatchObject({ amount: 500, unit: 'mg', form: 'Tab', kind: 'solid' });
    expect(parseStrength('750 mg 24 HR XR Cap')).toMatchObject({ amount: 750, form: '24 HR XR Cap', kind: 'solid' });
  });
  it('reads thousands separators', () => {
    expect(parseStrength('1,000 mg Tab').amount).toBe(1000);
  });
  it('reads liquids per ml or per 5 ml', () => {
    expect(parseStrength('500 mg/5ml Sol')).toMatchObject({ amount: 500, unit: 'mg', per: 5, perUnit: 'ml', kind: 'liquid' });
    expect(parseStrength('100 mg/ml Sol')).toMatchObject({ amount: 100, per: 1, kind: 'liquid' });
  });
  it('keeps anything else as text only', () => {
    for (const t of ['0.5% Gel', '10% Spray', '5-12.5-40 mg Tab', 'mixed Pack']) {
      const s = parseStrength(t);
      expect(s, t).toMatchObject({ text: t, kind: 'other' });
      expect(s.amount, t).toBeUndefined();
    }
  });
});

describe('names', () => {
  it('title-cases brands but keeps release suffixes and units readable', () => {
    expect(brandCase('KEPPRA')).toBe('Keppra');
    expect(brandCase('KEPPRA XR')).toBe('Keppra XR');
    expect(brandCase('VALTOCO 10 MG DOSE KIT')).toBe('Valtoco 10 mg Dose Kit');
  });
  it('lowercases generics, undoing tall-man lettering', () => {
    expect(genericCase('levETIRAcetam')).toBe('levetiracetam');
    expect(genericCase('amLODIPine/hydroCHLOROthiazide/Olmesartan')).toBe('amlodipine/hydrochlorothiazide/olmesartan');
  });
  it('saves both names, picked one first', () => {
    expect(savedName({ name: 'Keppra', brand: true, other: ['levetiracetam'] })).toBe('Keppra (levetiracetam)');
    expect(savedName({ name: 'levetiracetam', brand: false, other: ['Keppra', 'Spritam'] })).toBe('levetiracetam (Keppra)');
    expect(savedName({ name: 'melatonin', brand: false, other: [] })).toBe('melatonin');
  });
});

describe('doseText', () => {
  const tab = parseStrength('500 mg Tab');
  it('shows one tablet as just the strength', () => {
    expect(doseText(tab)).toEqual({ readout: '500 mg', saved: '500 mg' });
  });
  it('multiplies tablets', () => {
    expect(doseText(tab, { count: 2 })).toEqual({ readout: '2 × 500 mg = 1000 mg', saved: '1000 mg (2 × 500 mg tablets)' });
    expect(doseText(parseStrength('250 mg Cap'), { count: 3 }).saved).toBe('750 mg (3 × 250 mg capsules)');
  });
  it('formats ½ tablets and small strengths without rounding noise', () => {
    expect(doseText(tab, { count: 0.5 })).toEqual({ readout: '½ × 500 mg = 250 mg', saved: '250 mg (½ × 500 mg tablet)' });
    expect(doseText(parseStrength('0.125 mg Tab'), { count: 0.5 }).saved).toBe('0.063 mg (½ × 0.125 mg tablet)');
    expect(doseText(tab, { count: 1.5 }).readout).toBe('1½ × 500 mg = 750 mg');
  });
  it('turns ml of a liquid into mg', () => {
    expect(doseText(parseStrength('500 mg/5ml Sol'), { ml: 5 })).toEqual({ readout: '5 ml = 500 mg', saved: '500 mg (5 ml of 500 mg/5 ml)' });
    expect(doseText(parseStrength('100 mg/ml Sol'), { ml: 2.5 }).saved).toBe('250 mg (2.5 ml of 100 mg/ml)');
  });
  it('uses the strength text for everything else', () => {
    expect(doseText(parseStrength('10% Spray'))).toEqual({ readout: '10% spray', saved: '10% spray' });
  });
});
```
- [ ] **Step 2: Run the tests and check they fail**

Run: `npx vitest run src/lib/medicines.test.js`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement in `src/lib/medicines.js`**
  - **Parsing:** strip commas from the leading number, then match `/^(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|unt)(?:\/(\d+(?:\.\d+)?)?\s*ml)?\s*(.*)$/i`. A `/ml` part gives `per` (default 1) and `perUnit: 'ml'`, which makes it `liquid`. Otherwise it's `solid` when the form matches `/\b(Tab|Cap)\b/i`, and `other` when there's no match.
  - **`brandCase`:** keep the tokens `XR ER SR CR DR XL ODT HCT HFA LA CD IR PM AM ES EC DS` in capitals. Lowercase `MG MCG ML G`. Keep numbers as they are. Title-case every other word.
  - **`genericCase`:** `toLowerCase()`.
  - **`savedName`:** the name, plus ` (other[0])` when `other` isn't empty.
  - **Dose text:** the noun is "tablet" or "tablets" (or "capsule" or "capsules" when the form has `Cap`): singular when count ≤ 1, plural otherwise. Numbers use up to 3 decimals with trailing zeros trimmed, and halves show as "½"/"1½" in the count only. For "other", the saved and readout text is the strength text in lowercase.

- [ ] **Step 4: Run the tests and check they pass**

Run: `npx vitest run src/lib/medicines.test.js`
Expected: PASS.

### Task 2: Build script and the medicine data file

**Files:**
- Create: `scripts/build-medicines.mjs`
- Create (generated): `src/data/medicines.json`
- Test: `scripts/build-medicines.test.mjs`
- Modify: `README.md` (add a "Medicine list" subsection under "Getting started": how to refresh)

**Interfaces:**
- Consumes: `brandCase` and `genericCase` (Task 1). Import them from `../src/lib/medicines.js`.
- Produces:
  - `buildMedicines(text: string, version: string) -> { version, meds: Array<[name, form, isBrand: 0|1, other: string[], strengths: string[]]> }`
  - The CLI usage is `node scripts/build-medicines.mjs <RxTerms.txt> <version>`, which writes `src/data/medicines.json` (minified).

- [ ] **Step 1: Write the failing test** with a hand-made sample in the real RxTerms column order (`RXCUI|GENERIC_RXCUI|TTY|FULL_NAME|RXN_DOSE_FORM|FULL_GENERIC_NAME|BRAND_NAME|DISPLAY_NAME|ROUTE|NEW_DOSE_FORM|STRENGTH|SUPPRESS_FOR|DISPLAY_NAME_SYNONYM|IS_RETIRED|SXDG_RXCUI|SXDG_TTY|SXDG_NAME|PSN`). Include these rows:
  - generic `levETIRAcetam (Oral Pill)`: 500 mg and 1,000 mg Tab, RXCUIs 311289 and 387003
  - brand `KEPPRA (Oral Pill)`: GENERIC_RXCUI 311289, 500 mg Tab
  - a second brand `SPRITAM (Oral Suspension Tablet)`, linked to a generic RXCUI it shares
  - a row with `SUPPRESS_FOR` set
  - a row with `IS_RETIRED` set
  - a `VALTOCO 10 MG DOSE KIT (Pack)` brand row with STRENGTH `mixed` and ROUTE `Pack`
  - a generic `Melatonin (Chewable)` with no brand

  Assert:
```js
const out = buildMedicines(sample, 'RxTerms 202612');
expect(out.version).toBe('RxTerms 202612');
const byName = Object.fromEntries(out.meds.map((m) => [`${m[0]}|${m[1]}`, m]));
expect(byName['levetiracetam|Oral Pill']).toEqual(['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab', '1,000 mg Tab']]);
expect(byName['Keppra|Oral Pill']).toEqual(['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['500 mg Tab']]);
expect(byName['melatonin|Chewable'][3]).toEqual([]);
expect(out.meds.some((m) => /suppressed|retired/i.test(m[0]))).toBe(false); // name those sample rows so
expect(byName['Valtoco 10 mg Dose Kit|Pack'][4]).toEqual([]); // "mixed" packs carry no strengths
```
  Rules the test pins:
  - **One entry per `DISPLAY_NAME`.**
  - **The name** is the part before ` (`, through `brandCase` or `genericCase`.
  - **`form`** is `ROUTE`.
  - **A brand's `other`** is the `genericCase` name of the generic row whose `RXCUI` equals its `GENERIC_RXCUI`. If there's no such row, use `FULL_GENERIC_NAME` up to its first digit, trimmed.
  - **A generic's `other`** is up to 3 brand names, in first-seen order, from brand rows that point at any of its RXCUIs.
  - **`strengths`** are the unique `STRENGTH + ' ' + NEW_DOSE_FORM` values, sorted by the number they start with (`mixed` and other text last), with `mixed` dropped.

- [ ] **Step 2: Run the test and check it fails**

Run: `npx vitest run scripts/build-medicines.test.mjs`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `buildMedicines` and the CLI.** Run the CLI only when the file is executed directly (`import.meta.url === pathToFileURL(process.argv[1]).href`).

- [ ] **Step 4: Run the test and check it passes.** Then generate the real file:

Run: `node scripts/build-medicines.mjs "D:/temp/claude/22876a41d32874fc/8fc22bef-ea6b-42d1-88c4-e788072cfbd7/scratchpad/rxterms-download/RxTerms202612.txt" "RxTerms 202612"`

Expected: it reports 9,422 entries, and the file is under 1.5 MB. Spot-check that `Keppra|Oral Pill` has 4 strengths.

### Task 3: Search and loading

**Files:**
- Modify: `src/lib/medicines.js`
- Test: `src/lib/medicines.test.js` (unit tests), `src/lib/medicines.data.test.js` (a smoke test on the real JSON)

**Interfaces:**
- Consumes: the JSON shape from Task 2.
- Produces:
  - `toEntries(json) -> Array<{ name, form, brand: boolean, other: string[], strengths: string[] }>`
  - `searchMedicines(entries, query: string, limit = 8) -> entries[]`
  - `loadMedicines() -> Promise<entries[]>` (cached after the first call; rejects if the import fails)
  - `MEDICINE_LIST_VERSION`, read from the JSON on load
  - `PRIORITY: string[]`, exactly the spec §2 list

- [ ] **Step 1: Write the failing tests.** Unit tests, on a 6-entry fixture:
  - Fewer than 2 characters returns `[]`.
  - "kep" puts Keppra first.
  - "levet" finds the generic and, through `other`, Keppra.
  - Names that start with the text rank before names that contain it.
  - Within a group, PRIORITY medicines come first (a fixture "Levothyroxine" ranks after "levetiracetam" for "lev").
  - The tie-break by route order is `Oral Pill, Oral Liquid, Chewable, Oral Disintegrating, Oral Suspension Tablet`, then alphabetical.
  - Results are capped at the limit.
  - Capitals and accents are ignored: "KEPPRA" and "képpra" find Keppra. Normalize with `normalize('NFD').replace(/[\u0300-\u036f]/g, '')` before lowercasing.

  The smoke test on the real JSON: `searchMedicines(entries, 'keppra')[0]` is `{ name: 'Keppra', form: 'Oral Pill' }`; 'diastat' finds `Diastat` with strength `0.5% Gel`; 'melatonin' returns at least 1 result.

- [ ] **Step 2: Run the tests and check they fail.**

Run: `npx vitest run src/lib/medicines.test.js src/lib/medicines.data.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement.** Use `loadMedicines = () => (cache ||= import('../data/medicines.json').then((m) => toEntries(m.default)))`, resetting `cache` to null on rejection so a later focus can retry.

- [ ] **Step 4: Run the tests and check they pass.**

### Task 4: StrengthSlider

**Files:**
- Create: `src/components/StrengthSlider.jsx`
- Modify: `src/styles.css`
- Test: `src/components/StrengthSlider.test.jsx`, `src/styles.test.js`

**Interfaces:**
- Consumes: `parseStrength` (Task 1).
- Produces: `<StrengthSlider strengths={string[]} index={number} onChange={(i) => void} label={string} />`. With one strength it renders text only.

- [ ] **Step 1: Write the failing tests** (`strengths = ['250 mg Tab','500 mg Tab','750 mg Tab','1,000 mg Tab']`):
  - `getByRole('slider', { name: 'Strength for Keppra' })` has `aria-valuetext` "500 mg Tab" when `index=1`.
  - The range input has `min` 0, `max` 3 and `step` 1.
  - Changing it to 3 calls `onChange(3)`.
  - The "Lower strength" and "Higher strength" buttons call `onChange` with index−1 and +1, and are disabled at the ends.
  - Each stop's label is shown, with the selected one marked (`aria-current="true"` on the label).
  - More than 6 stops shows only the first, last and selected labels.
  - One strength renders the text with no slider.

  Styles test: `.strength-slider` rules use rem, the 48px hit area comes from `min-height: var(--tap)` on the input, and there's no transition longer than `var(--dur-press)`.

- [ ] **Step 2: Run the tests and check they fail.**

- [ ] **Step 3: Implement.**
  - Native `<input type="range">` with `aria-valuetext` and `aria-label`.
  - Stop dots and labels in an absolutely positioned row under the track, placed with `left: calc(i / (n-1) * 100%)`.
  - Tokens: `--accent` for the thumb and the selected dot, `--fill` for the track.

- [ ] **Step 4: Run the tests and check they pass.**

### Task 5: MedicinePicker

**Files:**
- Create: `src/components/MedicinePicker.jsx`
- Modify: `src/styles.css`
- Test: `src/components/MedicinePicker.test.jsx`

**Interfaces:**
- Consumes: `loadMedicines`, `searchMedicines`, `savedName`, `parseStrength` and `doseText` (Tasks 1 and 3), and `StrengthSlider` (Task 4).
- Produces: `<MedicinePicker name={string} dose={string} onChange={(patch: { name?, dose? }) => void} idBase={string} />`. It renders the name combobox, suggestions, the dose area when picked, and a plain dose input that's always shown.

- [ ] **Step 1: Write the failing tests.** Mock `../lib/medicines.js` `loadMedicines` to resolve the Task 3 fixture, and keep the rest of the module real.
  - Typing "kep" shows the option "Keppra · Oral Pill · levetiracetam", and the polite live region says "1 suggestion" (or "N suggestions").
  - ArrowDown then Enter picks it: `onChange` receives `{ name: 'Keppra (levetiracetam)', dose: '250 mg' }`, the lowest strength at count 1.
  - The slider and − / + appear. + on "How many" makes `onChange` get `dose: '500 mg (2 × 250 mg tablets)'`.
  - "Use 'Kepler drops' as typed" keeps the typed name and shows no dose area.
  - "Other dose" hides the picker and focuses the plain dose input.
  - "Use the dose on the prescription label." is shown while picking.
  - Escape closes the list.
  - **Works as plain text when the list fails to load:** make `loadMedicines` reject; typing still calls `onChange({ name })`, no suggestions show, and nothing throws.
  - A liquid fixture: picking shows an ml field starting at 5, and the dose is "500 mg (5 ml of 500 mg/5 ml)".

- [ ] **Step 2: Run the tests and check they fail.**

- [ ] **Step 3: Implement.**
  - The combobox follows the ARIA pattern: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, and a `role="listbox"` with `role="option"` rows 48px tall.
  - It starts loading the list on first focus.
  - The picked entry, strength index, count and ml live in local state. Every change calls `onChange` with the new `dose` from `doseText(...).saved`.

- [ ] **Step 4: Run the tests and check they pass.**

### Task 6: Wire in, credit, docs and check

**Files:**
- Modify: `src/components/MedsEditor.jsx` (replace the Medication and Dose labels with `<MedicinePicker idBase={`med-${i}`} name={m.name} dose={m.dose} onChange={(p) => setMed(i, p)} />`)
- Modify: `src/screens/QuickLog.jsx` (the med branch: `<MedicinePicker idBase="quick-med" name={medName} dose={dose} onChange={(p) => { if ('name' in p) setMedName(p.name); if ('dose' in p) setDose(p.dose); }} />`)
- Modify: `src/screens/Privacy.jsx` (a new `<li>` with the three verbatim NLM texts from Global Constraints)
- Modify: `docs/DECISIONS.md` (an entry: "Medicine list: NLM RxTerms bundled in the app", with why, how, the alternatives considered (curated list, live NLM API) and the trade-offs)
- Test: `src/screens/Setup.test.jsx`, `src/screens/QuickLog.test.jsx`, `src/screens/Privacy.test.jsx`, plus a new `src/components/MedsEditor.test.jsx`

- [ ] **Step 1: Write the failing tests.**
  - **Quick log:** searching "kep" and picking saves an entry with `medName: 'Keppra (levetiracetam)'` and `dose: '250 mg'` (mock `loadMedicines` as in Task 5).
  - **MedsEditor:** "keeps an existing saved name untouched". Rendering `meds=[{ name: 'Keppra (levetiracetam)', dose: '1000 mg (2 × 500 mg tablets)', times: ['08:00'] }]` shows both values in their inputs, with no slider and no suggestions until typing.
  - **Privacy:** contains "courtesy of the U.S. National Library of Medicine", "RxTerms, December 2026" and "NLM urges you to consult".
  - **Setup:** the medications step still saves meds typed without picking (existing tests stay green).

- [ ] **Step 2: Run the tests and check they fail.**

- [ ] **Step 3: Implement the wiring, the Privacy item and the DECISIONS entry.**

- [ ] **Step 4: Run the full verification.**

Run: `npx vitest run && npm run build && npm audit --omit=dev --audit-level=moderate`
Expected: everything passes, the build succeeds (the JSON appears as a separate hashed asset in `dist/assets`), and the audit reports 0 vulnerabilities.

- [ ] **Step 5: Browser check on localhost** (demo circle via Playwright, ending the demo even if a step fails).
  - Care plan → medications: Keppra (4 strengths, slider, × 2), Diastat (gel, text only), a levetiracetam liquid (ml), and "Use … as typed".
  - Quick log → Medication: pick and save.
  - At 390px and 320px, light and dark: no sideways overflow, and a long combination name wraps.
  - Measure contrast on the slider track, dots and thumb against the card (3:1 or better).
  - Report the screenshots and the numbers.

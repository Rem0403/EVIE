import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { fillIn, readLabel, recognize, sameDrug, strengthsIn } from './labelReader.js';
import { savedName, toEntries } from './medicines.js';

const LIST = toEntries(JSON.parse(readFileSync('src/data/medicines.json', 'utf8')));
// The best guess as "name strength", with "?" when the strength is left to the person.
const read = (text) => {
  const [best] = readLabel(LIST, text);
  return best ? `${best.entry.name} ${best.strength === null ? '?' : best.entry.strengths[best.strength]}` : null;
};
const AROUND = 'WALGREENS\n123 MAIN ST HAMMOND, LA 70401\nRX 1234567 DR. A PATEL\nSAM TESTER\n';

it.each([
  ['LEVETIRACETAM 500 MG TABLET\nGENERIC FOR KEPPRA', 'levetiracetam 500 mg Tab'],
  ['LEVETIRACETAM ER 750 MG TABLET\nGENERIC FOR KEPPRA XR', 'levetiracetam XR 750 mg 24 HR XR Tab'],
  ['CLONAZEPAM 0.5 MG TABLET', 'clonazepam 0.5 mg Tab'],
  ['DIVALPROEX SOD DR 250 MG TAB\nGENERIC FOR DEPAKOTE', 'valproate 250 mg DR Tab'],
  ['DIVALPROEX SOD ER 500 MG TAB', 'valproate XR 500 mg 24 HR XR Tab'],
  ['VALPROIC ACID 250 MG/5 ML SYRUP', 'valproate 250 mg/5ml Sol'],
  ['OXCARBAZEPINE 300 MG/5 ML SUSP', 'oxcarbazepine 300 mg/5ml Susp'],
  ['LEVETIRACETAM 100 MG/ML SOLN', 'levetiracetam 500 mg/5ml Sol'], // the same concentration
  ['ARIPIPRAZOLE 2 MG TABLET', 'aripiprazole 2 mg Tab'],
  ['KEPPRA 500 mg tablets', 'Keppra 500 mg Tab'],
])('reads %s', (text, want) => {
  expect(read(AROUND + text)).toBe(want);
});

it.each([
  ['CLONAZEPAM 0 5 MG TABLET', 'clonazepam ?'], // a lost decimal point
  ['CLONAZEPAM 05 MG TABLET', 'clonazepam ?'],
  ['LAMOTRIGINE 27 MG TABLET', 'lamotrigine ?'], // not one it comes in
  ['LAMOTRIGINE TABLET', 'lamotrigine ?'],
  ['LEVETIRACETAM 1000 MG TABLET\nKEPPRA 500 MG', 'levetiracetam ?'], // two printed
  ['PREDNISONE 5 MG TABLET', 'prednisone ?'], // plain or DR; "DR. A PATEL" is a doctor
])('leaves the strength to the person: %s', (text, want) => {
  expect(read(AROUND + text)).toBe(want);
});

// "Take 2 tablets (1,000 mg total)" is printed under a 500 mg strength.
it.each([
  'Take 2 tablets (1,000 mg total) by mouth 2 times a day',
  'TAKE 2 TABLETS\n(1,000 MG TOTAL) BY MOUTH',
  'TAKE 2 TABLETS (1,000\nMG TOTAL) BY MOUTH',
  'GIVE 1000 MG EVERY 12 HOURS',
  '1,000 MG TWICE DAILY',
  'MAX 1,000 MG PER DAY',
  'TOME 2 TABLETAS\n(1,000 MG EN TOTAL) POR LA BOCA',
])('never takes a dose in the directions for the strength: %s', (directions) => {
  expect(read(`LEVETIRACETAM ? MG TABLET\n${directions}`)).toBe('levetiracetam ?'); // the strength was smudged
  expect(read(`LEVETIRACETAM 500 MG TABLET\n${directions}`)).toBe('levetiracetam 500 mg Tab');
});

it('asks for the strength when the directions don’t fit it, since one of them was misread', () => {
  expect(read('LEVETIRACETAM 750 MG TABLET\nTAKE 1 TABLET (250 MG TOTAL) BY MOUTH')).toBe('levetiracetam ?');
  expect(read('LEVETIRACETAM 1000 MG TABLET\nTAKE 500 MG')).toBe('levetiracetam 1,000 mg Tab'); // half a tablet
  expect(read('LEVETIRACETAM 100 MG/ML SOLN\nGIVE 2.5 ML (250 MG)')).toBe('levetiracetam 500 mg/5ml Sol');
});

it.each(['TEGRETOL CR 200 MG', 'TEGRETOL 200 MG SUSTAINED-RELEASE TABLET', 'Tégrétol L.P. 200 mg comprimé à libération prolongée'])(
  'knows it’s the long-acting one: %s', (text) => {
    expect(read(text)).toBe('Tegretol XR 200 mg 12 HR XR Tab');
  });

it('isn’t distracted by inactive ingredients, but still reads one sold on its own', () => {
  const box = 'RISPERDAL\n4 mg tablets\nalso contains lactose, povidone, talc and propylene glycol';
  expect(readLabel(LIST, box).map((f) => f.entry.name)).toEqual(['Risperdal']);
  expect(read('SIMETHICONE 125 MG CHEWABLE TABLETS')).toMatch(/^simethicone/);
});

it('offers the generic when a curved bottle hides its name and only “FOR KEPPRA” is left', () => {
  expect(read(`${AROUND}ETIRACETAM 500 MG TABLET\nFOR KEPPRA`)).toBe('levetiracetam 500 mg Tab');
  expect(read(`${AROUND}ONIDINE HCL 0.1 MG TABLET\nFOR CATAPRES`)).toBe('clonidine 0.1 mg Tab');
});

it('names the brand on the label, never a different product', () => {
  const named = (text) => savedName(readLabel(LIST, text)[0].entry);
  expect(named('LEVETIRACETAM ER 750 MG TABLET\nGENERIC FOR KEPPRA XR')).toBe('Levetiracetam XR (Keppra XR)');
  expect(named('METHYLPHENIDATE ER 36 MG TABLET\nGENERIC FOR CONCERTA')).toBe('Methylphenidate XR (Concerta XR)');
  expect(named('METHYLPHENIDATE ER 36 MG TABLET')).toBe('Methylphenidate XR');
  expect(named('CARBAMAZEPINE ER 200 MG TABLET\nGENERIC FOR TEGRETOL XR')).toBe('Carbamazepine XR (Tegretol XR)');
});

it('offers both when a misread name could be two medicines', () => {
  const found = readLabel(LIST, 'PREDNISOONE 5 MG');
  expect(found.map((f) => f.entry.name)).toEqual(expect.arrayContaining(['prednisone', 'prednisolone']));
  expect(found.every((f) => sameDrug(f.entry, found[0].entry))).toBe(false);
});

it.each([
  ['CITALOPRAM 10 MG TABLET', 'escitalopram'],
  ['METHYLPHENIDATE 5 MG TABLET', 'dexmethylphenidate'],
  ['CETIRIZINE 5 MG TABLET', 'levocetirizine'],
])('%s might be the end of %s, so both are offered', (text, longer) => {
  const names = readLabel(LIST, text).map((f) => f.entry.name);
  expect(names).toContain(longer);
  expect(names).toContain(text.split(' ')[0].toLowerCase());
});

it('the full longer name is only that medicine', () => {
  expect(readLabel(LIST, 'ESCITALOPRAM 10 MG TABLET').map((f) => f.entry.name)).not.toContain('citalopram');
});

it('finds nothing in the rest of a label, or in a name one letter from a medicine', () => {
  expect(read(`${AROUND}TAKE ONE TABLET BY MOUTH DAILY WITH FOOD\nMAY CAUSE DROWSINESS`)).toBeNull();
  expect(read('JOHN KEPRA 12 OAK STREET')).toBeNull();
  expect(read('')).toBeNull();
});

it('knows a brand, its generic and their long-acting versions are the same drug', () => {
  const named = (n) => LIST.find((e) => e.name === n);
  expect(sameDrug(named('Keppra'), named('levetiracetam XR'))).toBe(true);
  expect(sameDrug(named('clonidine'), named('clonazepam'))).toBe(false);
});

it('reads strengths, not dates, phone numbers or numbers missing a decimal point', () => {
  expect(strengthsIn('1,000 mg 5O mg 300 MG/5 ML')).toEqual([
    { amount: 1000, unit: 'mg', per: null, told: false }, { amount: 50, unit: 'mg', per: null, told: false },
    { amount: 300, unit: 'mg', per: 5, told: false }]);
  expect(strengthsIn('12/20/2026 985-555-0142 2 5 mg 025 mg ? mg')).toEqual([]);
});

// What saying yes to a label fills in, for someone who already takes `meds`.
const fill = (text, meds) => {
  const [{ entry, strength }] = readLabel(LIST, text);
  const { name, dose, pick } = fillIn(LIST, entry, strength, recognize(LIST, meds));
  return { name, dose, count: pick.count, ml: pick.ml };
};
const plan = (name, dose) => ({ name, dose, from: 'plan' });

// Through the camera, a wide label's first letters fall outside the frame.
it('knows the tablet when its first letter is cut off, and doesn’t offer the liquid instead', () => {
  expect(read('LOBAZAM 10 MG TABLET\nNERIC FOR ONFI\nKE 1 TABLET BY MOUTH TWICE DAILY')).toBe('clobazam 10 mg Tab');
  expect(read('EVETIRACETAM 500 MG TABLET\nNERIC FOR KEPPRA\nAKE 1 TABLET BY MOUTH TWICE DAILY')).toBe('levetiracetam 500 mg Tab');
});

// Seen on a real box, 2027-01-01: the l of ml was read as a capital I, and the liquid came out as a 1 mg tablet.
it('never takes a liquid for a tablet, however the ml was read', () => {
  for (const ml of ['ml', 'mL', 'mI', 'm1', 'm|']) {
    expect(read(`60 ml\nRISPERIDONE\n1 mg/${ml}`)).toBe('risperidone 1 mg/ml Sol');
    expect(read(`OXCARBAZEPINE 300 MG/5 ${ml}`)).toBe('oxcarbazepine 300 mg/5ml Susp');
  }
  for (const lost of ['/', '/?', '/ m', '/m?', '/mt', '/5', '/5 m?']) {
    expect(read(`RISPERIDONE\n1 mg${lost}\nORION`)).toBe('risperidone ?');
  }
  expect(strengthsIn('200 mg/300 mg').map((p) => p.amount)).toEqual([200]); // two medicines in one tablet
  expect(strengthsIn('500 mg/tablet').map((p) => p.amount)).toEqual([500]);
});

// Real manufacturer labels, 2027-01-01: the strength is written out, and was taken for a tablet's.
it('reads "each mL contains" as a liquid', () => {
  expect(read('Brivaracetam\nOral Solution\nEach mL contains 10 mg')).toBe('brivaracetam 10 mg/ml Sol');
  expect(read('Oxcarbazepine\nOral Suspension, USP\n? mg/5 mL\nEach 5 mL contains\n300 mg oxcarbazepine, USP')).toBe('oxcarbazepine 300 mg/5ml Susp');
  expect(read('Each mL contains: 5 mg lamotrigine\nLamlique\n(lamotrigine)\nOral Suspension\n5 mg/mL')).toBe('lamotrigine ?'); // not in the list
  expect(read('Oxcarbazepine\nEach ? mL contains 300 mg')).toBe('oxcarbazepine ?');
  expect(strengthsIn('Each tablet contains 10 mg')).toMatchObject([{ amount: 10, per: null }]);
});

it('always offers a brand that was read, not just its ingredients', () => {
  for (const [brand, label] of [['Donnatal', 'Donnatal®\nHyoscyamine Sulfate, USP'], ['Donnatal', 'Donnatal\nPhenobarbital\nHyoscyamine\nElixir'],
    ['Fioricet', 'Fioricet\nButalbital 50 mg\nAcetaminophen 300 mg\nCaffeine 40 mg\nCapsules']])
    expect(readLabel(LIST, label).map((f) => f.entry.name)).toContain(brand);
});

it('takes a plain tablet over one for suspension when the label doesn’t say', () => {
  expect(readLabel(LIST, 'LEVETIRACETAM.\nUSP 250 MG\n120TALETS')[0].entry.form).toBe('Oral Pill');
});

it('only distrusts a loose digit on the same line', () => {
  expect(strengthsIn('M010060-00\n10 mg/mL')).toMatchObject([{ amount: 10, per: 1 }]);
  expect(strengthsIn('2 5 mg')).toEqual([]);
});

it('takes a packet of powder for a powder, never a tablet', () => {
  const [first] = readLabel(LIST, 'Vigabatrin\nfor Oral Solution\n500 mg\n1 Packet');
  expect([first.entry.form, first.entry.strengths[first.strength]]).toEqual(['Oral Solution Powder', '500 mg Pwdr']);
  expect(read('VIGABATRIN 500 MG TABLET')).toBe('vigabatrin 500 mg Tab');
});

it('knows a long-acting label with a letter misread', () => {
  expect(read('Carbamazepine\nexiended-reléase tablets\n200 mg')).toMatch(/^carbamazepine XR /);
});

it('keeps the care plan’s name and dose for the same medicine, so the dose counts for the schedule', () => {
  expect(fill('LEVETIRACETAM 500 MG TABLET', [plan('Keppra', '1000 mg (2 × 500 mg tablets)')]))
    .toEqual({ name: 'Keppra', dose: '1000 mg (2 × 500 mg tablets)', count: 2, ml: '5' });
  expect(fill('DIVALPROEX SOD DR 250 MG TAB', [plan('Depakote', '250 mg')])).toMatchObject({ name: 'Depakote', dose: '250 mg' });
  expect(fill('LEVETIRACETAM 100 MG/ML SOLN', [plan('Keppra', '250 mg (2.5 ml of 100 mg/ml)')])) // listed as 500 mg/5 ml
    .toMatchObject({ name: 'Keppra', dose: '250 mg (2.5 ml of 100 mg/ml)', ml: '2.5' });
});

it.each([
  ['a different strength', [plan('Keppra', '250 mg')]],
  ['a dose it can’t place', [plan('Keppra', 'one in the morning')]],
  ['two doses of it a day', [plan('Keppra', '500 mg'), plan('Keppra', '1000 mg (2 × 500 mg tablets)')]],
])('keeps the name but leaves how many to the person: %s', (_, meds) => {
  expect(fill('LEVETIRACETAM 500 MG TABLET', meds)).toEqual({ name: 'Keppra', dose: '', count: '', ml: '' });
});

it('never takes the long-acting version, or another medicine, for the one in the plan', () => {
  expect(fill('LEVETIRACETAM ER 500 MG TABLET', [plan('Keppra', '500 mg')])).toMatchObject({ dose: '', count: '' });
  expect(fill('LEVETIRACETAM ER 500 MG TABLET', [plan('Keppra', '500 mg')]).name).toMatch(/^Levetiracetam XR/);
  expect(fill('CLONAZEPAM 0.5 MG TABLET', [plan('Keppra', '500 mg')])).toEqual({ name: 'Clonazepam (Klonopin)', dose: '', count: '', ml: '' });
});

it('trusts the care plan over last time', () => {
  const last = { name: 'levetiracetam', dose: '1000 mg (2 × 500 mg tablets)', from: 'last' };
  expect(fill('LEVETIRACETAM 500 MG TABLET', [plan('Keppra', '500 mg'), last])).toMatchObject({ name: 'Keppra', dose: '500 mg', count: 1 });
  expect(fill('LEVETIRACETAM 500 MG TABLET', [last])).toMatchObject({ name: 'levetiracetam', count: 2 });
});

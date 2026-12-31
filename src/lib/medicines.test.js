import { describe, expect, it } from 'vitest';
import MEDICINES from '../data/medicines.json';
import { BRAND, brandCase, capitalName, closeSpellings, doseText, genericCase, NO_BRAND, parseStrength, pickFor, savedName, searchMedicines, sortMedicines, toEntries } from './medicines.js';

describe('parseStrength', () => {
  it('reads tablets and capsules as solids', () => {
    expect(parseStrength('500 mg Tab')).toMatchObject({ amount: 500, unit: 'mg', form: 'Tab', kind: 'solid' });
    expect(parseStrength('750 mg 24 HR XR Cap')).toMatchObject({ amount: 750, form: '24 HR XR Cap', kind: 'solid' });
  });
  it('reads thousands separators', () => {
    expect(parseStrength('1,000 mg Tab').amount).toBe(1000);
  });
  it('reads liquids per ml or per 5 ml', () => {
    expect(parseStrength('500 mg/5ml Sol')).toMatchObject({ amount: 500, unit: 'mg', per: 5, kind: 'liquid' });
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
    expect(genericCase('levETIRAcetam XR')).toBe('levetiracetam XR');
    expect(genericCase('diclofenac sodium EC')).toBe('diclofenac sodium EC');
    expect(savedName({ name: 'Keppra', brand: true, other: ['levetiracetam'] })).toBe('Keppra (Levetiracetam)');
    expect(savedName({ name: 'levetiracetam', brand: false, other: ['Keppra', 'Spritam'] })).toBe('Levetiracetam (Keppra)');
    expect(savedName({ name: 'melatonin', brand: false, other: [] })).toBe('Melatonin');
    // the brand people know, or none when its brands are different products
    expect(savedName({ name: 'carbamazepine', brand: false, other: ['Epitol', 'Tegretol'] })).toBe('Carbamazepine (Tegretol)');
    expect(savedName({ name: 'methylphenidate XR', brand: false, other: ['Metadate XR', 'Aptensio XR'] })).toBe('Methylphenidate XR');
    expect(savedName({ name: 'methylphenidate XR', brand: false, other: ['Quillivant XR'] })).toBe('Methylphenidate XR (Quillivant XR)');
    expect(savedName({ name: 'methylphenidate XR', brand: false, other: ['Metadate XR', 'Aptensio XR'], printed: 'Concerta XR' })).toBe('Methylphenidate XR (Concerta XR)');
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
    // Real digits are kept (0.0625 is on clonazepam labels); only float noise goes.
    expect(doseText(parseStrength('0.125 mg Tab'), { count: 0.5 }).saved).toBe('0.0625 mg (½ × 0.125 mg tablet)');
    expect(doseText(parseStrength('0.0625 mg Tab')).saved).toBe('0.0625 mg');
    expect(doseText(parseStrength('0.1 mg Tab'), { count: 3 }).readout).toBe('3 × 0.1 mg = 0.3 mg');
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

it('sorts the whole list for looking through, with one of each common medicine first', () => {
  const entries = toEntries(MEDICINES);
  const { common, all } = sortMedicines(entries);
  expect(all).toHaveLength(entries.length);
  expect(common).toHaveLength(18);
  expect(common.slice(0, 3).map(savedName)).toEqual(['Levetiracetam (Keppra)', 'Valproate (Depakote)', 'Lamotrigine (Lamictal)']);
  expect(common.find((e) => e.name === 'midazolam').form).toBe('Nasal');
  expect(common.every((e) => e.form !== 'Injectable')).toBe(true);
});

describe('searchMedicines', () => {
  const entries = toEntries({ version: 'test', meds: [
    ['Keppra XR', 'Oral Pill', 1, ['levetiracetam'], ['500 mg 24 HR XR Tab']],
    ['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']],
    ['levetiracetam', 'Oral Liquid', 0, ['Keppra'], ['100 mg/ml Sol']],
    ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab']],
    ['levothyroxine', 'Oral Pill', 0, ['Synthroid'], ['50 mcg Tab']],
    ['clevidipine', 'Injectable', 0, [], ['0.5 mg/ml Injection']],
  ] });
  const names = (list) => list.map((e) => `${e.name} (${e.form})`);

  it('needs at least 2 characters', () => {
    expect(searchMedicines(entries, '')).toEqual([]);
    expect(searchMedicines(entries, 'k')).toEqual([]);
  });
  it('finds a brand by the start of its name', () => {
    expect(names(searchMedicines(entries, 'kep'))).toEqual(['Keppra (Oral Pill)', 'Keppra XR (Oral Pill)', 'levetiracetam (Oral Pill)', 'levetiracetam (Oral Liquid)']);
  });
  it('finds a generic and, through its other name, the brands', () => {
    expect(names(searchMedicines(entries, 'levet'))).toEqual([
      'levetiracetam (Oral Pill)', 'levetiracetam (Oral Liquid)', 'Keppra (Oral Pill)', 'Keppra XR (Oral Pill)',
    ]);
  });
  it('ranks names that start with the text before names that contain it, epilepsy and autism medicines first', () => {
    expect(names(searchMedicines(entries, 'lev'))).toEqual([
      'levetiracetam (Oral Pill)', 'levetiracetam (Oral Liquid)', 'levothyroxine (Oral Pill)',
      'Keppra (Oral Pill)', 'Keppra XR (Oral Pill)', 'clevidipine (Injectable)',
    ]);
  });
  it('stops at the limit', () => {
    expect(searchMedicines(entries, 'lev', 2)).toHaveLength(2);
  });
  it('ignores capitals and accents', () => {
    expect(searchMedicines(entries, 'KÉPPRA')[0].name).toBe('Keppra');
  });
});

describe('the brand shown for a generic', () => {
  it('only makes exceptions for medicines that are listed with several, the shown one among them', () => {
    const several = toEntries(MEDICINES).filter((e) => !e.brand && e.other.length > 1);
    for (const name of [...NO_BRAND, ...Object.keys(BRAND)]) expect(several.map((e) => e.name)).toContain(name);
    for (const e of several.filter((x) => BRAND[x.name])) expect(e.other).toContain(BRAND[e.name]);
  });
});

describe('pickFor', () => {
  const entries = toEntries({ version: 'test', meds: [
    ['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']],
    ['levetiracetam', 'Oral Liquid', 0, ['Keppra'], ['500 mg/5ml Sol']],
    ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab']],
    ['valproate', 'Oral Liquid', 0, [], ['250 mg/5ml Sol']],
  ] });
  it('finds the strength and count a saved dose was made with', () => {
    expect(pickFor(entries, 'Keppra (levetiracetam)', '500 mg')).toMatchObject({ index: 1, count: 1, exact: true });
    expect(pickFor(entries, 'Keppra (levetiracetam)', '375 mg (1½ × 250 mg tablets)')).toMatchObject({ index: 0, count: 1.5, exact: true });
    expect(pickFor(entries, 'levetiracetam (Keppra)', '750 mg (7.5 ml of 500 mg/5 ml)')).toMatchObject({ entry: entries[1], ml: '7.5', exact: true });
  });
  it('says when the dose is one the slider couldn’t have made', () => {
    expect(pickFor(entries, 'Keppra', 'two in the morning')).toMatchObject({ entry: entries[0], exact: false });
    expect(pickFor(entries, 'Vitamin gummies', '1')).toBeNull();
    expect(pickFor(entries, '', '')).toBeNull();
  });
  it('reads back a typed count', () => {
    expect(pickFor(entries, 'Keppra', '125 mg (0.25 × 500 mg tablet)')).toMatchObject({ index: 1, count: 0.25, exact: true });
  });
  it('knows a generic by any brand in its brackets, listed or not', () => {
    for (const brand of ['Keppra', 'Roweepra']) {
      expect(pickFor(entries, `levetiracetam (${brand})`, '500 mg')).toMatchObject({ entry: entries[2], index: 0, exact: true });
    }
  });
  it('finds valproate by the names on the bottle', () => {
    expect(pickFor(entries, 'Divalproex', '')).toMatchObject({ entry: entries[3], exact: false });
    expect(searchMedicines(entries, 'divalp')[0].name).toBe('valproate');
  });
});

it('starts every medicine name with a capital', () => {
  for (const [from, to] of [['tramadol (Ultram)', 'Tramadol (Ultram)'], ['Keppra (levetiracetam XR)', 'Keppra (Levetiracetam XR)'],
    ['metformin/sitagliptin', 'Metformin/Sitagliptin'], ['zinc w/food', 'Zinc w/food'], ['éthosuximide', 'Éthosuximide'], ['pH tablets', 'pH tablets'],
    ['5-HTP', '5-HTP'], ['Keppra', 'Keppra'], ['', '']]) expect(capitalName(from)).toBe(to);
  expect(capitalName(undefined)).toBe('');
});

it('offers close spellings of a name that isn’t listed, nearest first, and nothing for a short or far-off one', () => {
  const list = toEntries({ meds: [['tramadol', 'Oral Pill', 0, ['Ultram'], ['50 mg Tab']], ['tramadol', 'Oral Liquid', 0, [], ['5 mg/ml Sol']],
    ['trazodone', 'Oral Pill', 0, [], ['50 mg Tab']], ['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['500 mg Tab']]] });
  const near = (q) => closeSpellings(list, q).map((e) => `${e.name} ${e.form}`);
  expect(near('tramadore')).toEqual(['tramadol Oral Pill']);
  expect(near('Kepra')).toEqual(['Keppra Oral Pill']);
  expect(near('levetiracitam')).toEqual(['Keppra Oral Pill']);
  expect(near('kep')).toEqual([]);
  expect(near('amoxicillin')).toEqual([]);
});

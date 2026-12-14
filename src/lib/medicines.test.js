import { describe, expect, it } from 'vitest';
import { brandCase, doseText, genericCase, parseStrength, savedName, searchMedicines, toEntries } from './medicines.js';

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
    expect(genericCase('levETIRAcetam XR')).toBe('levetiracetam XR');
    expect(genericCase('diclofenac sodium EC')).toBe('diclofenac sodium EC');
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

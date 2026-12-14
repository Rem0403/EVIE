import { expect, it } from 'vitest';
import { buildMedicines } from './build-medicines.mjs';

const COLS = ['RXCUI', 'GENERIC_RXCUI', 'TTY', 'FULL_NAME', 'RXN_DOSE_FORM', 'FULL_GENERIC_NAME', 'BRAND_NAME', 'DISPLAY_NAME',
  'ROUTE', 'NEW_DOSE_FORM', 'STRENGTH', 'SUPPRESS_FOR', 'DISPLAY_NAME_SYNONYM', 'IS_RETIRED', 'SXDG_RXCUI', 'SXDG_TTY', 'SXDG_NAME', 'PSN'];
const row = (r) => COLS.map((c) => r[c] ?? '').join('|');
const sample = [
  COLS.join('|'),
  row({ RXCUI: '311289', TTY: 'SCD', FULL_GENERIC_NAME: 'levetiracetam 500 MG Oral Tablet', DISPLAY_NAME: 'levETIRAcetam (Oral Pill)', ROUTE: 'Oral Pill', NEW_DOSE_FORM: 'Tab', STRENGTH: '500 mg' }),
  row({ RXCUI: '387003', TTY: 'SCD', FULL_GENERIC_NAME: 'levetiracetam 1000 MG Oral Tablet', DISPLAY_NAME: 'levETIRAcetam (Oral Pill)', ROUTE: 'Oral Pill', NEW_DOSE_FORM: 'Tab', STRENGTH: '1,000 mg' }),
  row({ RXCUI: '261336', GENERIC_RXCUI: '311289', TTY: 'SBD', FULL_GENERIC_NAME: 'levetiracetam 500 MG Oral Tablet', BRAND_NAME: 'KEPPRA', DISPLAY_NAME: 'KEPPRA (Oral Pill)', ROUTE: 'Oral Pill', NEW_DOSE_FORM: 'Tab', STRENGTH: '500 mg' }),
  row({ RXCUI: '1736048', TTY: 'SCD', FULL_GENERIC_NAME: 'levetiracetam 500 MG Tablet for Oral Suspension', DISPLAY_NAME: 'levETIRAcetam (Oral Suspension Tablet)', ROUTE: 'Oral Suspension Tablet', NEW_DOSE_FORM: 'Tab', STRENGTH: '500 mg' }),
  row({ RXCUI: '1736050', GENERIC_RXCUI: '1736048', TTY: 'SBD', FULL_GENERIC_NAME: 'levetiracetam 500 MG Tablet for Oral Suspension', BRAND_NAME: 'SPRITAM', DISPLAY_NAME: 'SPRITAM (Oral Suspension Tablet)', ROUTE: 'Oral Suspension Tablet', NEW_DOSE_FORM: 'Tab', STRENGTH: '500 mg' }),
  row({ RXCUI: '9001', TTY: 'SCD', DISPLAY_NAME: 'Suppressedol (Oral Pill)', ROUTE: 'Oral Pill', NEW_DOSE_FORM: 'Tab', STRENGTH: '5 mg', SUPPRESS_FOR: 'Y' }),
  row({ RXCUI: '9002', TTY: 'SCD', DISPLAY_NAME: 'Retiredine (Oral Pill)', ROUTE: 'Oral Pill', NEW_DOSE_FORM: 'Tab', STRENGTH: '5 mg', IS_RETIRED: 'Y' }),
  row({ RXCUI: '2272622', GENERIC_RXCUI: '2272621', TTY: 'BPCK', FULL_GENERIC_NAME: '{1 (0.1 ML) (diazepam 100 MG/ML Nasal Spray [Valtoco]) } Pack', BRAND_NAME: 'VALTOCO 10 MG DOSE KIT', DISPLAY_NAME: 'VALTOCO 10 MG DOSE KIT (Pack)', ROUTE: 'Pack', NEW_DOSE_FORM: 'Pack', STRENGTH: 'mixed' }),
  row({ RXCUI: '1100', TTY: 'SCD', FULL_GENERIC_NAME: 'melatonin 3 MG Chewable Tablet', DISPLAY_NAME: 'Melatonin (Chewable)', ROUTE: 'Chewable', NEW_DOSE_FORM: 'Chew Tab', STRENGTH: '3 mg' }),
].join('\n');

it('builds one entry per display name with both names and sorted strengths', () => {
  const out = buildMedicines(sample, 'RxTerms 202612');
  expect(out.version).toBe('RxTerms 202612');
  const byName = Object.fromEntries(out.meds.map((m) => [`${m[0]}|${m[1]}`, m]));
  expect(byName['levetiracetam|Oral Pill']).toEqual(['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab', '1,000 mg Tab']]);
  expect(byName['Keppra|Oral Pill']).toEqual(['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['500 mg Tab']]);
  expect(byName['levetiracetam|Oral Suspension Tablet'][3]).toEqual(['Spritam']);
  expect(byName['Spritam|Oral Suspension Tablet'][3]).toEqual(['levetiracetam']);
  expect(byName['melatonin|Chewable'][3]).toEqual([]);
  expect(byName['Valtoco 10 mg Dose Kit|Pack'][4]).toEqual([]); // "mixed" packs carry no strengths
  expect(byName['Valtoco 10 mg Dose Kit|Pack'][3]).toEqual(['diazepam']); // no generic row: from FULL_GENERIC_NAME
});

it('leaves out suppressed and retired medicines', () => {
  const names = buildMedicines(sample, 'v').meds.map((m) => m[0]);
  expect(names).not.toContain('suppressedol');
  expect(names).not.toContain('retiredine');
  expect(names).toHaveLength(6);
});

it('lists a generic’s best-known brand first: the one with the most strengths, not the first in the file', () => {
  const extra = [
    row({ RXCUI: '5001', TTY: 'SCD', DISPLAY_NAME: 'levETIRAcetam (Oral Liquid)', ROUTE: 'Oral Liquid', NEW_DOSE_FORM: 'Sol', STRENGTH: '100 mg/ml' }),
    row({ RXCUI: '5002', TTY: 'SCD', DISPLAY_NAME: 'levETIRAcetam (Oral Liquid)', ROUTE: 'Oral Liquid', NEW_DOSE_FORM: 'Sol', STRENGTH: '500 mg/5ml' }),
    row({ RXCUI: '5101', GENERIC_RXCUI: '5001', TTY: 'SBD', BRAND_NAME: 'ROWEEPRA', DISPLAY_NAME: 'ROWEEPRA (Oral Liquid)', ROUTE: 'Oral Liquid', NEW_DOSE_FORM: 'Sol', STRENGTH: '100 mg/ml' }),
    row({ RXCUI: '5102', GENERIC_RXCUI: '5001', TTY: 'SBD', BRAND_NAME: 'KEPPRA', DISPLAY_NAME: 'KEPPRA (Oral Liquid)', ROUTE: 'Oral Liquid', NEW_DOSE_FORM: 'Sol', STRENGTH: '100 mg/ml' }),
    row({ RXCUI: '5103', GENERIC_RXCUI: '5002', TTY: 'SBD', BRAND_NAME: 'KEPPRA', DISPLAY_NAME: 'KEPPRA (Oral Liquid)', ROUTE: 'Oral Liquid', NEW_DOSE_FORM: 'Sol', STRENGTH: '500 mg/5ml' }),
  ];
  const out = buildMedicines(`${sample}\n${extra.join('\n')}`, 'v');
  expect(out.meds.find((m) => m[0] === 'levetiracetam' && m[1] === 'Oral Liquid')[3]).toEqual(['Keppra', 'Roweepra']);
});

it('writes RxTerms’ “unt” as “units”', () => {
  const text = [COLS.join('|'),
    row({ RXCUI: '1', TTY: 'SCD', DISPLAY_NAME: 'Heparin (Injectable)', ROUTE: 'Injectable', NEW_DOSE_FORM: 'Injection', STRENGTH: '100 unt/ml' }),
    row({ RXCUI: '2', TTY: 'SCD', DISPLAY_NAME: 'Heparin (Injectable)', ROUTE: 'Injectable', NEW_DOSE_FORM: 'Injection', STRENGTH: '5,000 UNT/ml' }),
    row({ RXCUI: '3', TTY: 'SCD', DISPLAY_NAME: 'Heparin (Injectable)', ROUTE: 'Injectable', NEW_DOSE_FORM: '0.5 UNT Doses Pen Injector 3 ml', STRENGTH: '200 unt/ml' }),
  ].join('\n');
  expect(buildMedicines(text, 'v').meds[0][4]).toEqual(['100 units/ml Injection', '200 units/ml 0.5 units Doses Pen Injector 3 ml', '5,000 units/ml Injection']);
});

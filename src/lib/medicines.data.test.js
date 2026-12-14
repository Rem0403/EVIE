import { expect, it } from 'vitest';
import data from '../data/medicines.json';
import { searchMedicines, toEntries } from './medicines.js';

// A quick check against the real NLM list shipped with the app.
const entries = toEntries(data);

it('holds the December 2026 RxTerms list', () => {
  expect(data.version).toBe('RxTerms 202612');
  expect(entries.length).toBe(9422);
});

it('finds everyday epilepsy medicines by brand and generic name', () => {
  expect(searchMedicines(entries, 'keppra')[0]).toMatchObject({ name: 'Keppra', form: 'Oral Pill' });
  expect(searchMedicines(entries, 'keppra')[0].strengths).toEqual(['250 mg Tab', '500 mg Tab', '750 mg Tab', '1,000 mg Tab']);
  expect(searchMedicines(entries, 'levetiracetam')[0]).toMatchObject({ name: 'levetiracetam', form: 'Oral Pill', other: ['Keppra', 'Roweepra'] });
  expect(searchMedicines(entries, 'diastat').find((e) => e.name === 'Diastat')?.strengths).toContain('0.5% Gel');
  expect(searchMedicines(entries, 'melatonin').length).toBeGreaterThan(0);
});

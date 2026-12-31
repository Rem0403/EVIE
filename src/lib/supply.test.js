import { describe, expect, it } from 'vitest';
import { cleanSupply, doseCount, doseUse, givesBack, supplyText } from './supply.js';

const at = new Date(2026, 11, 30, 8).getTime();
const med = { name: 'Keppra (Levetiracetam)', dose: '1000 mg (2 × 500 mg tablets)', times: ['08:00', '20:00'], supplyId: 's1' };
const circle = (supply, meds = [med]) => ({ meds, supply: { s1: { left: 28, each: 2, at, ...supply } } });
const given = (rest) => ({ status: 'given', medName: med.name, dose: med.dose, occurredAt: at + 1000, ...rest });

it.each([
  ['1000 mg (2 × 500 mg tablets)', 2], ['250 mg (½ × 500 mg tablet)', 0.5], ['375 mg (1½ × 250 mg tablets)', 1.5],
  ['500 mg (5 ml of 100 mg/ml)', 5], ['7.5 ml', 7.5], ['250 mg/5 ml', null], ['250 mg / 5 ml', null], ['500 mg', null], ['', null], [undefined, null],
])('reads how many a dose is: %s', (dose, n) => expect(doseCount(dose)).toBe(n));

describe('what a dose takes off', () => {
  it('uses the amount set for one dose, or the one logged this time', () => {
    expect(doseUse(circle(), given(), med)).toEqual({ supplyId: 's1', used: 2 });
    expect(doseUse(circle(), given({ dose: '1500 mg (3 × 500 mg tablets)' }), med).used).toBe(3);
    expect(doseUse(circle(), given({ dose: '750 mg' }), med).used).toBe(2);
    expect(doseUse(circle(), given({ medName: 'Keppra' }))).toEqual({ supplyId: 's1', used: 2 }); // typed, not picked
  });
  it('is nothing for a missed dose, one from before the count, or a medicine that isn’t counted', () => {
    expect(doseUse(circle(), given({ status: 'missed' }), med)).toEqual({});
    expect(doseUse(circle(), given({ occurredAt: at - 1 }), med)).toEqual({});
    expect(doseUse(circle({ left: undefined, refill: '2027-01-04' }), given(), med)).toEqual({});
    expect(doseUse(circle(), given({ medName: 'Zinc' }))).toEqual({});
    expect(doseUse({ meds: [med] }, given(), med)).toEqual({});
  });
  it('doesn’t guess between two counted bottles of one medicine', () => {
    const night = { ...med, times: ['21:00'], supplyId: 's2' };
    const both = { ...circle({}, [med, night]) };
    both.supply.s2 = { left: 9, each: 1, at };
    expect(doseUse(both, given())).toEqual({});
    expect(doseUse(both, given(), night)).toEqual({ supplyId: 's2', used: 1 * 1 });
  });
  it('goes back when the log is deleted, unless it was counted again since', () => {
    const logged = given({ supplyId: 's1', used: 2 });
    expect(givesBack(circle(), logged)).toBe(true);
    expect(givesBack(circle({ at: at + 5000 }), logged)).toBe(false);
    expect(givesBack({ supply: {} }, logged)).toBeFalsy();
    expect(givesBack(circle(), given())).toBeFalsy();
  });
});

it('says what is left, for how long, and when it is low', () => {
  expect(supplyText({ meds: [] }, med, at)).toBeNull();
  expect(supplyText(circle({ left: 60 }), med, at)).toEqual({ left: '60 left · 15 days', refill: '', low: false });
  expect(supplyText(circle({ left: 28, refill: '2027-01-20' }), med, at)).toEqual({ left: '28 left · 7 days', refill: 'Refill Jan 20', low: true });
  expect(supplyText(circle({ left: -2 }), med, at).left).toBe('0 left · 0 days');
  expect(supplyText(circle({ left: undefined, refill: '2027-01-02' }), med, at)).toEqual({ left: '', refill: 'Refill Jan 2', low: true });
  expect(supplyText(circle({ left: 100, each: 5 }), { ...med, dose: '500 mg (5 ml of 100 mg/ml)' }, at).left).toBe('100 ml left · 10 days');
});

it('checks the form, keeping the time to the minute', () => {
  const now = at + 30500;
  expect(cleanSupply({ left: '60', each: '2', refill: '' }, now)).toEqual([{ left: 60, each: 2, at }, null]);
  expect(cleanSupply({ left: '0', each: '1', refill: '2027-01-04' }, now)[0]).toEqual({ left: 0, each: 1, refill: '2027-01-04', at });
  expect(cleanSupply({ left: '', each: '1', refill: '' }, now)).toEqual([null, null]);
  for (const bad of [{ left: '-1', each: '1' }, { left: 'x', each: '1' }, { left: '5', each: '0' }, { left: '5', each: '' }]) {
    expect(cleanSupply({ refill: '', ...bad }, now)[1]).toBeTruthy();
  }
});

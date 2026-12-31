import { describe, expect, it } from 'vitest';
import { effectsSince, medChanges, sideEffectQuestion } from './medChanges.js';
import { detailRows, entryTitle, SIDE_EFFECTS } from './format.js';
import { QUESTION_MAX } from './questions.js';

const med = (name, dose, ...times) => ({ name, dose, times: times.length ? times : ['08:00', '20:00'] });
const at = (day, h = 12) => new Date(2026, 11, day, h).getTime();

describe('medChanges', () => {
  it('finds a new dose, a new time, and both', () => {
    const was = [med('Keppra', '500 mg')];
    expect(medChanges(was, [med('Keppra', '750 mg')])).toEqual([{ medName: 'Keppra', change: 'changed', from: '500 mg', to: '750 mg' }]);
    expect(medChanges(was, [med('Keppra', '500 mg', '07:00', '20:00')]))
      .toEqual([{ medName: 'Keppra', change: 'changed', from: '8:00 AM, 8:00 PM', to: '7:00 AM, 8:00 PM' }]);
    expect(medChanges(was, [med('Keppra', '750 mg', '20:00')]))
      .toEqual([{ medName: 'Keppra', change: 'changed', from: '500 mg at 8:00 AM, 8:00 PM', to: '750 mg at 8:00 PM' }]);
  });
  it('finds medicines started and stopped, and a swap is both', () => {
    expect(medChanges([], [med('Zoloft', '50 mg')])).toEqual([{ medName: 'Zoloft', change: 'started', from: '', to: '50 mg' }]);
    expect(medChanges([med('Keppra', '500 mg')], [med('Briviact', '50 mg')]).map((c) => `${c.change} ${c.medName}`)).toEqual(['started Briviact', 'stopped Keppra']);
    expect(medChanges(undefined, [])).toEqual([]);
  });
  it('ignores spacing, a thousands comma, the order, the way the name is written, and everything but dose and time', () => {
    const same = (a, b) => expect(medChanges(a, b)).toEqual([]);
    same([med('Keppra', '500 mg')], [med('Keppra', '500MG')]);
    same([med('Keppra', '1,000 mg')], [med('Keppra', '1000 mg')]);
    same([med('Keppra', '500 mg')], [med('Keppra (levetiracetam)', '500 mg')]);
    same([med('Keppra', '500 mg'), med('Zoloft', '50 mg')], [med('Zoloft', '50 mg'), med('Keppra', '500 mg')]);
    same([{ ...med('Keppra', '500 mg'), notes: 'a', purpose: 'b' }], [{ ...med('Keppra', '500 mg'), photoId: 'p' }]);
    same([med('Keppra', '500 mg')], [med('Keppra', '500 mg', '08:00'), med('Keppra', '500 mg', '20:00')]); // one row split in two
  });
  it('never takes a decimal comma for a thousands one', () => {
    expect(medChanges([med('A', '1,5 mg')], [med('A', '15 mg')])).toHaveLength(1);
    expect(medChanges([med('A', '0.5 mg')], [med('A', '5 mg')])).toHaveLength(1);
  });
  it('compares a medicine with different doses morning and night as one', () => {
    expect(medChanges([med('Keppra', '500 mg')], [med('Keppra', '500 mg', '08:00'), med('Keppra', '750 mg', '20:00')]))
      .toEqual([{ medName: 'Keppra', change: 'changed', from: '500 mg at 8:00 AM, 8:00 PM', to: '500 mg at 8:00 AM, 750 mg at 8:00 PM' }]);
    // The doses swapped between morning and night.
    expect(medChanges([med('K', '1 mg', '08:00'), med('K', '2 mg', '20:00')], [med('K', '2 mg', '08:00'), med('K', '1 mg', '20:00')])).toHaveLength(1);
  });
  it('says when there was no dose listed, and keeps within the size the rules allow', () => {
    expect(medChanges([med('A', '')], [med('A', '5 mg')])[0]).toMatchObject({ from: 'No dose listed', to: '5 mg' });
    const many = Array.from({ length: 40 }, (_, i) => med('A', `${i} mg`, '08:00'));
    const [c] = medChanges([med('A', '5 mg')], many);
    expect(c.to.length).toBeLessThanOrEqual(300);
  });
});

it('reads well as a title and as details', () => {
  const e = { type: 'medchange', occurredAt: at(5), createdByName: 'Mom', medName: 'Keppra' };
  expect(entryTitle({ ...e, change: 'changed', from: '500 mg', to: '750 mg' })).toBe('Keppra: 500 mg → 750 mg');
  expect(entryTitle({ ...e, change: 'started', from: '', to: '500 mg' })).toBe('Started Keppra · 500 mg');
  expect(entryTitle({ ...e, change: 'stopped', from: '', to: '' })).toBe('Stopped Keppra');
  expect(detailRows({ ...e, change: 'changed', from: '500 mg', to: '750 mg' }).slice(2)).toEqual([['Medication', 'Keppra'], ['Change', 'Changed'], ['From', '500 mg'], ['To', '750 mg']]);
  expect(detailRows({ ...e, change: 'stopped', from: '500 mg', to: '' }).slice(3)).toEqual([['Change', 'Stopped'], ['Dose', '500 mg']]);
  const s = { type: 'sideeffect', occurredAt: at(5), effects: ['sleepy', 'mood'], intensity: 'mild', medName: 'Keppra' };
  expect(entryTitle(s)).toBe('Sleepy or tired, Mood or behavior · mild');
  expect(detailRows(s).slice(2)).toEqual([['Side effect', 'Sleepy or tired, Mood or behavior'], ['Medication', 'Keppra'], ['Intensity', 'Mild']]);
});

it('counts side effects since a change, but not ones logged for another medicine', () => {
  const change = { type: 'medchange', medName: 'Keppra', occurredAt: at(10) };
  const fx = (day, medName) => ({ type: 'sideeffect', occurredAt: at(day), effects: ['sleepy'], medName });
  expect(effectsSince(change, [fx(9), fx(11), fx(12, 'Keppra (levetiracetam)'), fx(13, 'Zoloft'), { type: 'note', occurredAt: at(12) }])).toBe(2);
});

describe('sideEffectQuestion', () => {
  const fx = (day, ...effects) => ({ type: 'sideeffect', occurredAt: at(day), effects });
  it('asks about what was noticed, most often first, without saying what caused it', () => {
    expect(sideEffectQuestion([fx(12, 'mood', 'sleepy'), fx(5, 'sleepy')]))
      .toBe('From Dec 5 to Dec 12 we noticed: sleepy or tired (2 times), mood or behavior. Could this be a side effect of a medicine?');
    expect(sideEffectQuestion([fx(5, 'other')])).toBe('On Dec 5 we noticed: something else. Could this be a side effect of a medicine?');
  });
  it('always fits what a question can hold', () => {
    const all = SIDE_EFFECTS.map(([k]) => k);
    expect(sideEffectQuestion(Array.from({ length: 200 }, (_, i) => fx(1 + (i % 28), ...all))).length).toBeLessThanOrEqual(QUESTION_MAX);
  });
});

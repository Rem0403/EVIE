// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { saveTour, tourState, tourSteps } from './tour.js';

beforeEach(() => localStorage.clear());
const ids = (o) => tourSteps({ circle: { personName: 'Maya', memberIds: ['u0', 'u1'] }, uid: 'u1', involvement: 'family', canHandoff: true, ...o }).map((s) => s.id);

it('asks until answered, then remembers the step or that it’s done', () => {
  expect(tourState()).toBe('ask');
  saveTour(2);
  expect(tourState()).toBe(2);
  saveTour('done');
  expect(tourState()).toBe('done');
});

it('remembers until the app reloads when the phone blocks storage', () => {
  const no = () => { throw new Error('blocked'); };
  vi.stubGlobal('localStorage', { getItem: no, setItem: no });
  try {
    saveTour('done');
    expect(tourState()).toBe('done');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('offers what’s left to set up only to whoever started the circle or helps with care', () => {
  const main = ['seizure', 'emergency', 'log', 'shift', 'timeline'];
  expect(ids({})).toEqual(main);
  expect(ids({ involvement: 'care' })).toEqual([...main, 'meds', 'plan']);
  expect(ids({ uid: 'u0' })).toEqual([...main, 'meds', 'plan']);
  const done = { personName: 'Maya', memberIds: ['u0'], meds: [{}], profile: { contacts: [{}], rescuePlan: 'x' } };
  expect(ids({ uid: 'u0', circle: done })).toEqual([...main, 'invite']);
  expect(ids({ canHandoff: false })).not.toContain('shift');
});

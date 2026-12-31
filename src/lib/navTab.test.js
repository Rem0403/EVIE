import { expect, it } from 'vitest';
import { openFrom, tabOf } from './navTab.js';

const home = { name: 'timeline' };
const walk = (...steps) => steps.reduce((screen, [next, tab]) => openFrom(screen, next, tab), home);

it('keeps More for everything opened from a page in More', () => {
  expect(tabOf(walk([{ name: 'goals' }, 'more']))).toBe('more');
  expect(tabOf(walk([{ name: 'goals' }, 'more'], [{ name: 'goal', id: 'g1' }]))).toBe('more');
  expect(tabOf(walk([{ name: 'goals' }, 'more'], [{ name: 'quick', type: 'goal' }], [{ name: 'goals' }]))).toBe('more');
  expect(tabOf(walk([{ name: 'help' }, 'more'], [{ name: 'reminders' }], [{ name: 'schedule' }]))).toBe('more');
});

it('keeps + for what it opened, even the goals list', () => {
  expect(tabOf(walk([{ name: 'quick', type: 'med' }, 'log']))).toBe('log');
  expect(tabOf(walk([{ name: 'goals' }, 'log'], [{ name: 'goal', id: 'g1' }]))).toBe('log');
});

it('keeps Home or Care summary for pages opened from them', () => {
  expect(tabOf(walk([{ name: 'emergency' }], [{ name: 'careplan' }]))).toBe('home');
  expect(tabOf(walk([{ name: 'summary' }, 'summary'], [{ name: 'detail', id: 'e1' }]))).toBe('summary');
});

it('starts a page over when it’s opened from itself', () => {
  const med = walk([{ name: 'quick', type: 'med' }, 'log']);
  const sleep = openFrom(med, { name: 'quick', type: 'sleep' }, 'log');
  expect(sleep.visit).not.toBe(med.visit);
  expect(openFrom(sleep, { name: 'quick', type: 'sleep' }, 'log').visit).not.toBe(sleep.visit);
});

it('moves with the bar, and Home is always Home', () => {
  expect(tabOf(walk([{ name: 'goals' }, 'more'], [{ name: 'quick', type: 'med' }, 'log']))).toBe('log');
  expect(tabOf(walk([{ name: 'quick', type: 'med' }, 'log'], [{ name: 'timeline' }]))).toBe('home');
  expect(tabOf(walk([{ name: 'goals' }, 'more'], [{ name: 'timeline' }], [{ name: 'emergency' }]))).toBe('home');
  expect(tabOf({ name: 'seizure' })).toBe('home'); // reopened from a saved draft
});

it('keeps the rest of the screen as it was given', () => {
  expect(openFrom(home, { name: 'detail', id: 'e1', back: { name: 'goals' } }, 'more')).toEqual({ name: 'detail', id: 'e1', back: { name: 'goals' }, tab: 'more', visit: 1 });
});

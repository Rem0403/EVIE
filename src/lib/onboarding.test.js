// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { loadOnboarding, saveOnboarding } from './onboarding.js';

beforeEach(() => localStorage.clear());

it('remembers where setup got to, for that circle only', () => {
  expect(loadOnboarding('c1')).toBeNull();
  saveOnboarding({ circleId: 'c1', step: 'team', contacts: [{ name: 'Gran' }] });
  expect(loadOnboarding('c1')).toMatchObject({ step: 'team', contacts: [{ name: 'Gran' }] });
  expect(loadOnboarding('c2')).toBeNull();
  saveOnboarding(null);
  expect(loadOnboarding('c1')).toBeNull();
});

it('ignores anything unreadable', () => {
  localStorage.setItem('evie.onboarding', '{oops');
  expect(loadOnboarding('c1')).toBeNull();
});

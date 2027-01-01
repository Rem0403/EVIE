import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('./entries.js', () => ({ addEntriesBatch: vi.fn(() => Promise.resolve()) }));
vi.mock('./circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('./resources.js', () => ({ addResource: vi.fn() }));
vi.mock('./goals.js', () => ({ addGoal: vi.fn(() => 'g') }));
vi.mock('./questions.js', () => ({ addQuestion: vi.fn() }));

import { seedDemo } from './demo.js';
import { updateCircle } from './circles.js';
import { DEMO_PEOPLE, demoPlan } from '../lib/demoPeople.js';

const me = { uid: 'u1', name: 'You' };
beforeEach(() => vi.clearAllMocks());

it('fills in the care plan of a circle that only has its emergency number, and keeps that number', async () => {
  await seedDemo({ id: 'c1', profile: { emergencyNumber: '999' } }, me);
  const { profile } = updateCircle.mock.calls[0][1];
  expect(profile.emergencyNumber).toBe('999');
  expect(profile.rescuePlan).toMatch(/call 999/);
});

it('leaves a care plan someone has written', async () => {
  await seedDemo({ id: 'c1', profile: { emergencyNumber: '911', allergies: 'Latex' } }, me);
  expect(updateCircle).not.toHaveBeenCalled();
});

it('has no other emergency number left in any sample care plan', () => {
  for (const person of DEMO_PEOPLE) {
    expect(JSON.stringify(demoPlan(person, '112')), person.name).not.toMatch(/911/);
    expect(demoPlan(person, '911').profile).toEqual({ ...person.carePlan.profile, emergencyNumber: '911' });
  }
});

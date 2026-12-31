import { expect, it } from 'vitest';
import { TOUR } from './tour.js';

it('explains each feature in one short line', () => {
  expect(new Set(TOUR.map((s) => s.title)).size).toBe(TOUR.length);
  for (const { title, text } of TOUR) expect(title && text.length <= 80, title).toBe(true);
});

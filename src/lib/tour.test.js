import { expect, it } from 'vitest';
import { spotAround, TOUR } from './tour.js';

it('explains each feature in one short line, and lights up something different each time', () => {
  expect(new Set(TOUR.map((s) => s.title)).size).toBe(TOUR.length);
  expect(new Set(TOUR.map((s) => s.at)).size).toBe(TOUR.length);
  for (const { title, text } of TOUR) expect(title && text.length <= 80, title).toBe(true);
});

const screen = { width: 400, height: 800 };
const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });

it('puts the card above something at the bottom, and under something at the top', () => {
  expect(spotAround(rect(160, 690, 80, 80), 180, screen)).toEqual({
    hole: { left: 154, top: 684, width: 92, height: 92 }, card: { bottom: 128 },
  });
  expect(spotAround(rect(80, 10, 44, 44), 180, screen)).toEqual({
    hole: { left: 74, top: 4, width: 56, height: 56 }, card: { top: 72 },
  });
});

it('lights a part taller than the screen only as far as the card', () => {
  const { hole, card } = spotAround(rect(16, 90, 368, 900), 180, screen);
  expect(hole.top + hole.height).toBe(596);
  expect(card.top + 180).toBeLessThanOrEqual(800);
  expect(hole.left).toBeGreaterThanOrEqual(4);
});

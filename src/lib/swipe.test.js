// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { ownsSideways, swipeDirection, swipeHandlers } from './swipe.js';

test('a clear sideways swipe has a direction', () => {
  expect(swipeDirection(-120, 10)).toBe('left');
  expect(swipeDirection(90, -20)).toBe('right');
});

test('short or mostly up-down moves are not swipes', () => {
  expect(swipeDirection(-40, 0)).toBe(null);
  expect(swipeDirection(100, 80)).toBe(null); // scrolling diagonally
});

test('parts of a screen marked data-owns-swipe keep their sideways swipes', () => {
  document.body.innerHTML = '<div data-owns-swipe><span><b id="inner">3</b></span></div><p id="outside">x</p>';
  expect(ownsSideways(document.getElementById('inner'))).toBe(true); // a day in the calendar
  expect(ownsSideways(document.getElementById('outside'))).toBe(false); // elsewhere on Home
});

test('swipeHandlers calls previous or next using the same swipe rule', () => {
  const prev = vi.fn();
  const next = vi.fn();
  const h = swipeHandlers(prev, next);
  const go = (x1, y1, x2, y2) => {
    h.onTouchStart({ touches: [{ clientX: x1, clientY: y1 }] });
    h.onTouchEnd({ changedTouches: [{ clientX: x2, clientY: y2 }] });
  };
  go(300, 100, 150, 110); // finger left: next
  go(100, 100, 260, 90); // finger right: previous
  go(100, 100, 140, 100); // too short
  go(100, 100, 200, 160); // too diagonal
  expect(next).toHaveBeenCalledTimes(1);
  expect(prev).toHaveBeenCalledTimes(1);
});

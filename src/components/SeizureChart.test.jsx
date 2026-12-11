// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import SeizureChart from './SeizureChart.jsx';

afterEach(cleanup);

const bars = [
  { start: 1, label: 'Sep 1', count: 0 },
  { start: 2, label: 'Sep 2', count: 2 },
  { start: 3, label: 'Sep 3', count: 1 },
];

it('draws one bar per period and reads as one sentence', () => {
  const { container } = render(<SeizureChart bars={bars} days={7} />);
  const img = screen.getByRole('img');
  expect(img.getAttribute('aria-label')).toBe('Seizures per day, last 7 days: 3 in total, most in one day 2 (Sep 2).');
  expect(container.querySelectorAll('.chart-bar')).toHaveLength(2); // zero days get only the baseline
  expect(container.querySelectorAll('.chart-base')).toHaveLength(3);
});

it('labels the highest count and the first, middle and last dates', () => {
  const { container } = render(<SeizureChart bars={bars} days={7} />);
  const texts = [...container.querySelectorAll('text')].map((t) => t.textContent);
  expect(texts).toEqual(expect.arrayContaining(['2', 'Sep 1', 'Sep 2', 'Sep 3']));
});

it('makes taller bars for more seizures', () => {
  const { container } = render(<SeizureChart bars={bars} days={7} />);
  const [two, one] = [...container.querySelectorAll('.chart-bar')].map((r) => Number(r.getAttribute('height')));
  expect(two).toBeGreaterThan(one);
  expect(two).toBeCloseTo(one * 2, 5);
});

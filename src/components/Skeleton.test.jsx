// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Skeleton from './Skeleton.jsx';

afterEach(cleanup);

it('draws the requested number of entry placeholders, hidden from screen readers', () => {
  const { container } = render(<Skeleton kind="entry" count={3} label="Loading the timeline…" />);
  const shapes = container.querySelectorAll('.skeleton');
  expect(shapes).toHaveLength(3);
  shapes.forEach((s) => expect(s.getAttribute('aria-hidden')).toBe('true'));
  expect(container.querySelectorAll('.sk-circle')).toHaveLength(3); // icon spot on each card
});

it('announces one label instead of the shapes', () => {
  render(<Skeleton kind="member" count={2} label="Loading who's in the circle…" />);
  const status = screen.getByRole('status');
  expect(status.getAttribute('aria-busy')).toBe('true');
  expect(status.textContent).toBe("Loading who's in the circle…");
});

it('lays out stats as eight tiles and a chart block', () => {
  const { container } = render(<Skeleton kind="stats" label="Loading" />);
  expect(container.querySelectorAll('.sk-tile')).toHaveLength(8);
  expect(container.querySelector('.sk-chart')).toBeTruthy();
});

it('never animates', () => {
  const { container } = render(<Skeleton kind="entry" count={1} label="Loading" />);
  expect(container.innerHTML).not.toMatch(/animat|shimmer|pulse/);
});

it('stays silent without a label, when visible text already explains the wait', () => {
  const { container } = render(<Skeleton kind="stats" />);
  expect(screen.queryByRole('status')).toBeNull();
  expect(container.querySelector('.sk-stats').getAttribute('aria-hidden')).toBe('true');
});

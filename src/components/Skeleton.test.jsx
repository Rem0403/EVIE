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

it('lays out the care summary as its number card, with the chart, and a short list', () => {
  const { container } = render(<Skeleton kind="stats" label="Loading" />);
  expect(container.querySelectorAll('.card')).toHaveLength(2);
  expect(container.querySelectorAll('.sum-grid > .sk-line')).toHaveLength(6);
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

it('draws home tiles and cards in the real cards\' boxes, untinted and not buttons', () => {
  const { container } = render(<Skeleton kind="tile" count={2} />);
  const tiles = container.querySelectorAll('.tile.skeleton');
  expect(tiles).toHaveLength(2);
  tiles.forEach((t) => expect(t.tagName).toBe('DIV'));
  expect(container.innerHTML).not.toMatch(/tint-/);
  cleanup();
  const cards = render(<Skeleton kind="card" count={2} />).container;
  expect(cards.querySelectorAll('.summary-card.skeleton')).toHaveLength(2);
});

it('adds no wrapper without a label, so the shapes sit straight in a grid', () => {
  const { container } = render(<div className="bento"><Skeleton kind="tile" count={2} /></div>);
  expect([...container.querySelector('.bento').children].every((c) => c.classList.contains('skeleton'))).toBe(true);
});

it('draws list cards with a button spot', () => {
  const { container } = render(<Skeleton kind="item" count={2} label="Loading goals…" />);
  expect(container.querySelectorAll('.sk-item')).toHaveLength(2);
  expect(container.querySelectorAll('.sk-button')).toHaveLength(2);
  expect(screen.getByRole('status').textContent).toBe('Loading goals…');
});

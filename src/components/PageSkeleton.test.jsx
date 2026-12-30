// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import PageSkeleton from './PageSkeleton.jsx';

afterEach(cleanup);

it.each([
  ['timeline', '.bento > .tile.skeleton'],
  ['detail', '.sk-row'],
  ['summary', '.sk-chart'],
  ['people', '.sk-member'],
  ['goals', '.sk-item'],
  ['careplan', '.sk-input'],
  ['privacy', '.sk-field'],
])('draws %s in its own layout, announced once', (page, shape) => {
  const { container } = render(<PageSkeleton page={page} />);
  expect(container.querySelector(shape)).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Loading…');
  container.querySelectorAll('.skeleton').forEach((s) => expect(s.getAttribute('aria-hidden')).toBe('true'));
});

it('has nothing to tap or focus', () => {
  const { container } = render(<PageSkeleton page="timeline" />);
  expect(container.querySelector('button, a, input')).toBeNull();
});

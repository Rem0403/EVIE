// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BottomBar from './BottomBar.jsx';

afterEach(cleanup);

it('names each button, and marks the one that’s on', () => {
  const { container } = render(<BottomBar active="summary" onHome={vi.fn()} onSummary={vi.fn()} onSeizure={vi.fn()} onLog={vi.fn()} onMore={vi.fn()} />);
  expect([...container.querySelectorAll('.nav-name')].map((n) => n.textContent)).toEqual(['Home', 'Summary', 'Log', 'More']);
  expect(container.querySelector('.nav-btn.active .nav-name').textContent).toBe('Summary');
  expect(container.querySelector('nav').dataset.on).toBe('summary'); // where the highlight goes
});

it('starts the seizure timer in one tap, with nothing floating over Home', () => {
  const onSeizure = vi.fn();
  const { container } = render(<BottomBar active="home" onHome={vi.fn()} onSummary={vi.fn()} onSeizure={onSeizure} onLog={vi.fn()} onMore={vi.fn()} />);
  expect(container.querySelector('p')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start seizure timer' }));
  expect(onSeizure).toHaveBeenCalledTimes(1);
});

it('draws each icon in its own parts, and keeps + and ⋯ as they are while their sheet is open', () => {
  const { container } = render(<BottomBar active="home" open="more" onHome={vi.fn()} onSummary={vi.fn()} onSeizure={vi.fn()} onLog={vi.fn()} onMore={vi.fn()} />);
  const count = (part) => container.querySelectorAll(part).length;
  expect(['.nav-home .nav-door', '.nav-summary .nav-bar', '.nav-log .nav-plus', '.nav-more .nav-dot'].map(count)).toEqual([1, 3, 1, 3]);
  expect(container.querySelector('.nav-btn.active').className).toContain('nav-more');
});

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import BottomBar from './BottomBar.jsx';

afterEach(cleanup);
const handlers = () => ({ onHome: vi.fn(), onSummary: vi.fn(), onSeizure: vi.fn(), onLog: vi.fn(), onMore: vi.fn(), onTipClose: vi.fn() });
const TIP = 'Tap Seizure the moment one starts. EVIE times it and walks you through what to note.';

it('shows the tip over the Seizure button, announced without moving focus', () => {
  render(<BottomBar active="home" tip {...handlers()} />);
  const tip = screen.getByRole('status');
  expect(tip.textContent).toContain(TIP);
  expect(document.activeElement).toBe(document.body);
});

it('closes the tip with ×, with Escape, or by tapping Seizure (which still starts the timer)', () => {
  const h = handlers();
  render(<BottomBar active="home" tip {...h} />);
  fireEvent.click(screen.getByRole('button', { name: 'Close tip' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Start seizure timer' }));
  expect(h.onTipClose).toHaveBeenCalledTimes(3);
  expect(h.onSeizure).toHaveBeenCalledTimes(1);
});

it('shows no tip unless asked', () => {
  render(<BottomBar active="home" {...handlers()} />);
  expect(screen.queryByRole('button', { name: 'Close tip' })).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('');
});

it('fills a live region that was already there, so screen readers announce the tip', () => {
  const h = handlers();
  const { rerender } = render(<BottomBar active="home" {...h} />);
  const region = screen.getByRole('status');
  rerender(<BottomBar active="home" tip {...h} />);
  expect(screen.getByRole('status')).toBe(region);
  expect(region.textContent).toBe(TIP);
});

it('leaves the tip alone when Escape is closing a sheet on top of it', () => {
  const h = handlers();
  render(<><div className="sheet-backdrop" /><BottomBar active="home" tip {...h} /></>);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(h.onTipClose).not.toHaveBeenCalled();
});

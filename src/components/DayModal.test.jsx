// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import DayModal from './DayModal.jsx';

const day = new Date(2026, 11, 4).getTime();
const entries = [
  { id: 'a', type: 'note', occurredAt: new Date(2026, 11, 4, 9).getTime(), note: 'Morning note', createdByName: 'Mom' },
  { id: 'b', type: 'seizure', occurredAt: new Date(2026, 11, 4, 7).getTime(), durationSec: 40, createdByName: 'Dad' },
];

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.style.overflow = '';
});

it('opens as a labelled dialog with that day’s cards', () => {
  render(<DayModal day={day} entries={entries} onClose={vi.fn()} onOpen={vi.fn()} />);
  const dialog = screen.getByRole('dialog', { name: 'Friday, Dec 4 · 2 entries' });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(screen.getByText('Morning note')).toBeTruthy();
  expect(dialog.querySelectorAll('.day-modal-cards > *')).toHaveLength(2);
});

it('closes from the × button after the fold, and gives focus back to the day that opened it', () => {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  opener.focus();
  const onClose = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={onClose} onOpen={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).not.toHaveBeenCalled(); // still folding
  expect(screen.getByRole('dialog').className).toMatch(/closing/);
  act(() => vi.advanceTimersByTime(320));
  expect(onClose).toHaveBeenCalledTimes(1);
  cleanup();
  expect(document.activeElement).toBe(opener);
  opener.remove();
});

it('closes when the dimmed background is tapped, but not when the card is', () => {
  const onClose = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={onClose} onOpen={vi.fn()} />);
  fireEvent.click(screen.getByRole('heading', { name: /Friday, Dec 4/ }));
  act(() => vi.advanceTimersByTime(320));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('dialog'));
  act(() => vi.advanceTimersByTime(320));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('closes on Escape (the dialog’s cancel event) with the same fold', () => {
  const onClose = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={onClose} onOpen={vi.fn()} />);
  const cancel = new Event('cancel', { cancelable: true });
  fireEvent(screen.getByRole('dialog'), cancel);
  expect(cancel.defaultPrevented).toBe(true); // we fold first instead of vanishing
  act(() => vi.advanceTimersByTime(320));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('opens an entry from a card', () => {
  const onOpen = vi.fn();
  const onClose = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={onClose} onOpen={onOpen} />);
  fireEvent.click(screen.getByText('Morning note'));
  expect(onOpen).toHaveBeenCalledWith('a');
});

it('stops the page behind from scrolling while open', () => {
  const { unmount } = render(<DayModal day={day} entries={entries} onClose={vi.fn()} onOpen={vi.fn()} />);
  expect(document.body.style.overflow).toBe('hidden');
  unmount();
  expect(document.body.style.overflow).toBe('');
});

it('says "1 entry" for a single entry', () => {
  render(<DayModal day={day} entries={[entries[0]]} onClose={vi.fn()} onOpen={vi.fn()} />);
  expect(screen.getByRole('dialog', { name: 'Friday, Dec 4 · 1 entry' })).toBeTruthy();
});

it('moves to the previous and next days with arrows, disabled at the ends', () => {
  const onOlder = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={vi.fn()} onOpen={vi.fn()} onOlder={onOlder} onNewer={null} />);
  expect(screen.getByRole('button', { name: 'Next day' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
  expect(onOlder).toHaveBeenCalled();
});

it('moves between days with a sideways swipe on the card', () => {
  const onOlder = vi.fn();
  const onNewer = vi.fn();
  render(<DayModal day={day} entries={entries} onClose={vi.fn()} onOpen={vi.fn()} onOlder={onOlder} onNewer={onNewer} />);
  const panel = screen.getByRole('dialog').querySelector('.day-modal-panel');
  fireEvent.touchStart(panel, { touches: [{ clientX: 300, clientY: 200 }] });
  fireEvent.touchEnd(panel, { changedTouches: [{ clientX: 120, clientY: 210 }] }); // finger left: the next day
  expect(onNewer).toHaveBeenCalledTimes(1);
  fireEvent.touchStart(panel, { touches: [{ clientX: 100, clientY: 200 }] });
  fireEvent.touchEnd(panel, { changedTouches: [{ clientX: 280, clientY: 190 }] }); // finger right: the day before
  expect(onOlder).toHaveBeenCalledTimes(1);
});

it('updates in place when the day changes, keeping the dialog open', () => {
  const later = new Date(2026, 11, 9).getTime();
  const { rerender } = render(<DayModal day={day} entries={entries} onClose={vi.fn()} onOpen={vi.fn()} />);
  const dialog = screen.getByRole('dialog');
  rerender(<DayModal day={later} entries={[{ ...entries[0], id: 'c', occurredAt: later + 3600000, note: 'Later note' }]} onClose={vi.fn()} onOpen={vi.fn()} />);
  expect(screen.getByRole('dialog')).toBe(dialog);
  expect(screen.getByRole('dialog', { name: 'Wednesday, Dec 9 · 1 entry' })).toBeTruthy();
  expect(screen.getByText('Later note')).toBeTruthy();
});

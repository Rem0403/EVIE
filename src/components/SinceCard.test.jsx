// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import SinceCard from './SinceCard.jsx';

afterEach(cleanup);

const lines = [
  { type: 'seizure', text: '2 seizures, the last today at 3:40 PM, logged by Sam' },
  { type: 'med', text: '1 dose marked missed' },
  { type: 'handoff', text: 'Sam took over today at 7:00 AM' },
  { type: 'followUp', text: '1 follow-up came due' },
];

it('lists what’s new; seizures and doses filter the timeline, follow-ups open Support', () => {
  const h = { onFilter: vi.fn(), onSupport: vi.fn(), onDone: vi.fn() };
  render(<SinceCard lines={lines} {...h} />);
  expect(screen.getByRole('heading', { name: 'Since you last looked', level: 2 })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /2 seizures/ }));
  expect(h.onFilter).toHaveBeenCalledWith('seizure');
  fireEvent.click(screen.getByRole('button', { name: /1 dose marked missed/ }));
  expect(h.onFilter).toHaveBeenCalledWith('med');
  expect(screen.queryByRole('button', { name: /took over/ })).toBeNull(); // plain text
  expect(screen.getByText('Sam took over today at 7:00 AM')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /follow-up came due/ }));
  expect(h.onSupport).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(h.onDone).toHaveBeenCalled();
});

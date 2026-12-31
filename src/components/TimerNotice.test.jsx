// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../lib/timerNotice.js', () => ({ noticeState: vi.fn(() => 'off'), turnOnNotice: vi.fn(async () => 'on'), turnOffNotice: vi.fn(() => 'off') }));

import TimerNotice from './TimerNotice.jsx';
import { noticeState, turnOnNotice } from '../lib/timerNotice.js';

afterEach(cleanup);
const row = () => screen.getByRole('switch', { name: /Seizure timer on lock screen/ });

it('turns on and off with a tap', async () => {
  render(<TimerNotice />);
  expect(row().textContent).toBe('Seizure timer on lock screen'); // no explanation under it
  expect(row().getAttribute('aria-checked')).toBe('false');
  fireEvent.click(row());
  await vi.waitFor(() => expect(row().getAttribute('aria-checked')).toBe('true'));
  fireEvent.click(row());
  await vi.waitFor(() => expect(row().getAttribute('aria-checked')).toBe('false'));
});

it('says so when the phone blocks it, or needs EVIE on the home screen', async () => {
  turnOnNotice.mockResolvedValueOnce('blocked');
  render(<TimerNotice />);
  fireEvent.click(row());
  await screen.findByText(/Notifications are blocked/);
  expect(row().disabled).toBe(true);
  cleanup();
  noticeState.mockReturnValueOnce('unsupported');
  render(<TimerNotice />);
  expect(screen.getByText(/add EVIE to your home screen first/)).toBeTruthy();
});

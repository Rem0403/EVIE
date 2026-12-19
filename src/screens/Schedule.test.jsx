// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/entries.js', () => ({ addEntry: vi.fn() }));
vi.mock('../firebase.js', () => ({ googleAccessToken: vi.fn(() => Promise.resolve('tok')) }));
vi.mock('../lib/googleCalendar.js', async (importActual) => ({
  ...(await importActual()),
  sendSchedule: vi.fn(),
  listCalendars: vi.fn(),
  listWeekEvents: vi.fn(),
}));

import Schedule from './Schedule.jsx';
import Handoff from '../components/Handoff.jsx';
import { updateCircle } from '../data/circles.js';
import { googleAccessToken } from '../firebase.js';
import { listCalendars, listWeekEvents, sendSchedule, SEND_SCOPES } from '../lib/googleCalendar.js';

const circle = { id: 'c1', personName: 'Maya', schedule: [{ name: 'Ms. Lee', days: [1, 3], start: '15:00', end: '19:00', note: 'Pickup' }] };

const mon4pm = new Date(2026, 8, 28, 16).getTime(); // a Monday
const tue10am = new Date(2026, 8, 29, 10).getTime();

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('says plainly that it is not a timesheet', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  expect(screen.getByRole('note').textContent).toMatch(/not a timesheet.*electronic visit verification \(EVV\).*Don’t rely on EVIE for hours or pay/);
});

it('shows the week and saves edits', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={tue10am} />);
  expect(screen.getAllByText('Ms. Lee')).toHaveLength(2); // Mon and Wed
  fireEvent.click(screen.getByText('Edit schedule'));
  fireEvent.click(screen.getByText('Fri'));
  fireEvent.click(screen.getByText('Save'));
  expect(updateCircle).toHaveBeenCalledWith('c1', {
    schedule: [{ name: 'Ms. Lee', days: [1, 3, 5], start: '15:00', end: '19:00', note: 'Pickup' }],
  });
});

it('shows who is scheduled now in the handoff banner', () => {
  vi.useFakeTimers({ now: new Date(2026, 8, 28, 16).getTime() }); // Monday 4 PM
  render(<Handoff circle={circle} me={{ uid: 'u1', name: 'Mom' }} entries={[]} now={Date.now()} onSchedule={vi.fn()} />);
  expect(screen.getByText('Scheduled: Ms. Lee until 7:00 PM')).toBeTruthy();
});

it('puts who is on now at the top', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={mon4pm} />);
  expect(screen.getByText('Ms. Lee, until 7:00 PM')).toBeTruthy();
});

it('says when no one is on', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={tue10am} />);
  expect(screen.getByText('No one scheduled right now.')).toBeTruthy();
});

it('says who is next later today', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={new Date(2026, 8, 28, 9).getTime()} />);
  expect(screen.getByText('Next: Ms. Lee, 3:00 PM–7:00 PM')).toBeTruthy();
});

it('starts the week today and marks empty days', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={mon4pm} />);
  const days = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(days[0]).toBe('Today · Monday');
  expect(days[1]).toBe('Tuesday');
  expect(screen.getAllByText('No one scheduled')).toHaveLength(5);
});

it('sends the schedule and says how many shifts went', async () => {
  sendSchedule.mockResolvedValue(1);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  expect(await screen.findByText('Sent 1 shift to Google Calendar.')).toBeTruthy();
  expect(googleAccessToken).toHaveBeenCalledWith(SEND_SCOPES);
  expect(sendSchedule).toHaveBeenCalledWith('tok', circle);
});

it('does nothing when the Google window is closed', async () => {
  googleAccessToken.mockResolvedValueOnce(null);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  await screen.findByText('Send to Google Calendar');
  expect(sendSchedule).not.toHaveBeenCalled();
  expect(screen.queryByText(/Google Calendar\. Try again|Sent /)).toBeNull();
});

it('explains a refused permission', async () => {
  sendSchedule.mockRejectedValue({ status: 403 });
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  expect(await screen.findByText("Google didn't allow access to Calendar.")).toBeTruthy();
});

it('hides Send when there are no shifts', () => {
  render(<Schedule circle={{ ...circle, schedule: [] }} onBack={vi.fn()} />);
  expect(screen.queryByText('Send to Google Calendar')).toBeNull();
  expect(screen.getByText('Import from Google Calendar')).toBeTruthy();
});

it('imports ticked events into the editor without saving', async () => {
  listCalendars.mockResolvedValue([{ id: 'p', summary: 'Me', primary: true }]);
  listWeekEvents.mockResolvedValue([{ summary: 'Dad', status: 'confirmed',
    start: { dateTime: new Date(2026, 11, 15, 9).toISOString() }, end: { dateTime: new Date(2026, 11, 15, 12).toISOString() } }]);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  fireEvent.click(await screen.findByText('Me'));
  fireEvent.click(await screen.findByLabelText(/Dad/));
  fireEvent.click(screen.getByText('Add to schedule'));
  expect(screen.getByDisplayValue('Dad')).toBeTruthy();
  expect(screen.getByDisplayValue('Ms. Lee')).toBeTruthy(); // existing shifts kept
  expect(updateCircle).not.toHaveBeenCalled();
});

it('says when the week has no timed events', async () => {
  listCalendars.mockResolvedValue([{ id: 'p', summary: 'Me', primary: true }]);
  listWeekEvents.mockResolvedValue([]);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  fireEvent.click(await screen.findByText('Me'));
  expect(await screen.findByText('No timed events in the next 7 days.')).toBeTruthy();
});

it('only offers events that can become shifts', async () => {
  listCalendars.mockResolvedValue([{ id: 'p', summary: 'Me', primary: true }]);
  listWeekEvents.mockResolvedValue([{ summary: 'Trip', status: 'confirmed',
    start: { dateTime: new Date(2026, 11, 15, 9).toISOString() }, end: { dateTime: new Date(2026, 11, 17, 9).toISOString() } }]);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  fireEvent.click(await screen.findByText('Me'));
  expect(await screen.findByText('No timed events in the next 7 days.')).toBeTruthy();
  expect(screen.queryByLabelText(/Trip/)).toBeNull();
});

it('shows progress on the button itself, with no separate loading screen', async () => {
  let finish;
  sendSchedule.mockReturnValue(new Promise((r) => { finish = r; }));
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  const button = await screen.findByRole('button', { name: /Sending…/ });
  expect(button.disabled).toBe(true);
  expect(screen.queryByText(/Talking to Google/)).toBeNull();
  finish(2);
  expect(await screen.findByText('Sent 2 shifts to Google Calendar.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Send to Google Calendar/ }).disabled).toBe(false);
});

it('offers a link to Google Calendar after sending', async () => {
  sendSchedule.mockResolvedValue(2);
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  expect(screen.queryByRole('link', { name: /Open Google Calendar/ })).toBeNull();
  fireEvent.click(screen.getByText('Send to Google Calendar'));
  const link = await screen.findByRole('link', { name: /Open Google Calendar/ });
  expect(link.getAttribute('href')).toBe('https://calendar.google.com/');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
});

it('labels the import button while it works', async () => {
  googleAccessToken.mockReturnValueOnce(new Promise(() => {}));
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  fireEvent.click(screen.getByText('Import from Google Calendar'));
  expect(await screen.findByRole('button', { name: /Importing…/ })).toBeTruthy();
});

it('offers reminders from the Google Calendar section', () => {
  const onReminders = vi.fn();
  render(<Schedule circle={circle} onBack={vi.fn()} onReminders={onReminders} />);
  fireEvent.click(screen.getByRole('button', { name: 'Set up reminders' }));
  expect(onReminders).toHaveBeenCalled();
});

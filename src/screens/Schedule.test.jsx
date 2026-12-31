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
import { showToast } from '../lib/toast.js';

const circle = { id: 'c1', personName: 'Maya', schedule: [{ name: 'Ms. Lee', days: [1, 3], start: '15:00', end: '19:00', note: 'Pickup' }] };

const mon4pm = new Date(2026, 8, 28, 16).getTime(); // a Monday
const tue10am = new Date(2026, 8, 29, 10).getTime();

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

vi.mock('../lib/toast.js', () => ({ showToast: vi.fn() }));
const dayButton = (name) => screen.getByRole('button', { name });

it('says plainly that it is not a timesheet', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} />);
  expect(screen.getByRole('note').textContent).toMatch(/Not a timesheet.*Medicaid.*EVV system/);
});

it('shows the month, opens the day you tap and edits just that shift', () => {
  const dad = { name: 'Dad', days: [2], start: '18:00', end: '21:00', note: '' };
  render(<Schedule circle={{ ...circle, schedule: [dad, ...circle.schedule] }} onBack={vi.fn()} now={tue10am} />);
  expect(screen.getByRole('heading', { name: 'September 2026' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Today' })).toBeTruthy();
  expect(dayButton('Tuesday, Sep 29: Dad').getAttribute('aria-pressed')).toBe('true');
  expect(dayButton('Thursday, Sep 17: no one scheduled')).toBeTruthy();
  fireEvent.click(dayButton('Wednesday, Sep 30: Ms. Lee'));
  expect(screen.getByRole('heading', { name: 'Wednesday, Sep 30' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Ms. Lee.*Pickup/ }));
  fireEvent.click(screen.getByText('Fri'));
  fireEvent.click(screen.getByText('Save'));
  expect(updateCircle).toHaveBeenCalledWith('c1', {
    schedule: [dad, { name: 'Ms. Lee', days: [1, 3, 5], start: '15:00', end: '19:00', note: 'Pickup' }],
  });
});

it('adds a shift on the day being looked at', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={tue10am} />);
  fireEvent.click(dayButton('Saturday, Sep 26: no one scheduled'));
  fireEvent.click(screen.getByText('+ Add shift'));
  expect(screen.getByText('Sat').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Give each shift a name.')).toBeTruthy();
  expect(updateCircle).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Who'), { target: { value: 'Grandma' } });
  fireEvent.click(screen.getByText('Save'));
  expect(updateCircle.mock.calls[0][1].schedule).toEqual([circle.schedule[0], { name: 'Grandma', days: [6], start: '08:00', end: '15:00', note: '' }]);
});

it('removes a shift, with an undo', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={mon4pm} />);
  fireEvent.click(screen.getByRole('button', { name: /^Ms. Lee/ }));
  fireEvent.click(screen.getByText('Remove shift'));
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { schedule: [] });
  showToast.mock.lastCall[1]();
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { schedule: circle.schedule });
});

it('turns the months both ways', () => {
  render(<Schedule circle={circle} onBack={vi.fn()} now={tue10am} />);
  fireEvent.click(dayButton('Next month'));
  expect(screen.getByRole('heading', { name: 'October 2026' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Thursday, Oct 1' })).toBeTruthy();
  fireEvent.click(dayButton('Previous month'));
  expect(screen.getByRole('heading', { name: 'Today' })).toBeTruthy();
});

it('shows who stays over from the night before', () => {
  const night = { name: 'Jordan', days: [1], start: '22:00', end: '06:00', note: '' };
  render(<Schedule circle={{ ...circle, schedule: [night] }} onBack={vi.fn()} now={tue10am} />);
  expect(screen.getByText('Until 6:00 AM')).toBeTruthy();
});

it('shows who is scheduled now in the handoff banner', () => {
  vi.useFakeTimers({ now: new Date(2026, 8, 28, 16).getTime() }); // Monday 4 PM
  render(<Handoff circle={circle} me={{ uid: 'u1', name: 'Mom' }} entries={[]} now={Date.now()} />);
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
  expect(updateCircle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save'));
  expect(updateCircle.mock.calls[0][1].schedule.map((s) => s.name)).toEqual(['Ms. Lee', 'Dad']); // existing shifts kept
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

it('shows who is free that day, and starts their shift from it', () => {
  const free = { ...circle, memberIds: ['u1'], availability: { u1: { name: 'Sam', hours: [{ day: 2, start: '09:00', end: '12:00' }] } } };
  render(<Schedule circle={free} me={{ uid: 'u1', name: 'Sam' }} now={tue10am} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add a shift for Sam, 9:00 AM–12:00 PM' }));
  expect(screen.getByLabelText('Who').value).toBe('Sam');
  expect(screen.getByLabelText('From').value).toBe('09:00');
  fireEvent.click(screen.getByText('Cancel'));
  fireEvent.click(screen.getByRole('button', { name: 'My availability' }));
  expect(screen.getByRole('switch', { name: 'Tuesday' }).getAttribute('aria-checked')).toBe('true');
});

// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../firebase.js', () => ({ googleAccessToken: vi.fn(() => Promise.resolve('tok')) }));
vi.mock('../lib/googleCalendar.js', async (importActual) => ({
  ...(await importActual()),
  sendReminders: vi.fn(() => Promise.resolve(3)),
  removeReminders: vi.fn(async (token, id) => localStorage.removeItem(`evie.reminders.${id}`)), // as the real one does
}));

import Reminders from './Reminders.jsx';
import { googleAccessToken } from '../firebase.js';
import { removeReminders, SEND_SCOPES, sendReminders } from '../lib/googleCalendar.js';
import { reminderFingerprint, shiftKey } from '../lib/reminders.js';

const sam = { name: 'Sam', days: [1, 2, 3, 4, 5], start: '07:00', end: '15:00', note: '' };
const mom = { name: 'Mom', days: [6], start: '09:00', end: '17:00', note: '' };
const meds = [{ name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], notes: '' }];
const circle = { id: 'c1', personName: 'Maya', meds, schedule: [sam, mom] };
const me = { uid: 'u1', name: 'Sam' };
const props = { circle, resources: [], me, onBack: vi.fn(), onOpenSchedule: vi.fn() };
const box = (name) => screen.getByRole('checkbox', { name });
const saveSent = (choices, c = circle) => localStorage.setItem('evie.reminders.c1',
  JSON.stringify({ calendarId: 'cal1', fingerprint: reminderFingerprint(c, [], choices), choices }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(cleanup);

it('starts a caregiver on medicine times and their own shift', () => {
  render(<Reminders {...props} involvement="care" />);
  expect(screen.getByRole('heading', { name: 'Reminders', level: 1 })).toBeTruthy();
  expect(box(/Medicine times/).checked).toBe(true);
  expect(box(/Also check 30 minutes later/).checked).toBe(false);
  expect(box(/Support follow-ups/).checked).toBe(false);
  expect(box(/Sam · Mon–Fri · 7:00 AM/).checked).toBe(true);
  expect(box(/Mom · Sat · 9:00 AM/).checked).toBe(false);
});

it('starts family with nothing on, so there’s nothing to send yet', () => {
  render(<Reminders {...props} involvement="family" />);
  expect(box(/Medicine times/).checked).toBe(false);
  expect(screen.getByRole('button', { name: 'Send reminders' }).disabled).toBe(true);
});

it('only offers the check once medicine times are on', () => {
  render(<Reminders {...props} involvement="family" />);
  expect(box(/Also check 30 minutes later/).disabled).toBe(true);
  fireEvent.click(box(/Medicine times/));
  expect(box(/Also check 30 minutes later/).disabled).toBe(false);
  fireEvent.click(box(/Also check 30 minutes later/));
  fireEvent.click(box(/Medicine times/));
  expect(box(/Also check 30 minutes later/).checked).toBe(false); // turned off with it
});

it('says what’s missing when there are no medicines or shifts', () => {
  render(<Reminders {...props} circle={{ ...circle, meds: [], schedule: [] }} involvement="care" />);
  expect(box(/Medicine times/).disabled).toBe(true);
  expect(screen.getByText('No medication schedule yet')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add shifts to the schedule' }));
  expect(props.onOpenSchedule).toHaveBeenCalled();
});

it('sends the chosen reminders through the Google window and says how many', async () => {
  render(<Reminders {...props} involvement="care" />);
  fireEvent.click(box(/Support follow-ups/));
  fireEvent.click(screen.getByRole('button', { name: 'Send reminders' }));
  expect(await screen.findByText('Added 3 reminders to Google Calendar.')).toBeTruthy();
  expect(googleAccessToken).toHaveBeenCalledWith(SEND_SCOPES);
  expect(sendReminders).toHaveBeenCalledWith('tok', circle, [], { meds: true, check: false, followUps: true, shifts: [shiftKey(sam)] });
  expect(screen.getByRole('link', { name: 'Open Google Calendar' }).getAttribute('href')).toBe('https://calendar.google.com/');
});

it('does nothing when the Google window is closed', async () => {
  googleAccessToken.mockResolvedValueOnce(null);
  render(<Reminders {...props} involvement="care" />);
  fireEvent.click(screen.getByRole('button', { name: 'Send reminders' }));
  await screen.findByRole('button', { name: 'Send reminders' });
  expect(sendReminders).not.toHaveBeenCalled();
  expect(screen.queryByText(/Added/)).toBeNull();
});

it('explains when Google refuses', async () => {
  sendReminders.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 403 }));
  render(<Reminders {...props} involvement="care" />);
  fireEvent.click(screen.getByRole('button', { name: 'Send reminders' }));
  expect(await screen.findByText("Google didn't allow access to Calendar.")).toBeTruthy();
});

it('once sent, opens on what was sent, offers Update and Remove', async () => {
  const sent = { meds: true, check: true, followUps: false, shifts: [] };
  saveSent(sent);
  render(<Reminders {...props} involvement="family" />);
  expect(box(/Also check 30 minutes later/).checked).toBe(true); // the saved choices, not the defaults
  expect(screen.queryByText('Your reminders are out of date')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Remove reminders' }));
  expect(await screen.findByText('Reminders removed.')).toBeTruthy();
  expect(removeReminders).toHaveBeenCalledWith('tok', 'c1');
  expect(screen.getByRole('button', { name: 'Send reminders' })).toBeTruthy();
});

it('warns when the reminders are out of date, and updates them with what was sent', async () => {
  const sent = { meds: true, check: false, followUps: false, shifts: [] };
  saveSent(sent, { ...circle, meds: [{ ...meds[0], times: ['09:00'] }] });
  render(<Reminders {...props} involvement="care" />);
  expect(screen.getByText('Your reminders are out of date')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  await screen.findByText('Added 3 reminders to Google Calendar.');
  expect(sendReminders).toHaveBeenCalledWith('tok', circle, [], sent);
});

it('keeps reminding about a picked shift after its time changes, when updating', async () => {
  const sent = { meds: false, check: false, followUps: false, shifts: [shiftKey(sam)] };
  saveSent(sent);
  const moved = { ...sam, start: '07:30' };
  const now = { ...circle, schedule: [moved, mom] };
  render(<Reminders {...props} circle={now} involvement="care" />);
  expect(screen.getByText('Your reminders are out of date')).toBeTruthy();
  expect(box(/Sam · Mon–Fri · 7:30 AM/).checked).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  await screen.findByText(/^Added 3 reminders/);
  expect(sendReminders).toHaveBeenCalledWith('tok', now, [], { ...sent, shifts: [shiftKey(moved)] });
});

it('offers Remove after a send that stopped part-way', () => {
  localStorage.setItem('evie.reminders.c1', JSON.stringify({ calendarId: 'half' }));
  render(<Reminders {...props} involvement="care" />);
  expect(screen.getByRole('button', { name: 'Send reminders' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove reminders' })).toBeTruthy();
});

it('never sends medicine times it shows as off', async () => {
  saveSent({ meds: true, check: true, followUps: true, shifts: [] }, { ...circle, meds: [] });
  render(<Reminders {...props} circle={{ ...circle, meds: [] }} involvement="care" />);
  fireEvent.click(screen.getByRole('button', { name: 'Update reminders' }));
  await screen.findByText(/^Added/);
  expect(sendReminders.mock.calls[0][3]).toMatchObject({ meds: false, check: false, followUps: true });
});

it('says removing failed, not sending', async () => {
  saveSent({ meds: true, check: false, followUps: false, shifts: [] });
  removeReminders.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 500 }));
  render(<Reminders {...props} involvement="care" />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove reminders' }));
  expect(await screen.findByText('Couldn’t remove the reminders. Try again.')).toBeTruthy();
});

it('locks the choices while Google is working', async () => {
  let finish;
  sendReminders.mockImplementationOnce(() => new Promise((r) => { finish = () => r(2); }));
  render(<Reminders {...props} involvement="care" />);
  fireEvent.click(screen.getByRole('button', { name: 'Send reminders' }));
  await screen.findByText('Sending…');
  expect(box(/Medicine times/).matches(':disabled')).toBe(true); // through the fieldset
  finish();
  await screen.findByText(/^Added 2 reminders/);
  expect(box(/Medicine times/).matches(':disabled')).toBe(false);
});

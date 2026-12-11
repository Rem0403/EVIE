// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calendarErrorMessage, eventsToShifts, isShiftEvent, listCalendars, listWeekEvents, sendSchedule, shiftToEvent,
} from './googleCalendar.js';

// Dec 14 2026 is a Monday.
const lee = { name: 'Ms. Lee', days: [1, 3, 5], start: '08:00', end: '15:00', note: 'Pickup' };
const night = { name: 'Grandma', days: [0], start: '22:00', end: '07:00', note: '' };
const local = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const ev = (summary, d, h1, d2, h2, extra = {}) => ({
  summary, status: 'confirmed', start: { dateTime: local(d, h1) }, end: { dateTime: local(d2, h2) }, ...extra,
});

describe('shiftToEvent', () => {
  it('repeats weekly on the shift days, private and silent', () => {
    const e = shiftToEvent(lee, 'America/Chicago', new Date(2026, 11, 14));
    expect(e.recurrence).toEqual(['RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR']);
    expect(e).toMatchObject({ summary: 'Ms. Lee', description: 'Pickup', visibility: 'private', reminders: { useDefault: false } });
    expect(e.start).toEqual({ dateTime: '2026-12-14T08:00:00', timeZone: 'America/Chicago' }); // floating time, no offset
    expect(e.end.dateTime).toBe('2026-12-14T15:00:00');
  });
  it('starts on the first shift day on or after today', () => {
    expect(shiftToEvent(lee, 'UTC', new Date(2026, 11, 15)).start.dateTime).toBe('2026-12-16T08:00:00'); // Tue -> Wed
  });
  it('ends an overnight shift the next day', () => {
    const e = shiftToEvent(night, 'UTC', new Date(2026, 11, 14));
    expect(e.start.dateTime).toBe('2026-12-20T22:00:00');
    expect(e.end.dateTime).toBe('2026-12-21T07:00:00');
  });
  it('crosses a month end', () => {
    expect(shiftToEvent(night, 'UTC', new Date(2026, 11, 28)).end.dateTime).toBe('2027-01-04T07:00:00');
  });
});

describe('isShiftEvent', () => {
  it('accepts exactly the events eventsToShifts can turn into shifts', () => {
    expect(isShiftEvent(ev('Ms. Lee', 14, 8, 14, 15))).toBe(true);
    expect(isShiftEvent(ev('Trip', 14, 8, 16, 8))).toBe(false);
    expect(isShiftEvent(ev('Backwards', 14, 9, 14, 8))).toBe(false);
    expect(isShiftEvent(ev('   ', 14, 8, 14, 9))).toBe(false);
    expect(isShiftEvent(ev('Gone', 14, 8, 14, 9, { status: 'cancelled' }))).toBe(false);
    expect(isShiftEvent({ summary: 'Holiday', start: { date: '2026-12-14' }, end: { date: '2026-12-15' } })).toBe(false);
  });
});

describe('eventsToShifts', () => {
  it('merges same title and times across days', () => {
    expect(eventsToShifts([ev('Ms. Lee', 14, 8, 14, 15), ev('Ms. Lee', 16, 8, 16, 15)]))
      .toEqual([{ name: 'Ms. Lee', days: [1, 3], start: '08:00', end: '15:00', note: '' }]);
  });
  it('keeps an overnight event as an overnight shift', () => {
    expect(eventsToShifts([ev('Grandma', 20, 22, 21, 7)]))
      .toEqual([{ name: 'Grandma', days: [0], start: '22:00', end: '07:00', note: '' }]);
  });
  it('skips all-day, cancelled, over-24h and untitled events', () => {
    expect(eventsToShifts([
      { summary: 'Holiday', status: 'confirmed', start: { date: '2026-12-14' }, end: { date: '2026-12-15' } },
      ev('Gone', 14, 8, 14, 9, { status: 'cancelled' }),
      ev('Trip', 14, 8, 16, 8),
      ev('   ', 14, 8, 14, 9),
    ])).toEqual([]);
  });
  it('trims titles to 60 characters and never imports descriptions', () => {
    const [s] = eventsToShifts([ev(`  ${'x'.repeat(70)}  `, 14, 8, 14, 9, { description: 'secret' })]);
    expect(s.name).toHaveLength(60);
    expect(s.note).toBe('');
  });
});

describe('Google Calendar calls', () => {
  const reply = (status, body = {}) => Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) });
  const circle = { id: 'c1', personName: 'Maya', schedule: [lee, night] };
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    localStorage.clear();
  });

  it('replaces the remembered calendar and inserts each shift', async () => {
    localStorage.setItem('evie.gcal.c1', 'old');
    fetch.mockImplementation(() => reply(200, { id: 'new' }));
    expect(await sendSchedule('tok', circle)).toBe(2);
    const calls = fetch.mock.calls.map(([url, o]) => `${o.method} ${url.replace('https://www.googleapis.com/calendar/v3', '')}`);
    expect(calls).toEqual(['DELETE /calendars/old', 'POST /calendars', 'POST /calendars/new/events', 'POST /calendars/new/events']);
    expect(JSON.parse(fetch.mock.calls[1][1].body).summary).toBe('EVIE – Maya care shifts');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
    expect(localStorage.getItem('evie.gcal.c1')).toBe('new');
  });
  it('carries on when the old calendar is already gone', async () => {
    localStorage.setItem('evie.gcal.c1', 'old');
    fetch.mockImplementationOnce(() => reply(404)).mockImplementation(() => reply(200, { id: 'new' }));
    expect(await sendSchedule('tok', circle)).toBe(2);
  });
  it('stops when the old calendar cannot be deleted for another reason', async () => {
    localStorage.setItem('evie.gcal.c1', 'old');
    fetch.mockImplementationOnce(() => reply(403));
    await expect(sendSchedule('tok', circle)).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('remembers a partial calendar so the next send replaces it', async () => {
    fetch.mockImplementationOnce(() => reply(200, { id: 'new' })).mockImplementationOnce(() => reply(401));
    await expect(sendSchedule('tok', circle)).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem('evie.gcal.c1')).toBe('new');
  });
  it('reports a network failure as status 0', async () => {
    fetch.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(listCalendars('tok')).rejects.toMatchObject({ status: 0 });
  });
  it('lists the primary calendar first', async () => {
    fetch.mockImplementation(() => reply(200, { items: [{ id: 'a', summary: 'Work' }, { id: 'p', summary: 'Me', primary: true }] }));
    expect((await listCalendars('tok')).map((c) => c.id)).toEqual(['p', 'a']);
  });
  it('asks for the next 7 days of single events', async () => {
    fetch.mockImplementation(() => reply(200, { items: [] }));
    await listWeekEvents('tok', 'a@b.com', Date.UTC(2026, 11, 14));
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.pathname).toBe('/calendar/v3/calendars/a%40b.com/events');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
      timeMin: '2026-12-14T00:00:00.000Z', timeMax: '2026-12-21T00:00:00.000Z',
    });
  });
  it('turns failures into plain messages', () => {
    expect(calendarErrorMessage({ status: 403 }, 'send')).toBe("Google didn't allow access to Calendar.");
    expect(calendarErrorMessage({ status: 0 }, 'import')).toBe('Importing needs an internet connection.');
    expect(calendarErrorMessage({ status: 0 }, 'send')).toBe('Sending needs an internet connection.');
    expect(calendarErrorMessage({ code: 'auth/user-mismatch' }, 'send')).toBe('Use the Google account you signed in to EVIE with.');
    expect(calendarErrorMessage({ code: 'auth/popup-blocked' }, 'send')).toMatch(/blocked the Google window/);
    expect(calendarErrorMessage({ status: 500 }, 'import')).toBe("Couldn't import from Google Calendar. Try again.");
    expect(calendarErrorMessage({ status: 500 }, 'send')).toBe("Couldn't send to Google Calendar. Try again.");
  });
});

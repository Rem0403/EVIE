// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calendarErrorMessage, eventsToShifts, isShiftEvent, listCalendars, listWeekEvents, remindersStale, removeReminders,
  savedReminders, sendReminders, sendSchedule, shiftToEvent,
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

describe('reminders calendar', () => {
  const reply = (status, body = {}) => Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) });
  const NOW = new Date(2026, 11, 14, 10).getTime();
  const meds = [{ name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], notes: '' }];
  const circle = { id: 'c1', personName: 'Maya Rose', meds, schedule: [lee] };
  const waiver = { id: 'r1', name: 'Waiver', nextStep: 'Call', nextDate: '2026-12-16' };
  const choices = { meds: true, check: false, followUps: true, shifts: [] };
  const sent = () => fetch.mock.calls.map(([url, o]) => `${o.method} ${url.replace('https://www.googleapis.com/calendar/v3', '')}`);
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    localStorage.clear();
  });

  it('makes the reminders calendar, adds each event, and remembers what it sent', async () => {
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    expect(await sendReminders('tok', circle, [waiver], choices, NOW)).toBe(3);
    expect(sent()).toEqual(['POST /calendars', 'POST /calendars/cal1/events', 'POST /calendars/cal1/events', 'POST /calendars/cal1/events']);
    expect(JSON.parse(fetch.mock.calls[0][1].body).summary).toBe('EVIE – Maya reminders');
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer tok');
    const bodies = fetch.mock.calls.slice(1).map(([, o]) => o.body).join(' ');
    expect(bodies).not.toMatch(/Keppra|500 mg|Waiver|Call|Rose/);
    expect(savedReminders('c1')).toMatchObject({ calendarId: 'cal1', choices });
    expect(savedReminders('c1').fingerprint).toBeTruthy();
  });

  it('replaces the calendar this phone sent before, and doesn’t touch the shifts calendar', async () => {
    localStorage.setItem('evie.gcal.c1', 'shifts');
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    await sendReminders('tok', circle, [], choices, NOW);
    fetch.mockClear();
    fetch.mockImplementationOnce(() => reply(410)).mockImplementation(() => reply(200, { id: 'cal2' }));
    await sendReminders('tok', circle, [], choices, NOW);
    expect(sent()[0]).toBe('DELETE /calendars/cal1');
    expect(savedReminders('c1').calendarId).toBe('cal2');
    expect(localStorage.getItem('evie.gcal.c1')).toBe('shifts');
  });

  it('a failure part-way leaves the new calendar remembered, without a fingerprint, for the next send to delete', async () => {
    fetch.mockImplementationOnce(() => reply(200, { id: 'half' }))
      .mockImplementationOnce(() => reply(200, {}))
      .mockImplementationOnce(() => reply(500));
    await expect(sendReminders('tok', circle, [waiver], choices, NOW)).rejects.toMatchObject({ status: 500 });
    expect(savedReminders('c1')).toEqual({ calendarId: 'half' });
    expect(remindersStale(circle, [waiver], NOW)).toBe(false); // not sent, so nothing to be out of date
    fetch.mockReset();
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    await sendReminders('tok', circle, [waiver], choices, NOW);
    expect(sent()[0]).toBe('DELETE /calendars/half');
  });

  it('stops before creating anything when the old calendar can’t be deleted', async () => {
    localStorage.setItem('evie.reminders.c1', JSON.stringify({ calendarId: 'old', fingerprint: 'x', choices }));
    fetch.mockImplementationOnce(() => reply(403));
    await expect(sendReminders('tok', circle, [], choices, NOW)).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(savedReminders('c1').calendarId).toBe('old');
  });

  it('removes the calendar and forgets it, even if Google already had', async () => {
    localStorage.setItem('evie.reminders.c1', JSON.stringify({ calendarId: 'cal1', fingerprint: 'x', choices }));
    fetch.mockImplementation(() => reply(404));
    await removeReminders('tok', 'c1');
    expect(sent()).toEqual(['DELETE /calendars/cal1']);
    expect(savedReminders('c1')).toBeNull();
  });

  it('knows when the reminders are out of date', async () => {
    expect(remindersStale(circle, [waiver], NOW)).toBe(false); // nothing sent
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    await sendReminders('tok', circle, [waiver], choices, NOW);
    expect(remindersStale(circle, [waiver], NOW)).toBe(false);
    expect(remindersStale({ ...circle, meds: [{ ...meds[0], notes: 'With food' }] }, [waiver], NOW)).toBe(false);
    expect(remindersStale({ ...circle, meds: [{ ...meds[0], times: ['09:00', '20:00'] }] }, [waiver], NOW)).toBe(true);
    expect(remindersStale(circle, [{ ...waiver, nextDate: '2026-12-18' }], NOW)).toBe(true);
  });

  it('doesn’t call reminders out of date just because a follow-up’s day has passed', async () => {
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    await sendReminders('tok', circle, [waiver], choices, NOW); // follow-up on Dec 16
    const dec18 = new Date(2026, 11, 18, 10).getTime();
    expect(remindersStale(circle, [waiver], dec18)).toBe(false);
    expect(remindersStale(circle, [], dec18)).toBe(false); // done and removed after its day: nothing left to fire
    expect(remindersStale(circle, [waiver, { id: 'r2', nextStep: 'Email', nextDate: '2026-12-20' }], dec18)).toBe(true); // a new one
    expect(remindersStale(circle, [{ ...waiver, nextDate: '2026-12-21' }], dec18)).toBe(true); // moved later
    expect(remindersStale(circle, [], NOW)).toBe(true); // removed before its day: the alert would still come
  });

  it('calls reminders out of date when the phone’s time zone changes', async () => {
    fetch.mockImplementation(() => reply(200, { id: 'cal1' }));
    await sendReminders('tok', circle, [], choices, NOW);
    const saved = JSON.parse(localStorage.getItem('evie.reminders.c1'));
    localStorage.setItem('evie.reminders.c1', JSON.stringify({ ...saved, timeZone: 'Pacific/Auckland' }));
    expect(remindersStale(circle, [], NOW)).toBe(true);
  });

  it('treats unreadable saved data as nothing sent', () => {
    localStorage.setItem('evie.reminders.c1', '{oops');
    expect(savedReminders('c1')).toBeNull();
  });
});

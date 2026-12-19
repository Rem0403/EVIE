// Google Calendar: send the weekly schedule, and reminders (see reminders.js), to calendars EVIE
// creates, and turn a week of someone's events into shifts. Runs in the browser with a short-lived token from the
// Google sign-in popup (see googleAccessToken in ../firebase.js); the token is never stored.

export const SEND_SCOPES = ['https://www.googleapis.com/auth/calendar.app.created'];
export const IMPORT_SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
];

import {
  cleanChoices, firstName, floating, followUpList, isFutureDate, reminderEvents, reminderFingerprint,
} from './reminders.js';

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;


export function shiftToEvent(shift, timeZone, today) {
  const offset = [0, 1, 2, 3, 4, 5, 6].find((i) => shift.days.includes((today.getDay() + i) % 7));
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  return {
    summary: shift.name,
    description: shift.note,
    start: { dateTime: floating(first, shift.start), timeZone },
    end: { dateTime: floating(first, shift.end, shift.end <= shift.start ? 1 : 0), timeZone },
    recurrence: [`RRULE:FREQ=WEEKLY;BYDAY=${shift.days.map((d) => BYDAY[d]).join(',')}`],
    visibility: 'private',
    reminders: { useDefault: false },
  };
}

const eventName = (e) => (e.summary || 'Untitled').trim().slice(0, 60);

// A timed, titled, not-cancelled event of at most 24 hours: the only kind that can become a shift.
export function isShiftEvent(e) {
  if (e.status === 'cancelled' || !e.start?.dateTime || !e.end?.dateTime || !eventName(e)) return false;
  const length = new Date(e.end.dateTime) - new Date(e.start.dateTime);
  return length > 0 && length <= 24 * 3600 * 1000;
}

// Timed events become shifts; the same title and times on several days become one shift.
// Descriptions are left behind on purpose, so EVIE takes in as little as it needs.
export function eventsToShifts(events) {
  const byKey = new Map();
  for (const e of events.filter(isShiftEvent)) {
    const from = new Date(e.start.dateTime);
    const to = new Date(e.end.dateTime);
    const name = eventName(e);
    const shift = { name, days: [], start: hhmm(from), end: hhmm(to), note: '' };
    const key = `${name}|${shift.start}|${shift.end}`;
    const found = byKey.get(key) || byKey.set(key, shift).get(key);
    if (!found.days.includes(from.getDay())) found.days.push(from.getDay());
  }
  return [...byKey.values()].map((s) => ({ ...s, days: s.days.sort((a, b) => a - b) }));
}

const API = 'https://www.googleapis.com/calendar/v3';
const remembered = (circleId) => `evie.gcal.${circleId}`;

async function gcal(token, path, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('calendar: network'), { status: 0 });
  }
  if (!res.ok) throw Object.assign(new Error(`calendar: ${res.status}`), { status: res.status });
  return method === 'DELETE' || res.status === 204 ? null : res.json();
}

// Replaces this device's EVIE calendar for the circle with a fresh one holding every shift.
// Returns how many shifts were sent. A failure part-way leaves the new calendar remembered,
// so the next send deletes it and starts again.
export async function sendSchedule(token, circle) {
  const key = remembered(circle.id);
  const old = localStorage.getItem(key);
  if (old) {
    try {
      await gcal(token, `/calendars/${encodeURIComponent(old)}`, { method: 'DELETE' });
    } catch (err) {
      if (err.status !== 404 && err.status !== 410) throw err; // already deleted in Google: fine
    }
    localStorage.removeItem(key);
  }
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cal = await gcal(token, '/calendars', { method: 'POST', body: { summary: `EVIE – ${circle.personName} care shifts`, timeZone } });
  localStorage.setItem(key, cal.id);
  const today = new Date();
  for (const shift of circle.schedule || []) {
    await gcal(token, `/calendars/${encodeURIComponent(cal.id)}/events`, { method: 'POST', body: shiftToEvent(shift, timeZone, today) });
  }
  return (circle.schedule || []).length;
}

// Reminders (doses, follow-ups, picked shifts) go in their own calendar, so the shifts calendar
// keeps its no-alerts rule. This phone remembers the calendar's id, the choices and a fingerprint
// of what was sent; the fingerprint is saved only once every event is in, so a half-finished
// send never looks up to date.
const remindersKey = (circleId) => `evie.reminders.${circleId}`;

export function savedReminders(circleId) {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(remindersKey(circleId)));
  } catch {
    return null;
  }
  if (!saved || typeof saved !== 'object' || !saved.calendarId) return null;
  return saved.choices ? { ...saved, choices: cleanChoices(saved.choices) } : saved;
}

async function deleteCalendar(token, id) {
  try {
    await gcal(token, `/calendars/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch (err) {
    if (err.status !== 404 && err.status !== 410) throw err; // already deleted in Google: fine
  }
}

// Replaces this phone's reminders calendar for the circle with a fresh one. Returns how many
// events were added.
export async function sendReminders(token, circle, resources, choices, now = Date.now()) {
  const key = remindersKey(circle.id);
  const old = savedReminders(circle.id);
  if (old?.calendarId) await deleteCalendar(token, old.calendarId);
  localStorage.removeItem(key);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cal = await gcal(token, '/calendars', { method: 'POST', body: { summary: `EVIE – ${firstName(circle.personName)} reminders`, timeZone } });
  localStorage.setItem(key, JSON.stringify({ calendarId: cal.id }));
  const events = reminderEvents(circle, resources, choices, timeZone, now);
  for (const body of events) {
    await gcal(token, `/calendars/${encodeURIComponent(cal.id)}/events`, { method: 'POST', body });
  }
  localStorage.setItem(key, JSON.stringify({
    calendarId: cal.id,
    fingerprint: reminderFingerprint(circle, resources, choices, now),
    followUps: choices.followUps ? followUpList(resources, now) : [],
    timeZone,
    choices,
  }));
  return events.length;
}

export async function removeReminders(token, circleId) {
  const old = savedReminders(circleId);
  if (old?.calendarId) await deleteCalendar(token, old.calendarId);
  localStorage.removeItem(remindersKey(circleId));
}

// True when reminders were sent from this phone and the circle has changed in a way they show,
// or the phone moved to another time zone (the alerts keep the old zone's times).
// Follow-ups compare only those still ahead, so one whose day has passed isn't a change.
export function remindersStale(circle, resources, now = Date.now()) {
  const saved = savedReminders(circle.id);
  if (!saved?.fingerprint || !saved.choices) return false;
  if (reminderFingerprint(circle, resources, saved.choices, now) !== saved.fingerprint) return true;
  if (saved.timeZone && saved.timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone) return true;
  if (!saved.choices.followUps) return false;
  const stillAhead = (saved.followUps || []).filter(([, date]) => isFutureDate(date, now));
  return JSON.stringify(stillAhead) !== JSON.stringify(followUpList(resources, now));
}

export async function listCalendars(token) {
  const { items = [] } = await gcal(token, '/users/me/calendarList');
  return items
    .map(({ id, summary, primary }) => ({ id, summary, primary: !!primary }))
    .sort((a, b) => b.primary - a.primary);
}

export async function listWeekEvents(token, calendarId, now = Date.now()) {
  const q = new URLSearchParams({
    singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
    timeMin: new Date(now).toISOString(), timeMax: new Date(now + 7 * 24 * 3600 * 1000).toISOString(),
  });
  const { items = [] } = await gcal(token, `/calendars/${encodeURIComponent(calendarId)}/events?${q}`);
  return items;
}

export function calendarErrorMessage(err, action) {
  if (err?.code === 'auth/user-mismatch') return 'Use the Google account you signed in to EVIE with.';
  if (err?.code === 'auth/popup-blocked') return 'Your browser blocked the Google window. Allow pop-ups for EVIE and try again.';
  if (err?.status === 0 || !navigator.onLine) return `${action === 'send' ? 'Sending' : 'Importing'} needs an internet connection.`;
  if (err?.status === 401 || err?.status === 403) return "Google didn't allow access to Calendar.";
  return action === 'send' ? "Couldn't send to Google Calendar. Try again." : "Couldn't import from Google Calendar. Try again.";
}

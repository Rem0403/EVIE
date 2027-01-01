// Reminders in the person's own Google Calendar: medicine times, Support follow-ups and the
// shifts they pick, turned into events. Pure, so what reaches Google is easy to test.
// Lock-screen privacy: titles carry only the first name and what it's about. Never a medicine
// name, dose, program, next step, note or caregiver name (see the spec, section "Decisions").
import { toLocalInput } from './format.js';

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const LINK = 'Opens EVIE: https://evie-1011.web.app';
const ALWAYS = 'This reminder comes every day, even if the dose was already logged.';
export const weekly = (days) => [`RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`];
export const pad = (n) => String(n).padStart(2, '0');

// Local wall-clock time with no offset: Google reads it in `timeZone`, so 8:00 AM stays 8:00 AM
// across DST. Shared with the shift events in googleCalendar.js.
export function floating(day, time, addDays = 0) {
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate() + addDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${time}:00`;
}

export const firstName = (personName = '') => personName.trim().split(/\s+/)[0] || '';

// "08:00" → "8 AM", "07:30" → "7:30 AM": short, for titles read on a lock screen.
export function timeLabel(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

// A time plus some minutes: the new "HH:MM" and how many days it moved on.
function later(hhmm, minutes) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return { time: `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`, days: Math.floor(total / 1440) };
}

// A short event at `time` on `day` (+ addDays), with one alert `alertMinutes` before it.
function event(summary, day, time, timeZone, { addDays = 0, alertMinutes = 0, recurrence, description = LINK } = {}) {
  const end = later(time, 15);
  return {
    summary,
    description,
    start: { dateTime: floating(day, time, addDays), timeZone },
    end: { dateTime: floating(day, end.time, addDays + end.days), timeZone },
    ...(recurrence ? { recurrence } : {}),
    visibility: 'private',
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: alertMinutes }] },
  };
}

const medTimes = (meds = []) => [...new Set(meds.flatMap((m) => m.times || []).filter(Boolean))].sort();

// One daily event per scheduled time (every medicine due at 8:00 shares it), and with `check`
// a second one 30 minutes later. The calendar can't see the log, so the check always comes.
export function medicineEvents(meds, person, timeZone, today, { check }) {
  const events = [];
  for (const time of medTimes(meds)) {
    const daily = { recurrence: ['RRULE:FREQ=DAILY'] };
    events.push(event(`${person}: ${timeLabel(time)} medicines`, today, time, timeZone, daily));
    if (check) {
      const at = later(time, 30);
      events.push(event(`${person}: was the ${timeLabel(time)} dose logged?`, today, at.time, timeZone,
        { ...daily, addDays: at.days, description: `${ALWAYS}\n${LINK}` }));
    }
  }
  return events;
}

const todayText = (now) => toLocalInput(now).slice(0, 10);
const sentFollowUps = (resources = [], now = Date.now()) => {
  const today = todayText(now);
  return resources.filter((r) => r.nextStep && r.nextDate && r.nextDate >= today);
};

// The follow-ups a send includes, as [id, date], sorted. Saved with a send and compared on its
// own (not in the fingerprint), so a follow-up whose day has passed doesn't look like a change.
export const followUpList = (resources, now = Date.now()) => sentFollowUps(resources, now).map((r) => [r.id, r.nextDate]).sort();
export const isFutureDate = (ymd, now = Date.now()) => ymd >= todayText(now);

// A next step dated today or later: an alert at 9 AM that day.
export function followUpEvents(resources, person, timeZone, now) {
  return sentFollowUps(resources, now)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .map((r) => {
      const [y, m, d] = r.nextDate.split('-').map(Number);
      return event(`${person}: follow-up due`, new Date(y, m - 1, d), '09:00', timeZone);
    });
}

// Which shift a pick means. A changed name, day or start makes it a different shift.
export const shiftKey = (s) => `${s.name}|${s.days.join(',')}|${s.start}`;
const pickedShifts = (schedule = [], keys = []) => schedule.filter((s) => keys.includes(shiftKey(s)));

// Picks carried over to today's schedule: a picked shift that was edited (new time, days or end)
// is followed by its name, so Update keeps reminding about it; one that's gone is dropped.
export function carryPicks(keys = [], schedule = []) {
  const now = new Set(schedule.map(shiftKey));
  const out = [];
  for (const key of keys) {
    if (now.has(key)) {
      if (!out.includes(key)) out.push(key);
      continue;
    }
    const name = key.split('|')[0];
    for (const s of schedule) {
      const k = shiftKey(s);
      if (s.name === name && !out.includes(k) && !keys.includes(k)) out.push(k);
    }
  }
  return out;
}

// Saved choices from this phone's storage, made safe to use (or null when there are none).
export function cleanChoices(c) {
  if (!c || typeof c !== 'object') return null;
  return {
    meds: !!c.meds,
    check: !!c.check,
    followUps: !!c.followUps,
    shifts: Array.isArray(c.shifts) ? c.shifts.filter((k) => typeof k === 'string') : [],
  };
}

// An alert 30 minutes before each picked shift starts, weekly on its days, from the first one.
export function shiftReminderEvents(schedule, keys, person, timeZone, today) {
  return pickedShifts(schedule, keys).map((s) => {
    const offset = [0, 1, 2, 3, 4, 5, 6].find((i) => s.days.includes((today.getDay() + i) % 7));
    return event(`${person}: shift starts at ${timeLabel(s.start)}`, today, s.start, timeZone, {
      addDays: offset,
      alertMinutes: 30,
      recurrence: weekly(s.days),
    });
  });
}

const startOf = (now) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

export function reminderEvents(circle, resources, choices, timeZone, now = Date.now()) {
  const person = firstName(circle.personName);
  const today = startOf(now);
  return [
    ...(choices.meds ? medicineEvents(circle.meds, person, timeZone, today, { check: choices.check }) : []),
    ...(choices.followUps ? followUpEvents(resources, person, timeZone, now) : []),
    ...shiftReminderEvents(circle.schedule, choices.shifts, person, timeZone, today),
  ];
}

// Only what the events show, so EVIE can tell when the reminders sent from this phone are out
// of date, without flagging edits (a dose, a note) that change nothing in the calendar.
// Follow-ups are left to followUpList: they drop out as their days pass.
export function reminderFingerprint(circle, choices) {
  return JSON.stringify({
    person: firstName(circle.personName),
    meds: choices.meds ? medTimes(circle.meds) : [],
    check: !!(choices.meds && choices.check),
    followUps: !!choices.followUps,
    shifts: pickedShifts(circle.schedule, choices.shifts).map(shiftKey).sort(),
  });
}

// What's switched on to begin with. Caregivers: medicine times and their own shifts (a shift
// whose name is theirs). Everyone else starts with nothing, as they may not give doses at all.
export function defaultChoices(involvement, schedule = [], myName = '') {
  if (!['care', 'self'].includes(involvement)) return { meds: false, check: false, followUps: false, shifts: [] };
  const me = myName.trim().toLowerCase();
  return {
    meds: true,
    check: false,
    followUps: false,
    shifts: schedule.filter((s) => me && s.name.trim().toLowerCase() === me).map(shiftKey),
  };
}

import { WEEKDAYS } from './schedule.js';

// When each person in the circle could help, apart from the shifts they're down for. On the circle as
// availability[uid]: { name, hours: [{ day: 0-6 (Sunday = 0), start: 'HH:MM', end: 'HH:MM' }] }, repeating weekly.
// An end at or before the start is the next morning, as with shifts.
export const DEFAULT_HOURS = { start: '09:00', end: '17:00' };

export const hoursOf = (circle, uid) => circle.availability?.[uid]?.hours || [];

// Who's free on a day, in time order. Only people still in the circle.
export function availableOn(circle, dayMs) {
  const day = new Date(dayMs).getDay();
  return (circle.memberIds || [])
    .flatMap((uid) => hoursOf(circle, uid).filter((h) => h.day === day).map((h) => ({ uid, name: circle.availability[uid].name, start: h.start, end: h.end })))
    .sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}

// The form's hours → what to save, or an error to show.
export function cleanHours(hours) {
  const kept = [];
  for (const [day, label] of WEEKDAYS) {
    const list = hours.filter((h) => h.day === day).sort((a, b) => a.start.localeCompare(b.start));
    for (const [i, h] of list.entries()) {
      if (!h.start || !h.end) return [null, `Add a start and end time for ${label}.`];
      if (h.start === h.end) return [null, `${label} starts and ends at the same time.`];
      const next = list[i + 1];
      if (next?.start && (h.end < h.start || next.start < h.end)) return [null, `${label}’s hours overlap.`];
      kept.push({ day, start: h.start, end: h.end });
    }
  }
  return [kept, null];
}

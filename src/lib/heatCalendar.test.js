import { describe, expect, it } from 'vitest';
import {
  dayCounts, dayKinds, firstLoadedDay, heatLevel, historyFor, maxCount, monthGrid, monthTitle, neighborDays, yearGrid,
} from './heatCalendar.js';

// Dec 2026: the 1st is a Tuesday. Feb 2028 is a leap month.
const at = (y, m, d, h = 12) => new Date(y, m, d, h).getTime();
const day = (y, m, d) => new Date(y, m, d).getTime();
const e = (y, m, d, h = 12, type = 'note') => ({ type, occurredAt: at(y, m, d, h) });
const flat = (g) => g.weeks.flat().filter(Boolean);

it('lists the kinds logged each day, in the filter’s order, with changes and side effects under Meds', () => {
  const kinds = dayKinds([e(2026, 11, 3, 9, 'note'), e(2026, 11, 3, 8, 'seizure'), e(2026, 11, 3, 7, 'sideeffect'), e(2026, 11, 3, 6, 'med'), e(2026, 11, 4, 9, 'handoff')]);
  expect([...kinds]).toEqual([[day(2026, 11, 3), ['seizure', 'med', 'note']], [day(2026, 11, 4), ['handoff']]]);
});

describe('heatLevel', () => {
  it('is 0 for an empty day and 4 for the busiest, with even steps between', () => {
    expect([0, 1, 2, 3, 4, 6, 7, 8].map((n) => heatLevel(n, 8))).toEqual([0, 1, 1, 2, 2, 3, 4, 4]);
    expect(heatLevel(1, 1)).toBe(4);
  });
});

describe('firstLoadedDay', () => {
  const now = at(2026, 11, 16);
  it('skips the partly loaded oldest day', () => {
    expect(firstLoadedDay(now, 30)).toBe(day(2026, 10, 17));
  });
  it('starts no earlier than the day the circle began, when nothing older is logged', () => {
    expect(firstLoadedDay(now, 30, at(2026, 11, 10, 9), [e(2026, 11, 12)])).toBe(day(2026, 11, 10));
  });
  it('reaches back to entries logged with an earlier date than the circle', () => {
    expect(firstLoadedDay(now, 30, at(2026, 11, 16, 9), [e(2026, 11, 6, 8)])).toBe(day(2026, 11, 6));
  });
  it('never goes past the loaded window', () => {
    expect(firstLoadedDay(now, 30, at(2026, 11, 16, 9), [e(2026, 10, 16, 18)])).toBe(day(2026, 10, 17));
  });
});

describe('historyFor', () => {
  it('picks the smallest history step that loads everything from a day on', () => {
    const now = at(2026, 11, 16);
    expect(historyFor(now, day(2026, 11, 1))).toBe(30);
    expect(historyFor(now, day(2026, 8, 1))).toBe(180); // 107 days back
    expect(historyFor(now, day(2026, 0, 1))).toBe(365);
    expect(historyFor(now, day(2023, 0, 1))).toBe(730); // beyond two years: the most there is
  });
});

describe('dayCounts and maxCount', () => {
  it('counts entries per local day, including just after midnight and just before', () => {
    const counts = dayCounts([e(2026, 11, 15, 0), { type: 'med', occurredAt: new Date(2026, 11, 15, 23, 59).getTime() }, e(2026, 11, 14)]);
    expect(counts.get(day(2026, 11, 15))).toBe(2);
    expect(counts.get(day(2026, 11, 14))).toBe(1);
  });
  it('finds the busiest loaded day in a range', () => {
    const counts = dayCounts([e(2026, 11, 3), e(2026, 11, 3), e(2026, 11, 9), e(2026, 10, 30), e(2026, 10, 30), e(2026, 10, 30)]);
    expect(maxCount(counts, day(2026, 11, 1), day(2026, 11, 31))).toBe(2); // Nov 30 is outside December
    expect(maxCount(new Map(), day(2026, 11, 1), day(2026, 11, 31))).toBe(1); // never 0, so levels can't divide by zero
  });
});

describe('monthGrid', () => {
  const now = at(2026, 11, 16);
  const opts = (counts = new Map(), firstDay = day(2026, 10, 1)) => ({ counts, firstDay, now, max: maxCount(counts, day(2026, 11, 1), day(2026, 11, 31)) });

  it('lays a month out Monday-first with the 1st on the right weekday', () => {
    const g = monthGrid(2026, 11, opts());
    expect(g.weeks[0][0]).toBeNull(); // Monday Nov 30 belongs to November
    expect(g.weeks[0][1].date).toBe(day(2026, 11, 1)); // the 1st is a Tuesday
    expect(g.weeks[g.weeks.length - 1][3].day).toBe(31); // Dec 31 is a Thursday
    expect(g.weeks[g.weeks.length - 1][4]).toBeNull();
    expect(flat(g)).toHaveLength(31);
    for (const w of g.weeks) expect(w).toHaveLength(7);
  });

  it('handles 28, 29 and 30-day months', () => {
    expect(flat(monthGrid(2027, 1, opts()))).toHaveLength(28);
    expect(flat(monthGrid(2028, 1, opts()))).toHaveLength(29); // leap year
    expect(flat(monthGrid(2026, 10, opts()))).toHaveLength(30);
  });

  it('keeps one cell per date through a daylight-saving change', () => {
    const g = flat(monthGrid(2026, 10, opts())); // US clocks go back on Nov 1 2026
    expect(g.map((c) => c.day)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(g.every((c) => new Date(c.date).getHours() === 0)).toBe(true);
  });

  it('shades loaded days by count, marks today, and leaves unloaded and future days unshaded', () => {
    const counts = dayCounts([e(2026, 11, 3), e(2026, 11, 3), e(2026, 11, 9), e(2026, 11, 20)]);
    const g = flat(monthGrid(2026, 11, opts(counts, day(2026, 11, 2))));
    const on = (d) => g[d - 1];
    expect(on(1).inRange).toBe(false); // before the loaded range
    expect(on(3)).toMatchObject({ inRange: true, count: 2, level: 4 });
    expect(on(9)).toMatchObject({ count: 1, level: 2 });
    expect(on(10)).toMatchObject({ count: 0, level: 0, inRange: true });
    expect(on(16).isToday).toBe(true);
    expect(on(20)).toMatchObject({ inRange: false, count: 0, level: 0 }); // future, even with an entry
  });

  it('titles the month', () => {
    expect(monthTitle(2026, 11)).toBe('December 2026');
  });
});

describe('yearGrid', () => {
  it('gives twelve months shaded on one scale for the whole year', () => {
    const counts = dayCounts([e(2026, 2, 5), e(2026, 2, 5), e(2026, 2, 5), e(2026, 2, 5), e(2026, 10, 1)]);
    const y = yearGrid(2026, { counts, firstDay: day(2025, 0, 1), now: at(2026, 11, 16) });
    expect(y.map((m) => m.title)).toEqual(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
    expect(flat(y[2]).find((c) => c.day === 5).level).toBe(4);
    expect(flat(y[10]).find((c) => c.day === 1).level).toBe(1); // 1 of 4: lighter on the year's scale
  });
});

describe('neighborDays', () => {
  it('finds the nearest older and newer days that have entries, skipping empty days', () => {
    const keys = [day(2026, 11, 12), day(2026, 11, 9), day(2026, 11, 3)]; // newest first, as grouped
    expect(neighborDays(keys, day(2026, 11, 9))).toEqual({ older: day(2026, 11, 3), newer: day(2026, 11, 12) });
    expect(neighborDays(keys, day(2026, 11, 12))).toEqual({ older: day(2026, 11, 9), newer: null });
    expect(neighborDays(keys, day(2026, 11, 3))).toEqual({ older: null, newer: day(2026, 11, 9) });
  });
});

import { describe, expect, it } from 'vitest';
import {
  carryPicks, cleanChoices, defaultChoices, firstName, followUpEvents, followUpList, medicineEvents, reminderEvents, reminderFingerprint, shiftKey,
  shiftReminderEvents, timeLabel,
} from './reminders.js';

// Dec 14 2026 is a Monday.
const TODAY = new Date(2026, 11, 14);
const NOW = new Date(2026, 11, 14, 10).getTime();
const TZ = 'America/Chicago';
const keppra = { name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], purpose: 'seizures', notes: 'Give with food' };
const vitD = { name: 'Vitamin D', dose: '1000 IU', times: ['08:00'], purpose: '', notes: '' };
const sam = { name: 'Sam', days: [1, 3, 5], start: '07:00', end: '15:00', note: 'School run' };
const mom = { name: 'Mom', days: [6], start: '00:10', end: '08:00', note: '' };
const waiver = { id: 'r1', name: 'Medicaid waiver programs', nextStep: 'Call about the waiting list', nextDate: '2026-12-16' };
const old = { id: 'r2', name: 'Respite', nextStep: 'Send form', nextDate: '2026-12-13' };
const circle = { id: 'c1', personName: ' Maya  Rose ', meds: [keppra, vitD], schedule: [sam, mom] };
const all = { meds: true, check: true, followUps: true, shifts: [shiftKey(sam), shiftKey(mom)] };

describe('labels', () => {
  it('uses the first name only', () => {
    expect(firstName(' Maya  Rose ')).toBe('Maya');
    expect(firstName('')).toBe('');
  });
  it('writes times the short way', () => {
    expect(timeLabel('08:00')).toBe('8 AM');
    expect(timeLabel('07:30')).toBe('7:30 AM');
    expect(timeLabel('00:15')).toBe('12:15 AM');
    expect(timeLabel('12:00')).toBe('12 PM');
    expect(timeLabel('20:00')).toBe('8 PM');
  });
});

describe('medicineEvents', () => {
  it('makes one daily event per time, shared by every medicine due then', () => {
    const events = medicineEvents([keppra, vitD], 'Maya', TZ, TODAY, { check: false });
    expect(events.map((e) => e.summary)).toEqual(['Maya: 8 AM medicines', 'Maya: 8 PM medicines']);
    expect(events[0]).toMatchObject({
      recurrence: ['RRULE:FREQ=DAILY'],
      visibility: 'private',
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
      start: { dateTime: '2026-12-14T08:00:00', timeZone: TZ },
      end: { dateTime: '2026-12-14T08:15:00', timeZone: TZ },
    });
  });
  it('adds a check 30 minutes later that says it always comes', () => {
    const events = medicineEvents([keppra], 'Maya', TZ, TODAY, { check: true });
    const check = events.find((e) => e.summary === 'Maya: was the 8 AM dose logged?');
    expect(check.start.dateTime).toBe('2026-12-14T08:30:00');
    expect(check.recurrence).toEqual(['RRULE:FREQ=DAILY']);
    expect(check.description).toMatch(/even if the dose was already logged/);
  });
  it('moves a check past midnight onto the next day', () => {
    const late = { ...keppra, times: ['23:45'] };
    const check = medicineEvents([late], 'Maya', TZ, TODAY, { check: true })[1];
    expect(check.summary).toBe('Maya: was the 11:45 PM dose logged?');
    expect(check.start.dateTime).toBe('2026-12-15T00:15:00');
    expect(check.end.dateTime).toBe('2026-12-15T00:30:00');
  });
  it('skips blank times', () => {
    expect(medicineEvents([{ ...keppra, times: ['', '08:00'] }], 'Maya', TZ, TODAY, { check: false })).toHaveLength(1);
  });
});

describe('followUpEvents', () => {
  it('reminds at 9 AM on the day, for today and later only', () => {
    const today = { ...old, id: 'r3', nextDate: '2026-12-14' };
    const events = followUpEvents([waiver, old, today, { id: 'r4', name: 'x', nextStep: '', nextDate: '2026-12-20' }], 'Maya', TZ, NOW);
    expect(events.map((e) => e.start.dateTime)).toEqual(['2026-12-14T09:00:00', '2026-12-16T09:00:00']);
    expect(events[0]).toMatchObject({ summary: 'Maya: follow-up due', end: { dateTime: '2026-12-14T09:15:00', timeZone: TZ } });
    expect(events[0].recurrence).toBeUndefined();
  });
});

describe('shiftReminderEvents', () => {
  it('alerts 30 minutes before each picked shift, on its days', () => {
    const [e] = shiftReminderEvents([sam, mom], [shiftKey(sam)], 'Maya', TZ, TODAY);
    expect(e).toMatchObject({
      summary: 'Maya: shift starts at 7 AM',
      recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR'],
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] },
      start: { dateTime: '2026-12-14T07:00:00', timeZone: TZ },
      end: { dateTime: '2026-12-14T07:15:00', timeZone: TZ },
    });
  });
  it('starts on the first shift day and lets Google move the alert to the evening before', () => {
    const [e] = shiftReminderEvents([mom], [shiftKey(mom)], 'Maya', TZ, TODAY);
    expect(e.start.dateTime).toBe('2026-12-19T00:10:00'); // Saturday
    expect(e.summary).toBe('Maya: shift starts at 12:10 AM');
  });
  it('skips a pick whose shift is gone or changed', () => {
    expect(shiftReminderEvents([{ ...sam, start: '08:00' }], [shiftKey(sam)], 'Maya', TZ, TODAY)).toEqual([]);
  });
});

describe('reminderEvents', () => {
  it('includes only what was switched on', () => {
    expect(reminderEvents(circle, [waiver], { meds: false, check: true, followUps: false, shifts: [] }, TZ, NOW)).toEqual([]);
    expect(reminderEvents(circle, [waiver], all, TZ, NOW)).toHaveLength(4 + 1 + 2); // 2 times + 2 checks, 1 follow-up, 2 shifts
  });
  it('never puts a medicine name, dose, note, program, step or caregiver name in an event', () => {
    const text = JSON.stringify(reminderEvents(circle, [waiver], all, TZ, NOW).map((e) => [e.summary, e.description]));
    for (const secret of ['Keppra', '500', 'food', 'Vitamin', 'Medicaid', 'waiting', 'Sam', 'Mom', 'School', 'Rose']) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain('Opens EVIE: https://evie-1011.web.app');
  });
});

describe('defaultChoices', () => {
  it('starts a caregiver on medicine times and their own shifts', () => {
    expect(defaultChoices('care', [sam, mom], ' sam ')).toEqual({ meds: true, check: false, followUps: false, shifts: [shiftKey(sam)] });
  });
  it('starts everyone else with everything off', () => {
    for (const who of ['family', 'other', undefined]) {
      expect(defaultChoices(who, [sam], 'Sam')).toEqual({ meds: false, check: false, followUps: false, shifts: [] });
    }
  });
});

describe('reminderFingerprint', () => {
  const fp = (c = circle, r = [waiver], ch = all) => reminderFingerprint(c, r, ch, NOW);
  const base = fp();
  it('changes when anything the reminders show changes', () => {
    expect(fp({ ...circle, meds: [{ ...keppra, times: ['09:00', '20:00'] }, vitD] })).not.toBe(base);
    expect(fp({ ...circle, meds: [{ ...keppra, times: ['08:00', '20:00', '12:00'] }, vitD] })).not.toBe(base);
    expect(fp(circle, [waiver], { ...all, check: false })).not.toBe(base);
    expect(fp({ ...circle, schedule: [{ ...sam, start: '07:30' }, mom] })).not.toBe(base);
    expect(fp({ ...circle, personName: 'Mia' })).not.toBe(base);
  });
  it('stays the same for changes the reminders don’t show', () => {
    expect(fp({ ...circle, meds: [{ ...keppra, notes: 'With dinner', dose: '750 mg' }, vitD] })).toBe(base);
    expect(fp({ ...circle, meds: [vitD, keppra] })).toBe(base); // order
    expect(fp({ ...circle, schedule: [{ ...sam, note: 'New note', end: '16:00' }, mom] })).toBe(base);
    expect(fp(circle, [{ ...waiver, nextDate: '2026-12-17' }, old])).toBe(base); // follow-ups are compared separately (followUpList)
  });
  it('ignores what was switched off', () => {
    const medsOnly = { meds: true, check: false, followUps: false, shifts: [] };
    expect(fp(circle, [{ ...waiver, nextDate: '2026-12-17' }], medsOnly)).toBe(fp(circle, [waiver], medsOnly));
  });
});

describe('followUpList', () => {
  it('lists the follow-ups a send includes: dated today or later, by id', () => {
    const later = { id: 'r9', nextStep: 'Call', nextDate: '2026-12-15' };
    expect(followUpList([later, waiver, old, { ...waiver, id: 'rx', nextStep: '' }], NOW)).toEqual([['r1', '2026-12-16'], ['r9', '2026-12-15']]);
  });
});

describe('carryPicks', () => {
  it('keeps picks whose shift is unchanged', () => {
    expect(carryPicks([shiftKey(sam)], [sam, mom])).toEqual([shiftKey(sam)]);
  });
  it('follows a picked shift whose time, days or end changed, by its name', () => {
    const moved = { ...sam, start: '07:30', days: [1, 2, 3] };
    expect(carryPicks([shiftKey(sam)], [moved, mom])).toEqual([shiftKey(moved)]);
  });
  it('drops a pick whose shift is gone, and never picks a shift twice', () => {
    expect(carryPicks([shiftKey(sam)], [mom])).toEqual([]);
    expect(carryPicks([shiftKey(sam), 'Sam|1|08:00'], [{ ...sam, start: '09:00' }])).toEqual(['Sam|1,3,5|09:00']);
  });
});

describe('cleanChoices', () => {
  it('turns whatever was saved into a usable set of choices', () => {
    expect(cleanChoices({ meds: 1, shifts: 'x' })).toEqual({ meds: true, check: false, followUps: false, shifts: [] });
    expect(cleanChoices(null)).toBeNull();
  });
});

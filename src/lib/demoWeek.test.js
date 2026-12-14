import { describe, it, expect } from 'vitest';
import { buildDemoWeek, DEMO_CARE_PLAN } from './demoWeek.js';
import { patterns, seizureStats } from './summary.js';

const now = new Date(2026, 8, 26, 12, 0).getTime();
const me = { uid: 'u1', name: 'Remy' };

describe('buildDemoWeek', () => {
  const entries = buildDemoWeek(now, me);

  it('produces realistic volume across every entry type', () => {
    const types = new Set(entries.map((e) => e.type));
    expect([...types].sort()).toEqual(['behavior', 'handoff', 'med', 'note', 'seizure', 'sleep']);
    expect(entries.length).toBeGreaterThan(30);
  });

  it('has 4 seizures', () => expect(seizureStats(entries).count).toBe(4));

  it('triggers the poor-sleep, behavior-before and morning patterns, but not missed-med', () => {
    expect(patterns(entries).map((p) => p.id)).toEqual(['poor_sleep', 'behavior_before', 'time_of_day']);
  });

  it('logs every scheduled dose against the demo care plan', () => {
    const slots = DEMO_CARE_PLAN.meds[0].times;
    for (const e of entries.filter((x) => x.type === 'med' && x.status !== 'rescue')) expect(slots).toContain(e.slot);
  });

  it('never puts entries in the future and attributes every entry', () => {
    for (const e of entries) {
      expect(e.occurredAt).toBeLessThanOrEqual(now);
      expect(e.createdBy).toBe('u1');
      expect(e.createdByName).toBeTruthy();
    }
  });

  it('is sorted newest first', () => {
    const times = entries.map((e) => e.occurredAt);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});

describe('demoResources', () => {
  it('uses made-up names, is signed by the presenter, and has one follow-up due today', async () => {
    const { demoResources } = await import('./demoWeek.js');
    const { cleanResource, dueFollowUps } = await import('./resources.js');
    const list = demoResources(now, me);
    for (const r of list) {
      expect(r.createdBy).toBe('u1');
      expect(cleanResource(r)[1]).toBeNull();
    }
    expect(dueFollowUps(list.map((r, i) => ({ ...r, id: String(i) })), now).map((r) => r.name)).toEqual(['Medicaid waiver programs']);
  });
});

describe('DEMO_CARE_PLAN', () => {
  it('passes the same checks as a real care plan and schedule', async () => {
    const { cleanContacts, planIdError } = await import('./careplan.js');
    const { cleanSchedule } = await import('./schedule.js');
    const { cleanMeds } = await import('./meds.js');
    expect(cleanContacts(DEMO_CARE_PLAN.profile.contacts)[1]).toBeNull();
    expect(cleanSchedule(DEMO_CARE_PLAN.schedule)[1]).toBeNull();
    expect(cleanMeds(DEMO_CARE_PLAN.meds)[1]).toBeNull();
    expect(planIdError(DEMO_CARE_PLAN.profile, DEMO_CARE_PLAN.meds, DEMO_CARE_PLAN.profile.contacts)).toBeNull();
  });
});

describe('the demo caregiver schedule', () => {
  const shifts = DEMO_CARE_PLAN.schedule;

  it('shows a full week with seven made-up caregivers', () => {
    expect(shifts).toHaveLength(8);
    expect(new Set(shifts.map((s) => s.name))).toEqual(new Set([
      'Mom', 'Mr. Patel (therapist)', 'Ms. Lee (caregiver)', 'Dad', 'Jordan (respite)', 'Grandma Rose', 'Aunt Kim',
    ]));
    for (let day = 0; day < 7; day++) expect(shifts.some((s) => s.days.includes(day)), `day ${day}`).toBe(true);
  });

  it('includes an overnight shift, so the schedule shows one running past midnight', () => {
    expect(shifts.filter((s) => s.end <= s.start).map((s) => s.name)).toEqual(['Jordan (respite)']);
  });

  it('is already in the cleaned form a real save would store', async () => {
    const { cleanSchedule } = await import('./schedule.js');
    expect(cleanSchedule(shifts)[0]).toEqual(shifts);
  });

  it('never puts two people on at once, so "On now" always names one person', async () => {
    const { onNow } = await import('./schedule.js');
    const monday = new Date(2026, 11, 14); // a Monday
    for (let i = 0; i < 7 * 24 * 4; i++) {
      const t = monday.getTime() + i * 15 * 60 * 1000;
      expect(onNow(shifts, t).length, new Date(t).toString()).toBeLessThanOrEqual(1);
    }
  });
});

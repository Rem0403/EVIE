// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { demoAbout, DEMO_PEOPLE, pickDemoPerson } from './demoPeople.js';
import { cleanContacts, planIdError } from './careplan.js';
import { CIRCLE_COLORS, CIRCLE_ICONS } from './circleIcon.js';
import {
  BEHAVIOR_BEFORE, BEHAVIOR_HELPED, BEHAVIOR_KINDS, BEHAVIOR_LENGTH, COMMUNICATION, DIAGNOSES, INTENSITY, SEIZURE_TYPES, TRIGGERS,
} from './format.js';
import { cleanQuestion } from './questions.js';
import { cleanGoal, GOAL_AREAS, GOAL_RESULTS, GOAL_STATUS } from './goals.js';
import { findIdNumber } from './privacy.js';
import { cleanMeds } from './meds.js';
import { cleanResource, dueFollowUps, RESOURCE_CATEGORIES, RESOURCE_STATUS } from './resources.js';
import { cleanSchedule, onNow } from './schedule.js';
import { LONG_SEIZURE_SEC, patterns } from './summary.js';

const NOW = new Date(2026, 11, 30, 21, 45).getTime();
const me = { uid: 'u1', name: 'You' };
const others = DEMO_PEOPLE.filter((p) => p.key !== 'maya');
const keys = (options) => options.map(([k]) => k);

// The same "random" numbers for the same seed.
function seeded(seed) {
  let a = seed * 7919 + 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const withIds = (goals) => goals.map((g, i) => ({ ...g, id: `g${i}` }));

it('has ten people, each with their own name, circle icon and line for the banner', () => {
  expect(DEMO_PEOPLE.map((p) => p.name).sort()).toEqual(['Callie', 'Carleigh', 'Evie', 'Fenix', 'Kane', 'Laurie', 'Maya', 'Nathan', 'Noelle', 'Trent']);
  expect(new Set(DEMO_PEOPLE.map((p) => p.key)).size).toBe(10);
  expect(new Set(DEMO_PEOPLE.map((p) => p.icon)).size).toBe(10);
  for (const p of DEMO_PEOPLE) {
    expect(p.about.startsWith(`${p.name}, `), p.name).toBe(true);
    expect(CIRCLE_ICONS.some(([k]) => k === p.icon) && CIRCLE_COLORS.some(([k]) => k === p.iconColor), p.name).toBe(true);
  }
});

describe.each(others.map((p) => [p.name, p]))('%s', (name, person) => {
  const { meds, profile, schedule } = person.carePlan;

  it('has a care plan, schedule, goals and resources a real save would accept unchanged', () => {
    expect(cleanMeds(meds)).toEqual([meds, null]);
    expect(cleanContacts(profile.contacts)).toEqual([profile.contacts, null]);
    expect(cleanSchedule(schedule)).toEqual([schedule, null]);
    expect(planIdError(profile, meds, profile.contacts)).toBeNull();
    for (const d of profile.diagnoses) expect(keys(DIAGNOSES)).toContain(d);
    expect(keys(COMMUNICATION)).toContain(profile.communication);
    for (const c of profile.contacts) expect(c.phone).toMatch(/^555-01\d\d$/);
    for (const g of person.goals) {
      expect(cleanGoal(g)).toEqual([g, null]);
      expect(keys(GOAL_AREAS)).toContain(g.area);
      expect(keys(GOAL_STATUS)).toContain(g.status);
    }
    expect(person.goals.filter((g) => g.status === 'active').length).toBeGreaterThanOrEqual(2);
    for (const q of person.questions) expect(cleanQuestion(q)).toEqual([{ answer: '', ...q }, null]);
    expect(person.questions).toHaveLength(2);
    const resources = person.resources(NOW, me);
    for (const r of resources) {
      expect(cleanResource(r)[1]).toBeNull();
      expect(keys(RESOURCE_CATEGORIES)).toContain(r.category);
      expect(keys(RESOURCE_STATUS)).toContain(r.status);
    }
    expect(dueFollowUps(resources.map((r, i) => ({ ...r, id: `${i}` })), NOW)).toHaveLength(1);
  });

  it('has someone on the schedule every day, and never two at once', () => {
    for (let day = 0; day < 7; day++) expect(schedule.some((s) => s.days.includes(day)), `day ${day}`).toBe(true);
    const sunday = new Date(2026, 11, 6).getTime();
    for (let i = 0; i < 7 * 24 * 4; i++) expect(onNow(schedule, sunday + i * 15 * 60000).length).toBeLessThanOrEqual(1);
  });

  it('tells the same story every time, with small differences', () => {
    const runs = Array.from({ length: 40 }, (_, seed) => person.entries(NOW, me, seeded(seed)));
    const story = (entries) => JSON.stringify([
      patterns(entries).map((p) => [p.id, p.matched, p.total]),
      entries.filter((e) => e.type === 'seizure').map((e) => [e.seizureType, e.rescueMedGiven, e.durationSec >= LONG_SEIZURE_SEC]),
      entries.filter((e) => e.status === 'missed').length,
    ]);
    expect(new Set(runs.map(story)).size).toBe(1);
    expect(new Set(runs.map((r) => JSON.stringify(r))).size).toBe(40);
  });

  it('only logs what the app itself could: known choices, signed by you, never in the future', () => {
    for (let seed = 0; seed < 20; seed++) {
      const goals = withIds(person.goals);
      const entries = person.entries(NOW, me, seeded(seed));
      const tries = person.practice(NOW, me, goals, seeded(seed));
      for (const e of [...entries, ...tries]) {
        expect(e.occurredAt).toBeLessThanOrEqual(NOW);
        expect([e.createdBy, e.createdByName]).toEqual(['u1', 'You']);
        expect(findIdNumber(e.note)).toBe(false);
        expect(JSON.stringify(e)).not.toMatch(/null|NaN/);
      }
      const of = (type) => entries.filter((e) => e.type === type);
      for (const s of of('seizure')) {
        expect(keys(SEIZURE_TYPES)).toContain(s.seizureType);
        for (const t of s.triggers) expect(keys(TRIGGERS)).toContain(t);
        if (s.rescueMedGiven) expect(s.durationSec).toBeGreaterThanOrEqual(LONG_SEIZURE_SEC);
        else expect(s.durationSec).toBeLessThan(LONG_SEIZURE_SEC);
      }
      for (const b of of('behavior')) {
        expect(keys(BEHAVIOR_KINDS)).toContain(b.kind);
        for (const k of b.before || []) expect(keys(BEHAVIOR_BEFORE)).toContain(k);
        for (const k of b.helped || []) expect(keys(BEHAVIOR_HELPED)).toContain(k);
        if (b.length) expect(keys(BEHAVIOR_LENGTH)).toContain(b.length);
        if (b.intensity) expect(keys(INTENSITY)).toContain(b.intensity);
      }
      for (const m of of('med').filter((e) => e.slot)) {
        const med = meds.find((x) => x.name === m.medName);
        expect(med.times).toContain(m.slot);
        expect(m.dose).toBe(med.dose);
      }
      for (const n of of('sleep')) expect(n.wakeTime - n.bedtime).toBeGreaterThan(3 * 3600000);
      for (const g of goals.filter((x) => x.status === 'active')) expect(tries.filter((t) => t.goalId === g.id).length).toBeGreaterThanOrEqual(3);
      for (const t of tries) expect(keys(GOAL_RESULTS)).toContain(t.result);
      expect(entries.length + tries.length).toBeLessThan(150); // one write batch, and few enough for the free plan
    }
  });
});

it('covers a wide range: ages, seizure types, no seizures at all, a long one, and missed doses', () => {
  const ages = DEMO_PEOPLE.map((p) => Number(p.about.match(/, (\d+)\./)[1]));
  expect([Math.min(...ages), Math.max(...ages)]).toEqual([6, 72]);
  const all = DEMO_PEOPLE.map((p) => p.entries(NOW, me, seeded(1)));
  expect(new Set(all.flat().filter((e) => e.type === 'seizure').map((e) => e.seizureType))).toEqual(new Set(keys(SEIZURE_TYPES)));
  expect(all.filter((entries) => !entries.some((e) => e.type === 'seizure'))).toHaveLength(2);
  expect(all.flat().some((e) => e.type === 'seizure' && e.durationSec >= LONG_SEIZURE_SEC)).toBe(true);
  expect(all.flat().some((e) => e.status === 'missed')).toBe(true);
  expect(new Set(DEMO_PEOPLE.flatMap((p) => p.goals.map((g) => g.area)))).toEqual(new Set(keys(GOAL_AREAS)));
});

describe('pickDemoPerson', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows everyone once before anyone comes back, and never the same person twice in a row', () => {
    for (let seed = 0; seed < 20; seed++) {
      sessionStorage.clear();
      const rand = seeded(seed);
      const picks = Array.from({ length: 31 }, () => pickDemoPerson(rand).key);
      expect(new Set(picks.slice(0, 10)).size).toBe(10);
      expect(new Set(picks.slice(10, 20)).size).toBe(10);
      for (let i = 1; i < picks.length; i++) expect(picks[i]).not.toBe(picks[i - 1]);
    }
  });

  it('still picks someone when what was saved can’t be read', () => {
    for (const saved of ['{', '3', '"maya"', '{}']) {
      sessionStorage.setItem('evie.demosSeen', saved);
      expect(DEMO_PEOPLE).toContain(pickDemoPerson());
    }
  });
});

it('names the person on the banner, and Maya for a demo from before there were others', () => {
  expect(demoAbout('nathan')).toBe('Nathan, 34. Epilepsy, lives on his own.');
  expect(demoAbout(true)).toBe('Maya, 8. Epilepsy and autism.');
});

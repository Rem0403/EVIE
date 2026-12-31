// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { sinceLastLooked, takeLastSeen } from './sinceLastLooked.js';

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const SINCE = at(14, 20); // last looked Mon Dec 14, 8 PM
const OPENED = at(16, 9); // opened again Wed Dec 16, 9 AM
const ME = 'u1';
const by = (who, uid, e) => ({ createdBy: uid, createdByName: who, ...e });
const seizure = (d, h, m) => by('Sam', 'u2', { type: 'seizure', occurredAt: at(d, h, m) });

describe('sinceLastLooked', () => {
  it('shows nothing on a first visit, or when nothing is new', () => {
    expect(sinceLastLooked([seizure(15, 15, 40)], [], null, ME, OPENED)).toBeNull();
    expect(sinceLastLooked([], [], SINCE, ME, OPENED)).toBeNull();
  });

  it('counts seizures others logged since then, naming the last one', () => {
    expect(sinceLastLooked([seizure(16, 8, 5)], [], SINCE, ME, OPENED)).toEqual([
      { type: 'seizure', text: '1 seizure, today at 8:05 AM, logged by Sam' },
    ]);
    const lines = sinceLastLooked([seizure(15, 3, 0), by('Mom', 'u3', { type: 'seizure', occurredAt: at(15, 15, 40) })], [], SINCE, ME, OPENED);
    expect(lines[0].text).toBe('2 seizures, the last yesterday at 3:40 PM, logged by Mom');
  });

  it('leaves out my own entries, older ones, and ones made after opening', () => {
    const mine = by('Remy', ME, { type: 'seizure', occurredAt: at(15, 10) });
    const before = seizure(14, 19);
    const after = seizure(16, 9, 30);
    expect(sinceLastLooked([mine, before, after], [], SINCE, ME, OPENED)).toBeNull();
  });

  it('goes by when an entry was logged, so a dose marked missed later still shows', () => {
    const late = by('Sam', 'u2', { type: 'med', status: 'missed', occurredAt: at(14, 8), createdAt: at(15, 12) });
    expect(sinceLastLooked([late], [], SINCE, ME, OPENED)).toEqual([{ type: 'med', text: '1 dose marked missed' }]);
    const seenBefore = by('Sam', 'u2', { type: 'seizure', occurredAt: at(15, 9), createdAt: at(14, 19) });
    expect(sinceLastLooked([seenBefore], [], SINCE, ME, OPENED)).toBeNull(); // logged before my last look (a wrong clock, say)
    const afterOpen = by('Sam', 'u2', { type: 'seizure', occurredAt: at(15, 9), createdAt: at(16, 10) });
    expect(sinceLastLooked([afterOpen], [], SINCE, ME, OPENED)).toBeNull();
  });

  it('counts missed doses, and the latest handoff', () => {
    const entries = [
      by('Sam', 'u2', { type: 'med', status: 'missed', occurredAt: at(15, 8) }),
      by('Sam', 'u2', { type: 'med', status: 'given', occurredAt: at(15, 20) }),
      by('Sam', 'u2', { type: 'med', status: 'missed', occurredAt: at(15, 20, 30) }),
      by('Sam', 'u2', { type: 'handoff', occurredAt: at(15, 7) }),
      by('Jordan', 'u4', { type: 'handoff', occurredAt: at(15, 22) }),
    ];
    expect(sinceLastLooked(entries, [], SINCE, ME, OPENED)).toEqual([
      { type: 'med', text: '2 doses marked missed' },
      { type: 'handoff', text: 'Jordan took over yesterday at 10:00 PM' },
    ]);
  });

  it('counts follow-ups that came due since then, not ones already due', () => {
    const r = (id, nextDate) => ({ id, name: 'x', nextStep: 'Call', nextDate });
    const resources = [r('a', '2026-12-14'), r('b', '2026-12-15'), r('c', '2026-12-16'), r('d', '2026-12-17'), { ...r('e', '2026-12-16'), nextStep: '' }];
    expect(sinceLastLooked([], resources, SINCE, ME, OPENED)).toEqual([{ type: 'followUp', text: '2 follow-ups came due' }]);
    expect(sinceLastLooked([], [r('b', '2026-12-15')], SINCE, ME, OPENED)[0].text).toBe('1 follow-up came due');
  });

  it('keeps the order: seizures, doses, handoff, follow-ups', () => {
    const lines = sinceLastLooked([
      by('Sam', 'u2', { type: 'handoff', occurredAt: at(15, 7) }),
      by('Sam', 'u2', { type: 'med', status: 'missed', occurredAt: at(15, 8) }),
      seizure(15, 9),
    ], [{ id: 'a', nextStep: 'Call', nextDate: '2026-12-16' }], SINCE, ME, OPENED);
    expect(lines.map((l) => l.type)).toEqual(['seizure', 'med', 'handoff', 'followUp']);
  });
});

describe('takeLastSeen', () => {
  beforeEach(() => localStorage.clear());
  it('returns the previous visit (none the first time) and remembers this one', () => {
    expect(takeLastSeen('c1', SINCE)).toBeNull();
    expect(takeLastSeen('c1', OPENED)).toBe(SINCE);
    expect(takeLastSeen('c2', OPENED)).toBeNull(); // per circle
  });
});

it('says which medicine others changed, and counts the side effects they logged', () => {
  const change = by('Sam', 'u2', { type: 'medchange', occurredAt: at(15, 9), medName: 'Keppra', change: 'changed', from: '500 mg', to: '750 mg' });
  const effect = by('Sam', 'u2', { type: 'sideeffect', occurredAt: at(15, 15), effects: ['sleepy'] });
  expect(sinceLastLooked([effect, change], [], SINCE, ME, OPENED)).toEqual([
    { type: 'med', text: 'Keppra: 500 mg → 750 mg' }, { type: 'med', text: '1 side effect logged' },
  ]);
});

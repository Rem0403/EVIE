import { expect, it } from 'vitest';
import { DEMO_PEOPLE } from './demoPeople.js';
import { safeCircle, safeEntry } from './safeData.js';

const junk = { a: 1 };
const now = new Date('2027-01-01T12:00').getTime();

it.each(DEMO_PEOPLE.map((p) => [p.key, p]))('changes nothing the app saves itself: %s', (_, person) => {
  const createdAt = { toMillis: () => now };
  const circle = {
    id: 'c', personName: 'Maya', memberIds: ['u'], createdAt, ...person.carePlan,
    availability: { u: { name: 'Mama', hours: [{ day: 1, start: '09:00', end: '17:00' }] } },
    supply: { s: { left: 28, each: 2, refill: '2027-01-15', at: now }, r: { refill: '2027-01-15' } },
    documents: [{ id: 'd', name: 'Plan.pdf', type: 'application/pdf', size: 12, on: 'Mama' }],
  };
  expect(circle.meds.length).toBeGreaterThan(0);
  expect(safeCircle(circle)).toEqual(circle);
  expect(safeCircle(circle).createdAt).toBe(createdAt);
});

it('changes nothing in a log', () => {
  const entries = [...DEMO_PEOPLE.flatMap((p) => p.entries(now, { uid: 'u', name: 'Mama' })),
    { type: 'note', occurredAt: now, attachments: [{ id: 'a', name: 'x.pdf', type: '', size: 3 }], attachmentsOn: 'Mama' }];
  for (const e of entries) expect(safeEntry(e)).toEqual(e);
});

it('leaves out junk in the circle', () => {
  expect(safeCircle({
    personName: junk, name: 5,
    meds: [null, 5, junk, { name: junk, times: junk }, { name: 'X', dose: junk, notes: junk, times: [junk, 'zz', null, '25:00', '08:00'] }, { name: 'Y' }],
    schedule: [null, junk, { name: junk, days: junk }, { name: 'Papa', days: [1, 9, null], start: '08:00', end: '09:00', note: junk }],
    documents: [null, junk, { id: 'd', name: 'x.pdf', type: junk }],
    availability: { x: junk, y: 5, z: [junk], u: { name: 'Mama', hours: [null, { day: 1, start: junk, end: '09:00' }] } },
    supply: { a: 5, b: { left: 4 }, c: null, d: { left: junk, each: 1, refill: 'soon' } },
  })).toEqual({
    meds: [{ name: 'X', dose: '', times: ['08:00'] }, { name: 'Y', dose: '', times: [] }],
    schedule: [{ name: 'Papa', days: [1], start: '08:00', end: '09:00', note: '' }],
    documents: [{ id: 'd', name: 'x.pdf' }],
    availability: { u: { name: 'Mama', hours: [] } },
    supply: { b: {}, d: { each: 1 } },
  });
  for (const meds of ['x', junk, null]) expect(safeCircle({ meds })).toEqual({});
});

it('leaves out junk in the care plan, and keeps a contact that can still be called', () => {
  const { profile } = safeCircle({ profile: {
    allergies: junk, rescuePlan: 'Call 911', diagnoses: junk, sideEffects: [junk, 'Dizzy'], behaviorKind: 'x', made: junk,
    contacts: [null, junk, { name: junk, phone: '555-0100' }],
  } });
  expect(profile).toEqual({ rescuePlan: 'Call 911', sideEffects: ['Dizzy'], contacts: [{ name: '', phone: '555-0100' }] });
  expect(safeCircle({ profile: { contacts: 'x' } })).toEqual({ profile: {} });
});

it('keeps a seizure log whatever else is in it', () => {
  expect(safeEntry({ id: 'e', type: 'seizure', occurredAt: now, seizureType: junk, triggers: [junk, null, 'heat'], rescueMedGiven: junk, attachments: [null, junk] }))
    .toEqual({ id: 'e', type: 'seizure', occurredAt: now, triggers: ['heat'], attachments: [] });
  expect(safeEntry(JSON.parse('{"type":"note","__proto__":{"a":1}}'))).toEqual({ type: 'note' });
});

import { expect, it } from 'vitest';
import { availableOn, cleanHours } from './availability.js';

const mon = new Date(2026, 11, 28, 12).getTime();
const h = (day, start, end) => ({ day, start, end });

it('lists who is free on a day, in time order, leaving out anyone who left', () => {
  const circle = { memberIds: ['a', 'b'], availability: {
    a: { name: 'Ana', hours: [h(1, '13:00', '17:00'), h(2, '09:00', '10:00')] }, b: { name: 'Bo', hours: [h(1, '08:00', '12:00')] }, c: { name: 'Gone', hours: [h(1, '07:00', '08:00')] },
  } };
  expect(availableOn(circle, mon)).toEqual([{ uid: 'b', name: 'Bo', start: '08:00', end: '12:00' }, { uid: 'a', name: 'Ana', start: '13:00', end: '17:00' }]);
  expect(availableOn({}, mon)).toEqual([]);
});

it('sorts hours, and refuses missing, empty or overlapping ones', () => {
  expect(cleanHours([h(0, '09:00', '10:00'), h(1, '13:00', '17:00'), h(1, '08:00', '13:00')])[0]).toEqual([h(1, '08:00', '13:00'), h(1, '13:00', '17:00'), h(0, '09:00', '10:00')]);
  expect(cleanHours([h(5, '22:00', '06:00')])[1]).toBeNull(); // overnight
  expect(cleanHours([h(1, '', '10:00')])[1]).toBe('Add a start and end time for Mon.');
  expect(cleanHours([h(1, '09:00', '09:00')])[1]).toMatch(/same time/);
  expect(cleanHours([h(1, '08:00', '12:00'), h(1, '11:00', '13:00')])[1]).toBe('Mon’s hours overlap.');
  expect(cleanHours([h(1, '20:00', '06:00'), h(1, '22:00', '23:00')])[1]).toBe('Mon’s hours overlap.');
});

import { expect, it } from 'vitest';
import { formatPhone } from './phone.js';

it('puts the dashes in as a US number is typed', () => {
  const typed = '9855550142'.split('').reduce((all, d) => [...all, formatPhone((all.at(-1) || '') + d)], []);
  expect(typed).toEqual(['9', '98', '985', '985-5', '985-55', '985-555', '985-555-0', '985-555-01', '985-555-014', '985-555-0142']);
  expect(formatPhone('(985) 555-0142')).toBe('985-555-0142');
  expect(formatPhone('1 985 555 0142')).toBe('1-985-555-0142');
  expect(formatPhone('985-')).toBe('985'); // deleting backwards takes the dash too
});

it('leaves other countries, extensions, short codes and words alone', () => {
  for (const text of ['', '1', '911', '+44 20 7946 0958', '020 7946 0958', '985-555-0142 ext 3', '985-555-01425', '0412 345 678', 'call the office']) {
    expect(formatPhone(text)).toBe(text);
  }
});

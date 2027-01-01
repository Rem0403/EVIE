import { expect, it } from 'vitest';
import { cleanEmergencyNumber, emergencyNumberOf, guessEmergencyNumber } from './emergencyNumber.js';

it('uses the circle’s own number, and 911 for circles from before or with junk in it', () => {
  expect(emergencyNumberOf({ profile: { emergencyNumber: '999' } })).toBe('999');
  for (const circle of [undefined, {}, { profile: {} }, { profile: { emergencyNumber: '' } }, { profile: { emergencyNumber: '9;ext=1' } }, { profile: { emergencyNumber: 999 } }]) {
    expect(emergencyNumberOf(circle)).toBe('911');
  }
});

it('takes a short number and refuses anything else', () => {
  expect(cleanEmergencyNumber(' 1 1 2 ')).toEqual(['112', null]);
  expect(cleanEmergencyNumber('000')).toEqual(['000', null]);
  for (const bad of ['', '9', 'police', '985-555-0142', '*67', undefined]) expect(cleanEmergencyNumber(bad)).toEqual([null, 'Enter your local emergency number, like 911 or 112.']);
});

it('guesses from the time zone, and doesn’t guess where it isn’t sure', () => {
  const zones = {
    'America/Chicago': '911', 'America/Indiana/Knox': '911', 'America/Toronto': '911', 'Europe/London': '999', 'Europe/Paris': '112',
    'Australia/Sydney': '000', 'Pacific/Auckland': '111', 'Asia/Kolkata': '112',
  };
  for (const [zone, number] of Object.entries(zones)) expect(guessEmergencyNumber(zone), zone).toBe(number);
  for (const zone of ['America/Sao_Paulo', 'America/Lima', 'Europe/Oslo', 'Africa/Lagos', 'Asia/Tokyo', 'UTC', 'constructor', '']) expect(guessEmergencyNumber(zone), zone).toBe('');
});

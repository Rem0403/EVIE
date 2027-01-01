import { describe, expect, it } from 'vitest';
import { cleanContacts, contactLabel, planIdError, missingEmergencyInfo } from './careplan.js';

describe('cleanContacts', () => {
  it('trims, drops empty rows and keeps the role', () => {
    expect(cleanContacts([
      { name: ' Dr. Patel ', role: 'doctor', doctorType: 'sleep', phone: ' 985-555-0110 ' },
      { name: '', role: 'family', phone: '' },
      { name: 'Mom', role: 'family', doctorType: '', phone: '985-555-0111' },
    ])).toEqual([[
      { name: 'Dr. Patel', role: 'doctor', doctorType: 'sleep', phone: '985-555-0110' }, { name: 'Mom', role: 'family', phone: '985-555-0111' },
    ], null]);
  });
  it('turns the old Neurologist role into a kind of doctor', () => {
    const old = { name: 'Dr. Patel', role: 'neurologist', phone: '985-555-0110' };
    expect(cleanContacts([old])[0]).toEqual([{ ...old, role: 'doctor', doctorType: 'neurologist' }]);
    expect(contactLabel(old)).toBe('Neurologist');
    expect(contactLabel({ role: 'doctor' })).toBe('Doctor');
    expect(contactLabel({ role: 'doctor', doctorType: 'primary' })).toBe('Primary care');
    expect(contactLabel({ role: 'school' })).toBe('School');
  });
  it('needs a name and a callable phone number', () => {
    expect(cleanContacts([{ name: '', role: 'family', phone: '555-0100' }])[1]).toBe('Give each contact a name.');
    expect(cleanContacts([{ name: 'Grandma', role: 'family', phone: 'ask Mom' }])[1]).toBe('Add a phone number for Grandma.');
  });
});

describe('planIdError', () => {
  const profile = { helps: 'Headphones', allergies: 'Penicillin' };
  it('is fine for ordinary care details', () => {
    expect(planIdError(profile, [{ name: 'Keppra', dose: '250 mg', purpose: 'Seizures', notes: 'With food' }], [{ name: 'Ms. Lee' }])).toBeNull();
  });
  it('refuses an ID number anywhere in the plan', () => {
    expect(planIdError({ ...profile, routine: 'Medicaid ID 12345678901' }, [], [])).toMatch(/Social Security or Medicaid/);
    expect(planIdError(profile, [{ name: 'Keppra', notes: 'SSN 123-45-6789' }], [])).toMatch(/ID numbers/);
    expect(planIdError(profile, [], [{ name: 'Dr. Lee', doctorType: 'Medicaid 12345678901' }])).toMatch(/ID numbers/);
  });
});

it('says what Emergency info is still missing', () => {
  expect(missingEmergencyInfo({})).toEqual(['emergency contacts', 'the seizure plan']);
  expect(missingEmergencyInfo({ profile: { contacts: [{}] } })).toEqual(['the seizure plan']);
  expect(missingEmergencyInfo({ profile: { contacts: [{}], rescuePlan: 'x' } })).toEqual([]);
});

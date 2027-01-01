import { telHref } from './resources.js';
import { findIdNumber, ID_NUMBER_MESSAGE } from './privacy.js';
import { labelOf } from './format.js';

export const CONTACT_ROLES = [
  ['family', 'Family'],
  ['caregiver', 'Caregiver'],
  ['doctor', 'Doctor'],
  ['therapist', 'Therapist'],
  ['caseworker', 'Case worker'],
  ['school', 'School'],
  ['other', 'Other'],
];
export const DOCTOR_TYPES = [
  ['primary', 'Primary care'],
  ['pediatrician', 'Pediatrician'],
  ['neurologist', 'Neurologist'],
  ['epileptologist', 'Epileptologist'],
  ['developmental', 'Developmental pediatrician'],
  ['psychiatrist', 'Psychiatrist'],
  ['sleep', 'Sleep doctor'],
  ['gastro', 'Gastroenterologist'],
  ['cardiologist', 'Cardiologist'],
  ['dentist', 'Dentist'],
];

// Neurologist used to be a role of its own; it's now a kind of doctor.
export const contactKind = (c) => (c.role === 'neurologist'
  ? { role: 'doctor', doctorType: 'neurologist' }
  : { role: c.role || 'family', ...(c.role === 'doctor' && c.doctorType && { doctorType: c.doctorType }) });
export function contactLabel(c) {
  const { role, doctorType } = contactKind(c);
  return doctorType ? labelOf(DOCTOR_TYPES, doctorType) : labelOf(CONTACT_ROLES, role);
}

// Emergency contacts: each needs a name and a phone number someone can actually call.
export function cleanContacts(rows) {
  const contacts = rows
    .map((c) => ({ name: c.name.trim(), ...contactKind(c), phone: c.phone.trim() }))
    .filter((c) => c.name || c.phone);
  const unnamed = contacts.find((c) => !c.name);
  if (unnamed) return [null, 'Give each contact a name.'];
  const noPhone = contacts.find((c) => !telHref(c.phone));
  if (noPhone) return [null, `Add a phone number for ${noPhone.name}.`];
  return [contacts, null];
}

// What a babysitter or paramedic would look for on Emergency info and not find.
export function missingEmergencyInfo(circle) {
  const p = circle.profile || {};
  return [!p.contacts?.length && 'emergency contacts', !p.rescuePlan && 'the seizure plan'].filter(Boolean);
}

// Refuse a care plan that contains something that looks like an ID number (see privacy.js).
export function planIdError(profile, meds, contacts) {
  const text = [
    profile.diagnosisOther, profile.helps, profile.avoid, profile.allergies, profile.rescuePlan, profile.routine,
    ...meds.flatMap((m) => [m.name, m.dose, m.purpose, m.notes]),
    ...contacts.flatMap((c) => [c.name, c.doctorType]),
  ].join('\n');
  return findIdNumber(text) ? ID_NUMBER_MESSAGE : null;
}

import { deleteField } from 'firebase/firestore';
import { findIdNumber, ID_NUMBER_MESSAGE } from './privacy.js';

// How someone is involved with the person a circle is for. It changes what they're shown first,
// never what they can see. Kept on their member record (firestore.rules checks the values).
export const INVOLVEMENT_OPTIONS = [['care', 'I help care for them'], ['family', 'Family or friend'], ['other', 'Other']];
const LABELS = { care: 'Caregiver', family: 'Family or friend' };
const NOTE_MAX = 40;

// [answer to save, error]: the note goes with Other only.
export function cleanInvolvement(involvement, note = '') {
  if (!LABELS[involvement] && involvement !== 'other') return [null, 'Choose how you’re involved.'];
  if (involvement !== 'other') return [{ involvement }, ''];
  const text = note.trim();
  if (!text) return [null, 'Say how you know them.'];
  if (text.length > NOTE_MAX) return [null, `Keep it to ${NOTE_MAX} characters.`];
  if (findIdNumber(text)) return [null, ID_NUMBER_MESSAGE];
  return [{ involvement, involvementNote: text }, ''];
}

// "Caregiver", "Family or friend", their own words for Other, or '' for no answer.
export const involvementLabel = (m) => (m.involvement === 'other' ? m.involvementNote || '' : LABELS[m.involvement] || '');

// For updating your record: switching away from Other removes the old note.
export const involvementPatch = (answer) => ({ involvementNote: deleteField(), ...answer });

// More → Help: caregivers get what to do on a shift, everyone else where to look.
// Each row opens the real place (App wires the actions).
export function welcomeRows(involvement, person) {
  if (involvement === 'care') {
    return [
      { id: 'seizure', action: 'emergency', title: 'If a seizure starts', text: `${person}’s seizure plan, and how to time it.` },
      { id: 'log', action: 'log', title: 'Log what happens', text: 'Doses, sleep, behavior or a note. Everyone sees it.' },
      { id: 'shift', action: 'handoff', title: 'Starting a shift', text: `Tap Take over on the card about who’s with ${person}, so everyone knows.` },
    ];
  }
  return [
    { id: 'timeline', action: 'timeline', title: `See how ${person}’s doing`, text: 'Everything the circle logs shows up here.' },
    { id: 'emergency', action: 'emergency', title: `${person}’s Emergency info`, text: `What to do if you’re with ${person} and a seizure starts.` },
  ];
}

export const SEIZURE_TIP = 'Tap Seizure the moment one starts. EVIE times it and walks you through what to note.';

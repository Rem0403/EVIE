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

// The welcome card for someone who joined: caregivers get what to do on a shift, everyone else
// (and anyone who hasn't answered) where to look. Each row opens the real place (Timeline wires actions).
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

// Remembered on this phone only, like "Hide this list". If the phone blocks storage they're
// remembered until the app reloads, so Got it still lets the Seizure tip show.
const blockedFlags = new Set();
function flag(key, set) {
  try {
    if (set) localStorage.setItem(key, '1');
    return localStorage.getItem(key) === '1';
  } catch {
    if (set) blockedFlags.add(key);
    return blockedFlags.has(key);
  }
}
export const isWelcomeHidden = (circleId) => flag(`evie.welcome.hidden.${circleId}`);
export const hideWelcome = (circleId) => flag(`evie.welcome.hidden.${circleId}`, true);
export const isTipSeen = () => flag('evie.seizureTip.seen');
export const markTipSeen = () => flag('evie.seizureTip.seen', true);

export const SEIZURE_TIP = 'Tap Seizure the moment one starts. EVIE times it and walks you through what to note.';

// The tip over the Seizure button: Home only, nothing open over it, after the welcome card, once per phone.
// welcomeShowing is undefined until your member record loads, so the tip can't flash before the card.
export const showSeizureTip = ({ screen, sheetOpen, welcomeShowing, seen }) => screen === 'home' && !sheetOpen && welcomeShowing === false && !seen;

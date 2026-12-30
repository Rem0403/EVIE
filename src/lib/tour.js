import { SEIZURE_TIP } from './involvement.js';

// The optional tour on Home. Nobody is put through it: Home asks once ("New to EVIE?"), and More → Help
// starts it any time. Remembered on this phone: nothing yet = ask, a number = the step they're on
// (so it's still there after a step opens another screen), 'done' = finished or No thanks.
const KEY = 'evie.tour';
let blocked = null; // when the phone blocks storage: remembered until the app reloads

export function tourState() {
  let saved = blocked;
  try {
    saved = localStorage.getItem(KEY) ?? blocked;
  } catch { /* use what's in memory */ }
  if (saved === null) return 'ask';
  return /^\d+$/.test(saved) ? Number(saved) : 'done';
}

export function saveTour(state) {
  blocked = String(state);
  try {
    localStorage.setItem(KEY, blocked);
    blocked = null;
  } catch { /* kept in memory */ }
  return state;
}

// The tour's steps. Setting up what's still missing comes last, and only for whoever started the
// circle or helps with care. An action opens the real place; canHandoff: that card is on Home.
export function tourSteps({ circle, uid, involvement, canHandoff }) {
  const person = circle.personName;
  const steps = [
    { id: 'seizure', title: 'Time a seizure', text: SEIZURE_TIP },
    { id: 'emergency', title: 'Emergency info', text: `${person}’s contacts, seizure plan and allergies, for a babysitter or paramedic.`, action: 'emergency', button: 'See it' },
    { id: 'log', title: 'Log what happens', text: 'Tap + in the bar below for a dose, sleep, behavior or a note. Everyone sees it.', action: 'log', button: 'Try it' },
    ...(canHandoff ? [{ id: 'shift', title: 'Starting a shift', text: `Tap Take over on the card about who’s with ${person}, so everyone knows.`, action: 'handoff', button: 'Show me' }] : []),
    { id: 'timeline', title: `See how ${person}’s doing`, text: 'Everything the circle logs shows up on the Timeline, further down Home.', action: 'timeline', button: 'Show me' },
  ];
  const helpsSetUp = !circle.memberIds?.length || circle.memberIds[0] === uid || involvement === 'care';
  return helpsSetUp ? [...steps, ...setupLeft(circle)] : steps;
}

function setupLeft(circle) {
  const p = circle.profile || {};
  return [
    !circle.meds?.length && { id: 'meds', title: 'Add daily medications', text: 'Then everyone can see which doses were given today.', action: 'meds', button: 'Add' },
    !(p.contacts?.length && p.rescuePlan) && { id: 'plan', title: 'Add contacts and the seizure plan', text: 'They make up the Emergency info a babysitter or paramedic sees first.', action: 'carePlan', button: 'Add' },
    !(circle.memberIds?.length > 1) && { id: 'invite', title: 'Invite family and caregivers', text: 'Share the code so everyone logs to the same timeline.', action: 'invite', button: 'Invite' },
  ].filter(Boolean);
}

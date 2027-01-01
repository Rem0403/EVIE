// The tour's stops: what each part of EVIE is for. at: what it lights up on Home.
export const TOUR = [
  { at: '.nav-seizure', title: 'Seizure timer', text: 'Tap Seizure the moment one starts. It times it, then asks what you saw.' },
  { at: '.nav-log', title: 'Log', text: 'Tap + for medication, side effects, sleep, behavior, goals and notes.' },
  { at: '.emergency-row', title: 'Emergency info', text: 'The emergency number, seizure plan, contacts and allergies. It works offline.' },
  { at: '.summary-card.tint-med', title: 'Medications', text: 'What’s due and who gave it. Mark each dose Given or Missed right here.' },
  { at: '.schedule-btn', title: 'Caregiver schedule', text: 'Who’s helping each day, and when others are free.' },
  { at: '.timeline-section', title: 'Timeline', text: 'Everything anyone logs, by day, on every phone in the circle.' },
  { at: '.nav-summary', title: 'Care summary', text: 'Patterns over time, and a PDF for the doctor.' },
  { at: '.nav-more', title: 'More', text: 'The care plan, goals, questions for the doctor, reminders and support.' },
];

const GAP = 12;

// Where the light goes around `r` (a DOMRect), and which side of it the card goes. Something taller than what's left
// beside the card is lit only as far as the card, so the two never overlap. screen: { width, height }.
export function spotAround(r, cardHeight, screen) {
  const pad = 6;
  const left = Math.max(r.left - pad, 4);
  const right = Math.min(r.right + pad, screen.width - 4);
  const need = cardHeight + 2 * GAP;
  let top = Math.max(r.top - pad, 4);
  let bottom = Math.min(r.bottom + pad, screen.height - 4);
  const above = top >= need && (screen.height - bottom < need || top > screen.height - bottom);
  if (!above) bottom = Math.min(bottom, screen.height - need);
  return {
    hole: { left, top, width: right - left, height: Math.max(bottom - top, 0) },
    card: above ? { bottom: screen.height - top + GAP } : { top: bottom + GAP },
  };
}

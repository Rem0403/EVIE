// What's left to do after starting or joining a circle, kept on this phone so closing EVIE (to look a number up)
// picks up where it was. step: 'invite', 'team' or 'meds' (screens/Onboarding.jsx), then 'tour', which Home asks
// about once. contacts and meds: the rows as typed so far. Cleared with the rest of EVIE's data (lib/wipe.js).
const KEY = 'evie.onboarding';

export function loadOnboarding(circleId) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.circleId === circleId ? saved : null;
  } catch {
    return null;
  }
}

export function saveOnboarding(onboarding) {
  try {
    if (onboarding) localStorage.setItem(KEY, JSON.stringify(onboarding));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage full or unavailable: it just won't survive closing the app */
  }
}

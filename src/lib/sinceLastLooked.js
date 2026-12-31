// "Since you last looked": what others logged on this circle between your last visit on this
// phone and this one. Not a notification, and says nothing about urgency: a plain catch-up until
// push alerts exist (project E in the decision log).
import { dayLabel, formatTime, medChangeText, toLocalInput } from './format.js';

const key = (circleId) => `evie.lastSeen.${circleId}`;

// The previous visit's time (null on the first), and remembers this one.
export function takeLastSeen(circleId, now = Date.now()) {
  let before = null;
  try {
    before = Number(localStorage.getItem(key(circleId))) || null;
    localStorage.setItem(key(circleId), String(now));
  } catch {
    // Storage blocked: no card, nothing else breaks.
  }
  return before;
}

// "today at 3:40 PM", "yesterday at 3:40 PM", "on Mon, Dec 14 at 3:40 PM".
function when(ms, now) {
  const day = dayLabel(ms, now);
  const on = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : `on ${day}`;
  return `${on} at ${formatTime(ms)}`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const dateOf = (ms) => toLocalInput(ms).slice(0, 10);

// Lines for the card, in a fixed order, or null when there's nothing new (or no earlier visit).
// Only entries others logged after `since` and before this visit (`until`), so the card doesn't
// grow while the app is open. Goes by when an entry was logged (createdAt), so a dose marked missed
// hours after its time still counts; entries from before createdAt existed go by occurredAt.
const loggedAt = (e) => e.createdAt ?? e.occurredAt;

export function sinceLastLooked(entries, resources, since, myUid, until) {
  if (!since) return null;
  const fresh = entries
    .filter((e) => e.createdBy !== myUid && loggedAt(e) > since && loggedAt(e) <= until)
    .sort((a, b) => a.occurredAt - b.occurredAt);
  const lines = [];

  const seizures = fresh.filter((e) => e.type === 'seizure');
  if (seizures.length) {
    const last = seizures[seizures.length - 1];
    const what = seizures.length === 1 ? '1 seizure,' : `${seizures.length} seizures, the last`;
    lines.push({ type: 'seizure', text: `${what} ${when(last.occurredAt, until)}, logged by ${last.createdByName || 'someone'}` });
  }

  const missed = fresh.filter((e) => e.type === 'med' && e.status === 'missed').length;
  if (missed) lines.push({ type: 'med', text: `${plural(missed, 'dose', 'doses')} marked missed` });

  for (const e of fresh.filter((x) => x.type === 'medchange')) lines.push({ type: 'med', text: medChangeText(e) });
  const effects = fresh.filter((e) => e.type === 'sideeffect').length;
  if (effects) lines.push({ type: 'med', text: `${plural(effects, 'side effect', 'side effects')} logged` });

  const handoffs = fresh.filter((e) => e.type === 'handoff');
  if (handoffs.length) {
    const last = handoffs[handoffs.length - 1];
    lines.push({ type: 'handoff', text: `${last.createdByName || 'Someone'} took over ${when(last.occurredAt, until)}` });
  }

  // Next steps whose date arrived after the last visit's day: the ones already due then were seen.
  const [from, to] = [dateOf(since), dateOf(until)];
  const due = (resources || []).filter((r) => r.nextStep && r.nextDate && r.nextDate > from && r.nextDate <= to).length;
  if (due) lines.push({ type: 'followUp', text: `${plural(due, 'follow-up', 'follow-ups')} came due` });

  return lines.length ? lines : null;
}

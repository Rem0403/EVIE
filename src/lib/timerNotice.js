import { formatTime } from './format.js';
import { LONG_SEIZURE_SEC } from './summary.js';

// While a seizure is being timed: a badge on EVIE's icon, and a notification on the lock screen once
// someone leaves the app. Off until it's turned on in More, so the permission question never comes up
// during a seizure. Everything happens on this phone. A web app can't tick outside itself (iPhone Live
// Activities are for native apps), so it says when the timer started and when 5 minutes is.
const KEY = 'evie.timerNotice';
const TAG = 'evie-seizure-timer'; // one at a time: a newer one replaces it

const supported = () => 'Notification' in window && 'serviceWorker' in navigator;

// 'unsupported' (an iPhone needs EVIE on its home screen) | 'blocked' | 'on' | 'off'
export function noticeState() {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  try {
    return Notification.permission === 'granted' && localStorage.getItem(KEY) === 'on' ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

// Call straight from a tap: phones only show their question then.
export async function turnOnNotice() {
  const answer = await Notification.requestPermission();
  try {
    if (answer === 'granted') localStorage.setItem(KEY, 'on');
  } catch {
    /* storage unavailable: stays off */
  }
  return noticeState();
}

export function turnOffNotice() {
  clearTimerNotice();
  try { localStorage.removeItem(KEY); } catch { /* it was never saved */ }
  return noticeState();
}

// One after another, so coming straight back can't clear the notification before it's there.
// Nothing here may ever get in the way of the timer, so a failure is only logged.
let last = Promise.resolve();
const queue = (task) => { last = last.then(task).catch((err) => console.error('timer notice', err)); };

const hide = () => queue(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  for (const n of await reg?.getNotifications({ tag: TAG }) ?? []) n.close();
});
const show = (startMs) => queue(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  await reg?.showNotification('Seizure timer running', {
    body: `Started ${formatTime(startMs)}. 5 minutes is at ${formatTime(startMs + LONG_SEIZURE_SEC * 1000)}.`,
    tag: TAG,
    silent: true, // it's there to be seen, not to startle
    requireInteraction: true,
  });
});

// Follows a running timer; returns what to call when it stops.
export function followTimer(startMs) {
  if (noticeState() !== 'on') return () => {};
  queue(() => navigator.setAppBadge?.(1));
  const update = () => (document.visibilityState === 'hidden' ? show(startMs) : hide());
  update();
  document.addEventListener('visibilitychange', update);
  return () => {
    document.removeEventListener('visibilitychange', update);
    clearTimerNotice();
  };
}

// Also run when EVIE opens with no timer going, in case the phone closed it before it could tidy up.
export function clearTimerNotice() {
  if (noticeState() !== 'on') return;
  hide();
  queue(() => navigator.clearAppBadge?.());
}

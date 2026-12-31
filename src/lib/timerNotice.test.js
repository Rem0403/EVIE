// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearTimerNotice, followTimer, noticeState, turnOffNotice, turnOnNotice } from './timerNotice.js';

const T0 = new Date(2026, 11, 30, 12, 41).getTime();
let shown; // what the phone would be showing
let reg;
let visibility;
const settle = () => new Promise((r) => { setTimeout(r, 0); });
const go = async (state) => { visibility = state; document.dispatchEvent(new Event('visibilitychange')); await settle(); };

beforeEach(() => {
  localStorage.clear();
  shown = [];
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  reg = {
    showNotification: vi.fn(async (title, o) => { shown = [...shown.filter((n) => n.tag !== o.tag), { title, ...o, close() { shown = shown.filter((n) => n !== this); } }]; }),
    getNotifications: vi.fn(async ({ tag }) => shown.filter((n) => n.tag === tag)),
  };
  vi.stubGlobal('Notification', { permission: 'default', requestPermission: vi.fn(async () => { Notification.permission = 'granted'; return 'granted'; }) });
  Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: vi.fn(async () => reg) }, configurable: true });
  navigator.setAppBadge = vi.fn(async () => {});
  navigator.clearAppBadge = vi.fn(async () => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete navigator.serviceWorker;
  delete navigator.setAppBadge;
  delete navigator.clearAppBadge;
});

it('does nothing, and asks nothing, until it is turned on', async () => {
  expect(noticeState()).toBe('off');
  const stop = followTimer(T0);
  await go('hidden');
  stop();
  await settle();
  expect(Notification.requestPermission).not.toHaveBeenCalled();
  expect(reg.showNotification).not.toHaveBeenCalled();
  expect(navigator.setAppBadge).not.toHaveBeenCalled();
});

it('shows a badge while timing, and the notification only while EVIE is out of sight', async () => {
  expect(await turnOnNotice()).toBe('on');
  const stop = followTimer(T0);
  await settle();
  expect(navigator.setAppBadge).toHaveBeenCalledWith(1);
  expect(shown).toHaveLength(0);
  await go('hidden');
  expect(shown).toMatchObject([{ title: 'Seizure timer running', body: 'Started 12:41 PM. 5 minutes is at 12:46 PM.', silent: true }]);
  await go('visible');
  expect(shown).toHaveLength(0);
  expect(navigator.clearAppBadge).not.toHaveBeenCalled(); // still timing
  await go('hidden');
  stop();
  await settle();
  expect(shown).toHaveLength(0);
  expect(navigator.clearAppBadge).toHaveBeenCalled();
  await go('hidden');
  expect(shown).toHaveLength(0); // no longer following
});

it('never leaves the notification behind when someone comes straight back', async () => {
  await turnOnNotice();
  followTimer(T0);
  visibility = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  await go('visible');
  expect(reg.showNotification).toHaveBeenCalled();
  expect(shown).toHaveLength(0);
});

it('tidies up what a closed app left behind', async () => {
  await turnOnNotice();
  await reg.showNotification('Seizure timer running', { tag: 'evie-seizure-timer' });
  clearTimerNotice();
  await settle();
  expect(shown).toHaveLength(0);
  expect(navigator.clearAppBadge).toHaveBeenCalled();
});

it('stays off when the phone says no, and can be turned off again', async () => {
  await turnOnNotice();
  expect(turnOffNotice()).toBe('off');
  Notification.requestPermission = vi.fn(async () => { Notification.permission = 'denied'; return 'denied'; });
  expect(await turnOnNotice()).toBe('blocked');
  vi.unstubAllGlobals();
  expect(noticeState()).toBe('unsupported'); // e.g. an iPhone's browser tab
});

it('survives a phone that refuses, or has no badge', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await turnOnNotice();
  delete navigator.setAppBadge;
  delete navigator.clearAppBadge;
  reg.showNotification.mockRejectedValueOnce(new Error('no'));
  const stop = followTimer(T0);
  await go('hidden');
  expect(log).toHaveBeenCalledTimes(1);
  await go('visible');
  await go('hidden');
  expect(shown).toHaveLength(1); // the next one still works
  stop();
});

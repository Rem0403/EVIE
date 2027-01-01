// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/entries.js', () => ({ addEntry: vi.fn(() => 'e1') }));
vi.mock('../data/circles.js', () => ({ changeOwnChoice: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/clips.js', () => ({ attachClip: vi.fn() }));
vi.mock('../lib/timerNotice.js', () => ({ followTimer: vi.fn(() => stopFollowing) }));
const stopFollowing = vi.hoisted(() => vi.fn());

import LogSeizure from './LogSeizure.jsx';
import { addEntry } from '../data/entries.js';
import { changeOwnChoice } from '../data/circles.js';
import { followTimer } from '../lib/timerNotice.js';

const T0 = new Date(2026, 8, 26, 7, 0).getTime();
const props = () => ({ circle: { id: 'c1' }, me: { uid: 'u1', name: 'Remy' }, onDone: vi.fn() });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ now: T0 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('lets the user pick an existing video instead of forcing the camera', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByText('Next'));
  const input = document.querySelector('input[type=file]');
  expect(input.hasAttribute('capture')).toBe(false);
});

it('saves only once when Save is tapped twice quickly', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  const save = screen.getByText('Save seizure');
  fireEvent.click(save);
  fireEvent.click(save);
  expect(addEntry).toHaveBeenCalledTimes(1);
});

it('keeps timing a seizure in progress across a reload', () => {
  render(<LogSeizure {...props()} />);
  cleanup(); // tab reloaded / evicted
  vi.setSystemTime(T0 + 90_000);
  render(<LogSeizure {...props()} />);
  expect(screen.getByText('01:30')).toBeTruthy();
});

it('keeps a stopped seizure across a reload', () => {
  render(<LogSeizure {...props()} />);
  vi.setSystemTime(T0 + 45_000);
  fireEvent.click(screen.getByText('Stop'));
  cleanup();
  vi.setSystemTime(T0 + 300_000);
  render(<LogSeizure {...props()} />);
  expect(screen.getByText('Seizure · 45s')).toBeTruthy();
});

it('forgets the draft once the seizure is saved', () => {
  render(<LogSeizure {...props()} />);
  vi.setSystemTime(T0 + 45_000);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByText('Save seizure'));
  cleanup();
  render(<LogSeizure {...props()} />);
  expect(screen.getByText('00:00')).toBeTruthy();
});

it('has the lock screen follow the timer, by its corrected start, only until Stop', () => {
  render(<LogSeizure {...props()} />);
  expect(followTimer).toHaveBeenLastCalledWith(T0);
  fireEvent.click(screen.getByText('+30s'));
  expect(followTimer).toHaveBeenLastCalledWith(T0 - 30_000);
  stopFollowing.mockClear();
  fireEvent.click(screen.getByText('Stop'));
  expect(stopFollowing).toHaveBeenCalledTimes(1);
  expect(followTimer).toHaveBeenCalledTimes(2);
});

it('alerts at 5 minutes, not before', () => {
  render(<LogSeizure {...props()} />);
  act(() => vi.advanceTimersByTime(299_000));
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => vi.advanceTimersByTime(1_000));
  expect(screen.getByRole('alert').textContent).toMatch(/5 minutes/);
  expect(document.querySelector('.timer.over')).toBeTruthy();
});

it('fills the bar toward 5 minutes and stops at full', () => {
  render(<LogSeizure {...props()} />);
  const bar = () => document.querySelector('.run-bar > span').style.transform;
  act(() => vi.advanceTimersByTime(150_000));
  expect(bar()).toBe('scaleX(0.5)');
  act(() => vi.advanceTimersByTime(300_000));
  expect(bar()).toBe('scaleX(1)');
});

it('walks through the steps and saves each answer', () => {
  render(<LogSeizure {...props()} />);
  vi.setSystemTime(T0 + 80_000);
  fireEvent.click(screen.getByText('Stop'));
  expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Focal/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  fireEvent.click(screen.getByText('Illness'));
  fireEvent.click(screen.getByText('Next'));
  fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: ' Sleepy after ' } });
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry).toHaveBeenCalledWith('c1', expect.objectContaining({
    durationSec: 80, seizureType: 'focal', rescueMedGiven: true, triggers: ['illness'], note: 'Sleepy after',
  }));
});

it('keeps a running list of earlier answers, and tapping one goes back to change it', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  expect(screen.queryByRole('list', { name: 'Your answers so far' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Focal/ }));
  const list = () => screen.getByRole('list', { name: 'Your answers so far' }).textContent;
  expect(list()).toBe('TypeFocal');
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByText('Fever'));
  fireEvent.click(screen.getByText('Illness'));
  fireEvent.click(screen.getByText('Next'));
  expect(list()).toMatch(/Rescue medSkipped/);
  expect(list()).toMatch(/Triggers.*Fever/);
  expect(list()).toMatch(/Illness/);
  fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: 'Sleepy' } });
  fireEvent.click(screen.getByRole('button', { name: 'Change Rescue med: Skipped' }));
  expect(screen.getByText('Step 2 of 4')).toBeTruthy();
  expect(list()).toMatch(/NotesSleepy/); // later answers aren't lost by going back
  expect(list()).not.toMatch(/Rescue/);
});

it('only makes Save stand out on the last step', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  const primary = () => screen.getByText('Save seizure').classList.contains('primary');
  expect(primary()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByText('Next'));
  expect(primary()).toBe(true);
});

it('saves straight after Stop with unanswered steps defaulted', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry).toHaveBeenCalledWith('c1', expect.objectContaining({
    seizureType: 'unknown', rescueMedGiven: false, triggers: [],
  }));
});

it('keeps the earlier answer when going back', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByRole('button', { name: /^Absence/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: /^Absence/ }).getAttribute('aria-pressed')).toBe('true');
});

it('shows each type with a short summary and a full guide behind the info button', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByRole('button', { name: 'About seizure types' }));
  const guide = screen.getByRole('dialog', { name: 'About seizure types' });
  expect(guide.textContent).toMatch(/postictal/);
  expect(guide.textContent).toMatch(/longer than 5 minutes/);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

// To the last step, with its menu open.
function toAfter(own = {}) {
  render(<LogSeizure {...props()} {...own} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByRole('button', { name: /^How are they now/ }));
}
const after = (name) => fireEvent.click(screen.getByRole('menuitemcheckbox', { name }));

it('records how they were afterward, and a seizure that happened during sleep', () => {
  toAfter();
  after('Sleepy or tired');
  after('Confused');
  after('Happened while asleep');
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry.mock.lastCall[1]).toMatchObject({ after: ['sleepy', 'confused'], duringSleep: true });
});

it('takes your own words after “Other:”, and keeps them for next time', () => {
  toAfter({ circle: { id: 'c1', profile: { seizureAfter: ['Humming'] } } });
  after('Humming');
  fireEvent.change(screen.getByLabelText('Other: How are they now?'), { target: { value: 'Wants the dog' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(changeOwnChoice).toHaveBeenCalledWith('c1', 'seizureAfter', { add: 'Wants the dog' });
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry.mock.lastCall[1]).toMatchObject({ after: ['Humming', 'Wants the dog'], duringSleep: undefined });
});

it('says to call for help when they can’t breathe well or won’t wake, and to check the plan when hurt', () => {
  toAfter();
  after('Hurt');
  expect(screen.getByRole('alert').textContent).toMatch(/Follow the seizure plan/);
  fireEvent.click(screen.getByRole('button', { name: /^How are they now/ }));
  after('Won’t wake up');
  expect(screen.getByRole('alert').textContent).toMatch(/Call emergency services now/);
  expect(screen.getByRole('link', { name: 'Call 911' }).getAttribute('href')).toBe('tel:911');
});

it('keeps the answer from a seizure that was being logged before the menu existed', () => {
  localStorage.setItem('evie.seizureDraft', JSON.stringify({ startMs: T0 - 60000, stopMs: T0, step: 4, duringSleep: true, savedAt: T0 }));
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry.mock.lastCall[1].duringSleep).toBe(true);
});

it('opens emergency info over the timer without stopping it', () => {
  render(<LogSeizure {...{ ...props(), circle: { id: 'c1', profile: { allergies: 'Penicillin' } } }} />);
  fireEvent.click(screen.getByText('Emergency info'));
  expect(screen.getByRole('dialog', { name: 'Emergency info' }).textContent).toMatch(/Penicillin/);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Stop')).toBeTruthy(); // only the sheet closes; the timer is still running
  fireEvent.click(screen.getByText('Emergency info'));
  act(() => vi.advanceTimersByTime(3_000));
  expect(screen.getByText('00:03')).toBeTruthy();
});

it('keeps answers given after Stop if the app closes (e.g. while filming a clip)', () => {
  render(<LogSeizure {...props()} />);
  fireEvent.click(screen.getByText('Stop'));
  fireEvent.click(screen.getByRole('button', { name: /^Focal/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
  fireEvent.click(screen.getByText('Fever'));
  cleanup(); // app closed and reopened
  render(<LogSeizure {...props()} />);
  expect(screen.getByText('Step 3 of 4')).toBeTruthy();
  expect(screen.getByText('Fever').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry).toHaveBeenCalledWith('c1', expect.objectContaining({ seizureType: 'focal', rescueMedGiven: true, triggers: ['fever'] }));
});

it('logs one that’s already over: when it was and how long, with no timer', () => {
  const p = props();
  render(<LogSeizure {...p} past />);
  expect(screen.queryByText('Stop')).toBeNull();
  expect(followTimer).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2026-09-25T21:30' } });
  fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Seconds'), { target: { value: '30' } });
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByText('Seizure · 1m 30s')).toBeTruthy();
  expect(screen.queryByText('Resume')).toBeNull();
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ occurredAt: new Date(2026, 8, 25, 21, 30).getTime(), durationSec: 90 });
  expect(p.onDone).toHaveBeenCalled();
});

it('leaves the length out when nobody knows it, and refuses the future', () => {
  render(<LogSeizure {...props()} past />);
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2026-09-27T09:00' } });
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByRole('alert').textContent).toBe("It can't end in the future.");
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2026-09-25T21:30' } });
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByText('Seizure · Length unknown')).toBeTruthy();
  cleanup(); // the app was closed: it comes back as a past one, even from the Seizure button
  render(<LogSeizure {...props()} />);
  expect(screen.queryByText('Resume')).toBeNull();
  fireEvent.click(screen.getByText('Save seizure'));
  expect(addEntry.mock.calls[0][1].durationSec).toBeUndefined();
});

it('asks how they were after an old one, without telling anyone to call now', () => {
  render(<LogSeizure {...props()} past />);
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2026-09-20T21:30' } });
  fireEvent.click(screen.getByText('Next'));
  for (const name of ['Skip', 'Skip', 'Next']) fireEvent.click(screen.getByText(name));
  fireEvent.click(screen.getByRole('button', { name: /^How were they after\?/ }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /breathing/i }));
  expect(screen.queryByText('Call 911')).toBeNull();
});

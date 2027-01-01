// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../data/entries.js', () => ({ addEntriesBatch: vi.fn(), addEntry: vi.fn() }));
vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn() }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../data/resources.js', () => ({ addResource: vi.fn() }));

import Timeline from './Timeline.jsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const props = { circle: { id: 'c1', personName: 'Evie', joinCode: 'ABC123' }, me: { uid: 'u1', name: 'Remy' }, entries: [] };

// Ticks a kind in the timeline's filter menu (or unticks it).
const pick = (kind) => {
  fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: kind }));
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
};

it('shows placeholder cards, not "Nothing logged yet", while entries are still loading', () => {
  const { container } = render(<Timeline {...props} loading />);
  expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
  expect(screen.queryByText(/Nothing logged yet/)).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('Loading the timeline…');
  expect(container.querySelectorAll('.sk-circle').length).toBe(3);
});

it('holds the places of the home tiles and cards while loading, so Emergency info stays put', () => {
  const { container } = render(<Timeline {...props} loading />);
  const bento = container.querySelector('.bento');
  expect(bento.querySelectorAll('.tile.skeleton')).toHaveLength(2);
  expect(bento.querySelectorAll('.summary-card.skeleton')).toHaveLength(2);
  expect(screen.queryByText('Seizures this week')).toBeNull();
  expect(screen.getAllByRole('status')).toHaveLength(1); // one announcement for the whole screen
});

it('shows the empty message once loaded with no entries', () => {
  const { container } = render(<Timeline {...props} loading={false} />);
  expect(container.querySelector('.skeleton')).toBeNull();
  expect(screen.getByText(/Nothing logged yet/)).toBeTruthy();
});

it('shows everything until a kind is ticked in the filter, several at once, and clears with a second tap', () => {
  const entries = [
    { id: 'a', type: 'seizure', occurredAt: Date.now() - 1000, durationSec: 30, createdByName: 'Mom' },
    { id: 'b', type: 'note', occurredAt: Date.now() - 2000, note: 'Calm afternoon', createdByName: 'Dad' },
  ];
  render(<Timeline {...props} entries={entries} loading={false} />);
  expect(screen.queryByRole('button', { name: 'All' })).toBeNull();
  expect(screen.getByRole('button', { name: /: 2 entries \(Seizures, Notes\)$/ })).toBeTruthy();
  pick('Seizures');
  expect(screen.getByRole('button', { name: /: 1 entry$/ })).toBeTruthy();
  pick('Notes');
  expect(screen.getByRole('button', { name: /: 2 entries \(Seizures, Notes\)$/ })).toBeTruthy();
  pick('Seizures');
  pick('Notes');
  expect(screen.getByRole('button', { name: 'Filter All entries' })).toBeTruthy();
});

it('logs sleep or a past seizure from the + on its tile', () => {
  const onLogSleep = vi.fn();
  const onPastSeizure = vi.fn();
  render(<Timeline {...props} loading={false} onLogSleep={onLogSleep} onPastSeizure={onPastSeizure} />);
  fireEvent.click(screen.getByRole('button', { name: 'Log sleep' }));
  expect(onLogSleep).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Log a past seizure' }));
  expect(onPastSeizure).toHaveBeenCalled();
});

it('keeps Emergency info on home', () => {
  render(<Timeline {...props} loading={false} />);
  expect(screen.getByRole('button', { name: /Emergency info/ })).toBeTruthy();
});

it('shows a still loading placeholder, marked busy', () => {
  const { container } = render(<Timeline {...props} loading />);
  expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
});

it('offers older entries only when the circle is older than what is loaded', () => {
  const onShowOlder = vi.fn();
  const old = { ...props.circle, createdAt: Date.now() - 400 * 24 * 3600 * 1000 };
  render(<Timeline {...props} circle={old} loading={false} historyDays={30} onShowOlder={onShowOlder} />);
  expect(screen.getByText('Nothing logged in the last 30 days.')).toBeTruthy();
  expect(screen.getByText('Showing the last 30 days.')).toBeTruthy();
  fireEvent.click(screen.getByText('Show older entries'));
  expect(onShowOlder).toHaveBeenCalledWith(90);
  cleanup();
  render(<Timeline {...props} circle={{ ...props.circle, createdAt: Date.now() - 1000 }} loading={false} historyDays={30} onShowOlder={onShowOlder} />);
  expect(screen.queryByText('Show older entries')).toBeNull();
  expect(screen.getByText(/Nothing logged yet/)).toBeTruthy();
});

const DAY = 24 * 3600 * 1000;
// Calendar tests run on a fixed day so "yesterday" never falls in last month: Wed Dec 16 2026, 3 PM.
const atFixedDay = () => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 16, 15)); };
const noon = (daysAgo, hour = 12) => { const d = new Date(); d.setHours(hour, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return d.getTime(); };

it('shows the activity calendar alone under the Timeline heading, on this month, with a hint', () => {
  atFixedDay();
  const entries = [
    { id: 'a', type: 'note', occurredAt: noon(2), note: 'Two days ago', createdByName: 'Mom' },
    { id: 'b', type: 'note', occurredAt: noon(1), note: 'Yesterday note', createdByName: 'Dad' },
  ];
  const { container } = render(<Timeline {...props} entries={entries} loading={false} historyDays={30} />);
  const section = container.querySelector('.timeline-section');
  const cal = screen.getByRole('group', { name: 'Activity calendar' });
  expect(section.contains(cal)).toBe(true);
  expect(section.querySelector('.filters').compareDocumentPosition(cal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy();
  expect(screen.queryByText('Yesterday note')).toBeNull(); // cards only in the day's modal
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('opens a tapped day’s cards in a modal, and closes it again', () => {
  atFixedDay();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
  vi.setSystemTime(new Date(2026, 11, 16, 15));
  const entries = [
    { id: 'a', type: 'note', occurredAt: noon(2), note: 'Two days ago', createdByName: 'Mom' },
    { id: 'b', type: 'note', occurredAt: noon(1), note: 'Yesterday note', createdByName: 'Dad' },
  ];
  const onOpen = vi.fn();
  render(<Timeline {...props} entries={entries} loading={false} historyDays={30} onOpen={onOpen} />);
  const older = screen.getByRole('button', { name: 'Monday, Dec 14: 1 entry (Notes)' });
  fireEvent.click(older);
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toMatch(/Two days ago/);
  expect(dialog.textContent).not.toMatch(/Yesterday note/);
  fireEvent.click(screen.getByText('Two days ago'));
  expect(onOpen).toHaveBeenCalledWith('a');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  act(() => vi.advanceTimersByTime(320));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('steps to the next and previous days with entries inside the modal, skipping empty days', () => {
  atFixedDay();
  const entries = [
    { id: 'a', type: 'note', occurredAt: noon(5), note: 'Five days ago', createdByName: 'Mom' },
    { id: 'b', type: 'note', occurredAt: noon(1), note: 'Yesterday note', createdByName: 'Dad' },
  ];
  render(<Timeline {...props} entries={entries} loading={false} historyDays={30} />);
  fireEvent.click(screen.getByRole('button', { name: /Dec 15/ }));
  expect(screen.getByRole('button', { name: 'Next day' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
  expect(screen.getByRole('dialog', { name: 'Friday, Dec 11 · 1 entry' }).textContent).toMatch(/Five days ago/);
  expect(screen.getByRole('button', { name: 'Previous day' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
  expect(screen.getByRole('dialog', { name: 'Tuesday, Dec 15 · 1 entry' })).toBeTruthy();
});

it('shows only the chosen type in the modal when a type chip is on', () => {
  atFixedDay();
  const entries = [
    { id: 'a', type: 'seizure', occurredAt: noon(1, 9), durationSec: 30, createdByName: 'Mom' },
    { id: 'b', type: 'note', occurredAt: noon(1), note: 'Calm', createdByName: 'Dad' },
  ];
  render(<Timeline {...props} entries={entries} loading={false} historyDays={30} />);
  const { container } = { container: document.body };
  expect(container.querySelector('.cal').className).toMatch(/heat-all/);
  pick('Seizures');
  expect(container.querySelector('.cal').className).toMatch(/heat-seizure/);
  fireEvent.click(screen.getByRole('button', { name: /: 1 entry$/ }));
  expect(screen.getByRole('dialog').querySelectorAll('.day-modal-cards > *')).toHaveLength(1);
  expect(screen.getByRole('dialog').textContent).not.toMatch(/Calm/);
});

it('goes back a month, loading older history when it has to, and stops at this month going forward', () => {
  atFixedDay();
  const onShowOlder = vi.fn();
  const old = { ...props.circle, createdAt: Date.now() - 400 * DAY };
  const entries = [{ id: 'a', type: 'note', occurredAt: noon(1), note: 'Recent', createdByName: 'Mom' }];
  const { rerender } = render(<Timeline {...props} circle={old} entries={entries} loading={false} historyDays={30} onShowOlder={onShowOlder} />);
  expect(screen.getByRole('button', { name: 'Next month' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(screen.getByRole('heading', { name: 'November 2026' })).toBeTruthy();
  expect(onShowOlder).toHaveBeenCalledWith(90); // Nov 1 is 46 days back
  expect(screen.getByRole('status').textContent).toBe('Loading…');
  const older = [...entries, { id: 'b', type: 'note', occurredAt: new Date(2026, 10, 5, 12).getTime(), note: 'In November', createdByName: 'Dad' }];
  rerender(<Timeline {...props} circle={old} entries={older} loading={false} historyDays={90} onShowOlder={onShowOlder} />);
  expect(screen.queryByText('Loading…')).toBeNull();
  expect(screen.getByRole('button', { name: 'Thursday, Nov 5: 1 entry (Notes)' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy();
});

it('goes back before the circle began, with nothing more to load', () => {
  atFixedDay();
  const entries = [{ id: 'a', type: 'note', occurredAt: noon(1), note: 'Hi', createdByName: 'Mom' }];
  const onShowOlder = vi.fn();
  render(<Timeline {...props} circle={{ ...props.circle, createdAt: Date.now() - 5 * DAY }} entries={entries} loading={false} historyDays={30} onShowOlder={onShowOlder} />);
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(screen.getByRole('heading', { name: 'November 2026' })).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Year' }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous year' }));
  expect(screen.getByRole('heading', { name: '2025' })).toBeTruthy();
  expect(onShowOlder).not.toHaveBeenCalled();
});

it('switches to a year of small months and opens a month from it', () => {
  atFixedDay();
  const old = { ...props.circle, createdAt: Date.now() - 400 * DAY };
  const entries = [{ id: 'a', type: 'note', occurredAt: noon(1), note: 'Hi', createdByName: 'Mom' }];
  const onShowOlder = vi.fn();
  render(<Timeline {...props} circle={old} entries={entries} loading={false} historyDays={30} onShowOlder={onShowOlder} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Year' }));
  expect(screen.getByRole('heading', { name: '2026' })).toBeTruthy();
  expect(onShowOlder).toHaveBeenCalledWith(365); // Jan 1 is 349 days back
  fireEvent.click(screen.getByRole('button', { name: /^Open March 2026/ }));
  expect(screen.getByRole('heading', { name: 'March 2026' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Month' }).getAttribute('aria-selected')).toBe('true');
});

it('hides the calendar while loading and when nothing is logged', () => {
  const { rerender } = render(<Timeline {...props} loading historyDays={0} />);
  expect(screen.queryByRole('group', { name: 'Activity calendar' })).toBeNull();
  // On the 30th or 31st the month reaches past 30 days, so it asks for older entries.
  rerender(<Timeline {...props} loading={false} historyDays={30} onShowOlder={() => {}} />);
  expect(screen.queryByRole('group', { name: 'Activity calendar' })).toBeNull();
});

it('offers the tour by itself right after starting or joining a circle, once', () => {
  vi.useFakeTimers();
  const onTourAsked = vi.fn();
  render(<Timeline {...props} loading={false} askTour onTourAsked={onTourAsked} />);
  fireEvent.click(screen.getByRole('button', { name: 'No thanks' }));
  act(() => { vi.runOnlyPendingTimers(); });
  expect(onTourAsked).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('otherwise has the tour only behind the i button', () => {
  render(<Timeline {...props} loading={false} />);
  expect(screen.queryByText(/tour/i)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'About EVIE' }));
  expect(screen.getByRole('dialog', { name: 'Would you like a small tour of the app and what each feature does?' })).toBeTruthy();
});

describe('Since you last looked', () => {
  const seizure = { id: 's1', type: 'seizure', occurredAt: Date.now() - 3600_000, createdBy: 'u2', createdByName: 'Sam', durationSec: 40 };
  const visit = { since: Date.now() - 86400_000, until: Date.now() };

  it('opens Home with what others logged, above the other cards', () => {
    const { container } = render(<Timeline {...props} entries={[seizure]} loading={false} visit={visit} onVisitDone={vi.fn()} />);
    const first = container.querySelector('.bento').firstElementChild;
    expect(first.classList.contains('since-card')).toBe(true);
    expect(within(first).getByText(/1 seizure, (today|yesterday) at .*, logged by Sam/)).toBeTruthy();
  });

  it('waits for entries, and isn’t there on a first visit', () => {
    const { container, rerender } = render(<Timeline {...props} entries={[seizure]} loading visit={visit} onVisitDone={vi.fn()} />);
    expect(container.querySelector('.since-card')).toBeNull();
    rerender(<Timeline {...props} entries={[seizure]} loading={false} visit={{ since: null, until: Date.now() }} onVisitDone={vi.fn()} />);
    expect(container.querySelector('.since-card')).toBeNull();
  });

  it('filters the timeline from a line, and Got it tells App', () => {
    const onVisitDone = vi.fn();
    render(<Timeline {...props} entries={[seizure]} loading={false} visit={visit} onVisitDone={onVisitDone} />);
    fireEvent.click(screen.getByRole('button', { name: /1 seizure/ }));
    expect(screen.getByRole('button', { name: 'Filter Seizures' })).toBeTruthy();
    fireEvent.click(within(document.querySelector('.since-card')).getByRole('button', { name: 'Got it' }));
    expect(onVisitDone).toHaveBeenCalled();
  });
});

it('still warns on Home that reminders are out of date after every medicine was removed', () => {
  localStorage.clear();
  localStorage.setItem('evie.reminders.c1', JSON.stringify({
    calendarId: 'cal1', fingerprint: 'sent with 8 AM medicines', choices: { meds: true, check: false, followUps: false, shifts: [] },
  }));
  const onReminders = vi.fn();
  render(<Timeline {...props} circle={{ ...props.circle, meds: [] }} loading={false} onReminders={onReminders} />);
  fireEvent.click(screen.getByRole('button', { name: 'Update reminders' }));
  expect(onReminders).toHaveBeenCalled();
});

it('shows doses, medication changes and side effects under Meds', () => {
  atFixedDay();
  const entries = [
    { id: 'a', type: 'med', occurredAt: noon(1, 8), medName: 'Keppra', dose: '750 mg', status: 'given', createdByName: 'Mom' },
    { id: 'b', type: 'medchange', occurredAt: noon(1, 9), medName: 'Keppra', change: 'changed', from: '500 mg', to: '750 mg', createdByName: 'Mom' },
    { id: 'c', type: 'sideeffect', occurredAt: noon(1, 15), effects: ['dizzy'], createdByName: 'Mom' },
    { id: 'd', type: 'note', occurredAt: noon(1), note: 'Yesterday note', createdByName: 'Dad' },
  ];
  render(<Timeline {...props} entries={entries} loading={false} historyDays={30} />);
  pick('Meds');
  fireEvent.click(screen.getByRole('button', { name: 'Tuesday, Dec 15: 3 entries' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).toMatch(/Keppra: 500 mg → 750 mg/);
  expect(dialog.textContent).toMatch(/Dizzy or unsteady/);
  expect(dialog.textContent).not.toMatch(/Yesterday note/);
});

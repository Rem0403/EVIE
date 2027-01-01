// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../data/entries.js', () => ({ addEntry: vi.fn(() => 'm1') }));

import TodayMeds from './TodayMeds.jsx';
import { addEntry } from '../data/entries.js';
import { reminderFingerprint } from '../lib/reminders.js';

const NOW = new Date(2026, 8, 28, 9, 30).getTime();
const circle = { id: 'c1', meds: [{ name: 'Keppra', dose: '250 mg', times: ['08:00', '20:00'] }] };
const me = { uid: 'u2', name: 'Dad' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('shows who gave a dose, and offers Given / Missed for the rest', () => {
  const given = { type: 'med', occurredAt: new Date(2026, 8, 28, 8, 5).getTime(), medName: 'Keppra', status: 'given', slot: '08:00', createdByName: 'Mom' };
  render(<TodayMeds circle={circle} me={me} entries={[given]} onSetUp={vi.fn()} />);
  expect(document.body.textContent).toContain('1 of 2 given');
  // Collapsed: only the next dose, with its one-tap buttons.
  expect(screen.queryByText('Given · Mom · 8:05 AM')).toBeNull();
  expect(screen.getByRole('button', { name: 'Keppra 8:00 PM given' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /All of today’s doses \(2\)/ }));
  expect(screen.getByText('Given · Mom · 8:05 AM')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Keppra 8:00 AM given' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Keppra 8:00 PM given' })).toBeTruthy();
});

it('logs a due dose as given now, tied to its slot', () => {
  render(<TodayMeds circle={circle} me={me} entries={[]} onSetUp={vi.fn()} />);
  // 8 AM has passed. The medicine first, then when and how much, then the buttons.
  const card = document.querySelector('.summary-card').textContent;
  expect(card).toMatch(/Keppra.*Due 8:00 AM · 250 mg.*Given.*Missed/);
  fireEvent.click(screen.getByRole('button', { name: 'Keppra 8:00 AM given' }));
  expect(addEntry).toHaveBeenCalledWith('c1', {
    type: 'med', occurredAt: NOW, medName: 'Keppra', dose: '250 mg', status: 'given', slot: '08:00', createdBy: 'u2', createdByName: 'Dad',
  });
});

it('logs a missed dose at its scheduled time', () => {
  render(<TodayMeds circle={circle} me={me} entries={[]} onSetUp={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Keppra 8:00 AM missed' }));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ status: 'missed', occurredAt: new Date(2026, 8, 28, 8, 0).getTime() });
});

it('invites setting up a schedule when there is none', () => {
  const onSetUp = vi.fn();
  render(<TodayMeds circle={{ id: 'c1' }} me={me} entries={[]} onSetUp={onSetUp} />);
  fireEvent.click(screen.getByText('Add the daily medication schedule'));
  expect(onSetUp).toHaveBeenCalled();
});

describe('when reminders sent from this phone are out of date', () => {
  const sent = (c) => localStorage.setItem('evie.reminders.c1', JSON.stringify({
    calendarId: 'cal1', choices: { meds: true, check: false, followUps: false, shifts: [] },
    fingerprint: reminderFingerprint(c, { meds: true, check: false, followUps: false, shifts: [] }),
  }));
  beforeEach(() => localStorage.clear());

  it('says nothing before any were sent, or while they match', () => {
    render(<TodayMeds circle={circle} me={me} entries={[]} onSetUp={vi.fn()} onReminders={vi.fn()} />);
    expect(screen.queryByText('Your reminders are out of date')).toBeNull();
    cleanup();
    sent(circle);
    render(<TodayMeds circle={circle} me={me} entries={[]} onSetUp={vi.fn()} onReminders={vi.fn()} />);
    expect(screen.queryByText('Your reminders are out of date')).toBeNull();
  });

  it('says so after a medicine time changes, and Update opens Reminders', () => {
    sent(circle);
    const onReminders = vi.fn();
    const changed = { ...circle, meds: [{ ...circle.meds[0], times: ['09:00', '20:00'] }] };
    render(<TodayMeds circle={changed} me={me} entries={[]} onSetUp={vi.fn()} onReminders={onReminders} />);
    expect(screen.getByText('Your reminders are out of date')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Update reminders' }));
    expect(onReminders).toHaveBeenCalled();
  });

  it('still says so when every medicine was removed, without nesting buttons', () => {
    sent(circle);
    const onSetUp = vi.fn();
    const onReminders = vi.fn();
    const { container } = render(<TodayMeds circle={{ ...circle, meds: [] }} me={me} entries={[]} onSetUp={onSetUp} onReminders={onReminders} />);
    expect(container.querySelector('button button')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Update reminders' }));
    expect(onReminders).toHaveBeenCalled();
    expect(onSetUp).not.toHaveBeenCalled();
  });
});

it('shows a due dose’s amount, note and photo, so the right medicine is given', () => {
  const med = { ...circle.meds[0], notes: 'Give with food', photoId: 'p1' };
  render(<TodayMeds circle={{ ...circle, meds: [med] }} me={me} entries={[]} photos={{ p1: 'data:image/jpeg;base64,AAAA' }} onSetUp={vi.fn()} />);
  expect(screen.getByText('Due 8:00 AM · 250 mg · Give with food')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'See the photo of Keppra' }));
  expect(screen.getByRole('dialog', { name: 'Preview of Keppra' })).toBeTruthy();
  expect(addEntry).not.toHaveBeenCalled();
});

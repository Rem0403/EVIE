// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Help from './Help.jsx';

afterEach(cleanup);

it('lists what to know, the Seizure tip, and opens the seizure-type guide', () => {
  const onAction = vi.fn();
  const onBack = vi.fn();
  render(<Help person="Maya" hasHandoff onAction={onAction} onBack={onBack} />);
  expect(screen.getByRole('heading', { name: 'Help', level: 1 })).toBeTruthy();
  for (const title of ['If a seizure starts', 'Log what happens', 'Starting a shift', 'See how Maya’s doing', 'Maya’s Emergency info']) {
    expect(screen.getByRole('button', { name: new RegExp(title) })).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: /Log what happens/ }));
  expect(onAction).toHaveBeenCalledWith('log');
  fireEvent.click(screen.getByRole('button', { name: /Starting a shift/ }));
  expect(onAction).toHaveBeenCalledWith('handoff');
  expect(screen.getByText('Tap Seizure the moment one starts. EVIE times it and walks you through what to note.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Seizure types' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(onBack).toHaveBeenCalled();
});

it('explains Starting a shift without a button when there’s no card about who’s with them yet', () => {
  render(<Help person="Maya" hasHandoff={false} onAction={vi.fn()} onBack={vi.fn()} />);
  expect(screen.queryByRole('button', { name: /Starting a shift/ })).toBeNull();
  expect(screen.getByText('Starting a shift')).toBeTruthy();
});

it('points to Reminders', () => {
  const onReminders = vi.fn();
  render(<Help person="Maya" onAction={vi.fn()} onBack={vi.fn()} onReminders={onReminders} />);
  expect(screen.getByRole('heading', { name: 'Reminders' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Set up reminders' }));
  expect(onReminders).toHaveBeenCalled();
});

it('starts the tour again', () => {
  const onTour = vi.fn();
  render(<Help person="Maya" onAction={vi.fn()} onTour={onTour} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }));
  expect(onTour).toHaveBeenCalled();
});

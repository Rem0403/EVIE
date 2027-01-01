// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Help from './Help.jsx';

afterEach(cleanup);

it('lists what to do, and opens the seizure-type guide', () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Seizure types' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(onBack).toHaveBeenCalled();
});

it('leaves out Starting a shift when there’s no card about who’s with them yet', () => {
  render(<Help person="Maya" hasHandoff={false} onAction={vi.fn()} onBack={vi.fn()} />);
  expect(screen.queryByText('Starting a shift')).toBeNull();
});

it('speaks to you when the circle is for you', () => {
  render(<Help person="Sam" forSelf onAction={vi.fn()} onBack={vi.fn()} />);
  expect(screen.getByRole('heading', { name: 'For you' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Your Emergency info' })).toBeTruthy();
  expect(screen.queryByText('If you help care for Sam')).toBeNull();
});

it('points to Reminders', () => {
  const onReminders = vi.fn();
  render(<Help person="Maya" onAction={vi.fn()} onBack={vi.fn()} onReminders={onReminders} />);
  fireEvent.click(screen.getByRole('button', { name: 'Set up reminders' }));
  expect(onReminders).toHaveBeenCalled();
});

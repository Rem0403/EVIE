// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/demo.js', () => ({ seedDemo: vi.fn() }));

import AppNav, { openLogSheet } from './AppNav.jsx';

const handlers = () => ({
  onHome: vi.fn(), onSummary: vi.fn(), onSeizure: vi.fn(), onQuickLog: vi.fn(),
  onCarePlan: vi.fn(), onSchedule: vi.fn(), onReminders: vi.fn(), onSupport: vi.fn(), onQuestions: vi.fn(), onLeave: vi.fn(),
  onInvite: vi.fn(), onGoogle: vi.fn().mockResolvedValue(''), onSignOut: vi.fn(), onExit: vi.fn(),
});
const base = { circle: { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP' }, me: { uid: 'u1', name: 'Remy' } };

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.palette;
});
afterEach(cleanup);

it('puts Seizure, Log, Care summary and More one tap away, and marks the current screen', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="summary" />);
  fireEvent.click(screen.getByRole('button', { name: 'Start seizure timer' }));
  expect(h.onSeizure).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Care summary' }).getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('button', { name: 'Log something' }));
  fireEvent.click(screen.getByText('Behavior'));
  expect(h.onQuickLog).toHaveBeenCalledWith('behavior');
});

it('opens care plan, schedule and support from More', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Caregiver schedule'));
  expect(h.onSchedule).toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('opens Questions for the doctor from More', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Questions for the doctor'));
  expect(h.onQuestions).toHaveBeenCalled();
});

it('opens Reminders from More', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByRole('button', { name: /^Reminders/ }));
  expect(h.onReminders).toHaveBeenCalled();
});

it('lets the viewer choose Light or Dark regardless of the phone setting', () => {
  render(<AppNav {...base} {...handlers()} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Light'));
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(screen.getByRole('radiogroup', { name: 'Mode' })).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByText('System'));
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

it('offers soothing color palettes alongside light and dark', () => {
  render(<AppNav {...base} {...handlers()} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Soft blue'));
  expect(document.documentElement.dataset.palette).toBe('blue');
  fireEvent.click(screen.getByText('Dark'));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(document.documentElement.dataset.palette).toBe('blue');
});

it('opens the invite and exits from More', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(screen.getByRole('link', { name: 'PP-OCRv6 tiny, our label scanner' }).getAttribute('href')).toMatch(/^https:\/\/huggingface\.co\/PaddlePaddle\//);
  fireEvent.click(screen.getByText('Add a caregiver'));
  expect(h.onInvite).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Exit EVIE'));
  expect(h.onExit).toHaveBeenCalled();
});

it('offers Google sign-in, or sign-out once signed in', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
  expect(h.onGoogle).toHaveBeenCalled();
  cleanup();
  render(<AppNav {...base} {...h} email="remy@example.com" active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByText('Sign out of Google'));
  expect(h.onSignOut).toHaveBeenCalled();
});

it('shows which version this phone is running at the bottom of More', () => {
  render(<AppNav {...base} {...handlers()} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(screen.getByText(/^Version: built [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2} [AP]M$/)).toBeTruthy();
});

it('opens the Log sheet when asked from elsewhere (the tour, Help)', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  act(() => openLogSheet());
  fireEvent.click(screen.getByText('Behavior'));
  expect(h.onQuickLog).toHaveBeenCalledWith('behavior');
});

it('lists Help in More', () => {
  const h = handlers();
  const onHelp = vi.fn();
  render(<AppNav {...base} {...h} onHelp={onHelp} active="home" />);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  expect(onHelp).toHaveBeenCalled();
});

it('closes the Log and More sheets with Escape', () => {
  render(<AppNav {...base} {...handlers()} active="home" />);
  for (const name of ['Log something', 'More']) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'a' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  }
});

const button = (name) => screen.getByRole('button', { name });
const lit = (container) => [...container.querySelectorAll('.nav-btn.active')].map((b) => b.getAttribute('aria-label'));

it('highlights + and More while their sheet is open, then goes back to the page', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  const { container } = render(<AppNav {...base} {...handlers()} active="home" />);
  expect(lit(container)).toEqual(['Home']);
  fireEvent.click(button('Log something'));
  expect(lit(container)).toEqual(['Log something']);
  expect(button('Log something').getAttribute('aria-expanded')).toBe('true');
  expect(button('Home').getAttribute('aria-current')).toBe('page'); // still the page underneath
  fireEvent.click(button('More')); // straight from one to the other
  expect(lit(container)).toEqual(['More']);
  expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('More');
  clock.mockReturnValue(2000);
  fireEvent.click(button('More'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(lit(container)).toEqual(['Home']);
  clock.mockRestore();
});

it('keeps + or More lit on the pages opened from it', () => {
  const { container, rerender } = render(<AppNav {...base} {...handlers()} active={null} tab="more" />);
  expect(lit(container)).toEqual(['More']);
  expect(button('More').getAttribute('aria-current')).toBe('true');
  fireEvent.click(button('Log something'));
  expect(lit(container)).toEqual(['Log something']);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(lit(container)).toEqual(['More']); // back to the page underneath
  rerender(<AppNav {...base} {...handlers()} active={null} tab="log" />);
  expect(lit(container)).toEqual(['Log something']);
  expect(button('Log something').getAttribute('aria-expanded')).toBe('false'); // lit, but still a +
});

it('closes the Log sheet from its ×, but a double tap on + only opens it', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  render(<AppNav {...base} {...handlers()} active="home" />);
  fireEvent.click(button('Log something'));
  clock.mockReturnValue(1200);
  fireEvent.click(button('Log something'));
  expect(screen.getByRole('dialog')).toBeTruthy();
  clock.mockReturnValue(2000);
  fireEvent.click(button('Log something'));
  expect(screen.queryByRole('dialog')).toBeNull();
  clock.mockRestore();
});

it('starts the seizure timer in one tap with a sheet open', () => {
  const h = handlers();
  render(<AppNav {...base} {...h} active="home" />);
  fireEvent.click(button('More'));
  fireEvent.click(button('Start seizure timer'));
  expect(h.onSeizure).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).toBeNull();
});

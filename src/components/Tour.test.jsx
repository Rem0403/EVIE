// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Tour from './Tour.jsx';
import { TOUR } from '../lib/tour.js';

afterEach(() => { cleanup(); vi.useRealTimers(); });
const tap = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('asks, then goes through every feature and back', () => {
  vi.useFakeTimers();
  render(<Tour />);
  expect(screen.queryByRole('dialog')).toBeNull();
  tap('About EVIE');
  expect(screen.getByRole('dialog', { name: 'Would you like a small tour of the app and what each feature does?' })).toBeTruthy();
  tap('Start tour');
  expect(document.activeElement.textContent).toBe(TOUR[0].title);
  tap('Next');
  expect(screen.getByRole('dialog', { name: TOUR[1].title })).toBeTruthy();
  tap('Back');
  for (let i = 1; i < TOUR.length; i += 1) tap('Next');
  expect(screen.getByText(`${TOUR.length} of ${TOUR.length}`)).toBeTruthy();
  expect(document.querySelector('.tour-dim')).toBeTruthy(); // nothing to light up here, so it only dims
  tap('Done');
  act(() => { vi.runAllTimers(); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('lights up the part it talks about, and ends from the ×', () => {
  const { container } = render(<><div className="nav-seizure" /><Tour /></>);
  container.querySelector('.nav-seizure').getBoundingClientRect = () => ({ left: 100, right: 180, top: 600, bottom: 680, width: 80, height: 80 });
  tap('About EVIE');
  tap('Start tour');
  expect(document.querySelector('.tour-light').style.left).toBe('94px');
  tap('End tour');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes on No thanks', () => {
  vi.useFakeTimers();
  render(<Tour />);
  tap('About EVIE');
  tap('No thanks');
  act(() => { vi.runAllTimers(); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

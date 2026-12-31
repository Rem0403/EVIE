// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('firebase/firestore', () => ({ deleteField: () => 'gone' }));
import Availability from './Availability.jsx';
import { updateCircle } from '../data/circles.js';

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const tap = (name) => fireEvent.click(screen.getByRole('button', { name }));
const day = (name) => fireEvent.click(screen.getByRole('switch', { name }));
const set = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const show = (availability) => {
  const onDone = vi.fn();
  render(<Availability circle={{ id: 'c1', memberIds: ['u1'], availability }} me={{ uid: 'u1', name: 'Remy' }} onDone={onDone} />);
  return onDone;
};

it('turns days on, sets two times, and copies them to other days', () => {
  const onDone = show();
  day('Monday');
  set('Monday to', '12:00');
  tap('+ Hours');
  tap('Save');
  expect(screen.getByRole('alert').textContent).toBe('Add a start and end time for Mon.');
  set('Monday from 2', '14:00');
  set('Monday to 2', '16:00');
  tap('Copy to…');
  tap('Wed');
  tap('Copy');
  tap('Save');
  const both = (d) => [{ day: d, start: '09:00', end: '12:00' }, { day: d, start: '14:00', end: '16:00' }];
  expect(updateCircle).toHaveBeenCalledWith('c1', { 'availability.u1': { name: 'Remy', hours: [...both(1), ...both(3)] } });
  expect(onDone).toHaveBeenCalled();
});

it('takes hours away, along with those of anyone who left', () => {
  show({ u1: { name: 'Remy', hours: [{ day: 2, start: '09:00', end: '17:00' }] }, old: { name: 'Gone', hours: [] } });
  expect(screen.getByRole('switch', { name: 'Tuesday' }).getAttribute('aria-checked')).toBe('true');
  day('Tuesday');
  tap('Save');
  expect(updateCircle).toHaveBeenCalledWith('c1', { 'availability.old': 'gone', 'availability.u1': 'gone' });
});

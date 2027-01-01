// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));

import Onboarding from './Onboarding.jsx';
import { updateCircle } from '../data/circles.js';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const circle = { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP', icon: 'heart', iconColor: 'lavender' };
const seen = vi.fn(); // what App keeps on the phone
const onDone = vi.fn();
function Flow({ start = { step: 'invite' }, ...props }) {
  const [at, setAt] = useState(start);
  return <Onboarding circle={circle} me={{ uid: 'u1', name: 'Remy' }} at={at} onDone={onDone} onChange={(patch) => { seen(patch); setAt({ ...at, ...patch }); }} {...props} />;
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tap = (name) => fireEvent.click(screen.getByRole('button', { name }));

it('shows the invite code first, then saves the care team and medications as each step is finished', () => {
  render(<Flow />);
  expect(screen.getByLabelText('Join code').textContent).toBe('MAYA-7KQ4-M2XP');
  tap('Continue');
  expect(screen.getByRole('heading', { name: 'Who else helps care for Maya?' })).toBeTruthy();
  type('Name', 'Ms. Lee');
  type('Phone', '9855550142');
  tap('Save and continue');
  expect(updateCircle).toHaveBeenCalledWith('c1', { 'profile.contacts': [{ name: 'Ms. Lee', role: 'family', phone: '985-555-0142' }] });
  expect(screen.getByRole('heading', { name: 'Maya’s daily medications' })).toBeTruthy();
  type('Medication', 'Keppra');
  type('Dose', '500 mg');
  tap('Save and finish');
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { meds: [{ name: 'Keppra', dose: '500 mg', times: ['08:00'], purpose: '', notes: '' }] });
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('keeps what’s typed along the way, and comes back to it', () => {
  render(<Flow start={{ step: 'team' }} />);
  type('Name', 'Gran');
  expect(seen).toHaveBeenLastCalledWith({ contacts: [expect.objectContaining({ name: 'Gran' })] });
  cleanup();
  render(<Flow start={{ step: 'team', contacts: [{ name: 'Gran', role: 'family', phone: '' }] }} />);
  expect(screen.getByText('Gran')).toBeTruthy();
});

it('can skip everything, and saves nothing then', () => {
  render(<Flow />);
  tap('Continue');
  tap('Skip for now');
  tap('Skip for now');
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(updateCircle).not.toHaveBeenCalled();
});

it('ignores the empty rows it starts with', () => {
  render(<Flow start={{ step: 'team' }} />);
  tap('Save and continue');
  tap('Save and finish');
  expect(onDone).toHaveBeenCalled();
  expect(updateCircle).not.toHaveBeenCalled();
});

it('asks for a phone number, and refuses ID numbers, like the care plan', () => {
  render(<Flow start={{ step: 'team' }} />);
  type('Name', 'Grandma');
  tap('Save and continue');
  expect(screen.getByRole('alert').textContent).toBe('Add a phone number for Grandma.');
  cleanup();
  render(<Flow start={{ step: 'meds' }} />);
  type('Medication', 'Medicaid ID 12345678901');
  tap('Save and finish');
  expect(screen.getByRole('alert').textContent).toMatch(/Please don’t save ID numbers/);
  expect(updateCircle).not.toHaveBeenCalled();
});

it('talks to you when the circle is your own', () => {
  render(<Flow start={{ step: 'team' }} forSelf />);
  expect(screen.getByRole('heading', { name: 'Who helps care for you?' })).toBeTruthy();
  tap('Skip for now');
  expect(screen.getByRole('heading', { name: 'Your daily medications' })).toBeTruthy();
});

it('takes a kind of doctor that isn’t on the list', () => {
  render(<Flow start={{ step: 'team' }} />);
  type('Name', 'Dr. Lee');
  type('Phone', '9855550142');
  tap(/^Who they are/);
  fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitemradio', { name: 'Doctor' }));
  tap(/^Kind of doctor/);
  type('Other: Kind of doctor', 'Geneticist');
  tap('Add');
  expect(screen.getByRole('button', { name: 'Kind of doctor Geneticist' })).toBeTruthy();
  tap('Save and continue');
  expect(updateCircle.mock.calls[0][1]['profile.contacts'][0]).toEqual({ name: 'Dr. Lee', role: 'doctor', doctorType: 'Geneticist', phone: '985-555-0142' });
});

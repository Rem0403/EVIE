// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ createCircle: vi.fn() }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));

import Setup from './Setup.jsx';
import { createCircle } from '../data/circles.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

// Opens a dropdown (PickMenu) and picks from it.
const choose = (title, name) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  fireEvent.click(within(screen.getByRole('menu', { name: title })).getByRole('menuitemradio', { name }));
};

// Setup opens on the circle icon step; Next keeps the default icon.
function toNames() {
  if (screen.queryByRole('heading', { name: 'Choose a circle icon' })) fireEvent.click(screen.getByText('Next'));
}

function throughNames() {
  toNames();
  fireEvent.change(screen.getByPlaceholderText('e.g. Remy'), { target: { value: ' Remy ' } });
  fireEvent.change(screen.getByPlaceholderText('Their first name'), { target: { value: 'Maya' } });
  fireEvent.click(screen.getByText('Next'));
}

it('saves the care team and medications with the new circle, in one go', async () => {
  const circle = { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP' };
  createCircle.mockResolvedValue(circle);
  const onCreated = vi.fn();
  render(<Setup uid="u1" onCreated={onCreated} onCancel={vi.fn()} />);
  throughNames();

  expect(screen.getByRole('heading', { name: 'Who helps care for Maya?' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ms. Lee' } });
  choose('Who they are', 'Caregiver');
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '985-555-0142' } });
  fireEvent.click(screen.getByText('Next'));

  expect(screen.getByRole('heading', { name: 'Maya’s daily medications' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Keppra' } });
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '500 mg' } });
  fireEvent.click(screen.getByText('Create circle'));

  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(circle, 'Remy'));
  expect(createCircle).toHaveBeenCalledWith({
    uid: 'u1',
    displayName: 'Remy',
    personName: 'Maya',
    profile: { contacts: [{ name: 'Ms. Lee', role: 'caregiver', phone: '985-555-0142' }] },
    meds: [{ name: 'Keppra', dose: '500 mg', times: ['08:00'], purpose: '', notes: '' }],
    icon: 'heart',
    iconColor: 'lavender',
    involvement: { involvement: 'care' },
  });
});

it('asks how you’re involved, with “I help care for them” already chosen', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  expect(screen.getByRole('button', { name: 'Your role I help care for them' })).toBeTruthy();
  choose('Your role', 'Family or friend');
  fireEvent.change(screen.getByPlaceholderText('e.g. Remy'), { target: { value: 'Remy' } });
  fireEvent.change(screen.getByPlaceholderText('Their first name'), { target: { value: 'Maya' } });
  fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByText('Create circle'));
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].involvement).toEqual({ involvement: 'family' });
});

it('checks the Other note before leaving the names step', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  choose('Your role', 'Other');
  fireEvent.change(screen.getByPlaceholderText('e.g. Remy'), { target: { value: 'Remy' } });
  fireEvent.change(screen.getByPlaceholderText('Their first name'), { target: { value: 'Maya' } });
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByText('Say how you know them.')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Start a care circle' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Aunt' } });
  expect(screen.queryByText('Say how you know them.')).toBeNull();
});

it('ignores the empty rows it starts with, so skipping adds nothing', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Next')); // the blank contact row
  fireEvent.click(screen.getByText('Create circle')); // the blank medication row, with its default 8 AM
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0]).toMatchObject({ profile: undefined, meds: undefined });
});

it('asks for a phone number, since the care team makes up the emergency info', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Grandma' } });
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByText('Add a phone number for Grandma.')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Who helps care for Maya?' })).toBeTruthy();
});

it('refuses ID numbers, like the care plan', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Medicaid ID 12345678901' } });
  fireEvent.click(screen.getByText('Create circle'));
  expect(screen.getByText(/Please don’t save ID numbers/)).toBeTruthy();
  expect(createCircle).not.toHaveBeenCalled();
});

it('tells the user they are offline instead of hanging on "Creating…"', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.click(screen.getByText('Skip and create circle'));
  expect(screen.getByText(/You're offline/)).toBeTruthy();
  expect(createCircle).not.toHaveBeenCalled();
});

it('keeps what was typed when going back a step', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByPlaceholderText('Their first name').value).toBe('Maya');
});

const GOOGLE = 'https://lh3.googleusercontent.com/a/me=s96-c';

it('offers your Google picture as your photo and saves it with the circle', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" googlePhoto={GOOGLE} onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.click(screen.getByText('Skip and create circle'));
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].photo).toBe(GOOGLE);
});

it('remembers a removed Google picture, so it is not added back later', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" googlePhoto={GOOGLE} onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  fireEvent.click(screen.getByText('Remove photo'));
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.click(screen.getByText('Skip and create circle'));
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].photo).toBe('');
});

it('saves no photo field when none was offered or chosen', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.click(screen.getByText('Skip and create circle'));
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].photo).toBeUndefined();
});

it('starts with the circle icon, and saves the one chosen', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Seedling' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Color' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Sage' }));
  throughNames();
  fireEvent.click(screen.getByText('Skip for now'));
  fireEvent.click(screen.getByText('Skip and create circle'));
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0]).toMatchObject({ icon: 'seedling', iconColor: 'green' });
});

it('keeps the chosen icon when going back to it', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  fireEvent.click(screen.getByRole('radio', { name: 'Dove' }));
  toNames();
  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByRole('radio', { name: 'Dove' }).checked).toBe(true);
});

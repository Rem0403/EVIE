// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ createCircle: vi.fn() }));
vi.mock('../lib/emergencyNumber.js', async (real) => ({ ...(await real()), guessEmergencyNumber: vi.fn(() => '911') }));

import Setup from './Setup.jsx';
import { createCircle } from '../data/circles.js';
import { guessEmergencyNumber } from '../lib/emergencyNumber.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  guessEmergencyNumber.mockReturnValue('911');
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

function create() {
  toNames();
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: ' Remy ' } });
  const who = screen.queryByLabelText('Their name');
  if (who) fireEvent.change(who, { target: { value: 'Maya' } });
  fireEvent.click(screen.getByText('Create circle'));
}

it('creates the circle after the icon and names, and says who it was made by', async () => {
  const circle = { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP' };
  createCircle.mockResolvedValue(circle);
  const onCreated = vi.fn();
  render(<Setup uid="u1" onCreated={onCreated} onCancel={vi.fn()} />);
  create();
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(circle, 'Remy', 'care'));
  expect(createCircle).toHaveBeenCalledWith({
    uid: 'u1', displayName: 'Remy', personName: 'Maya', photo: undefined, icon: 'heart', iconColor: 'lavender', iconPhoto: undefined, involvement: { involvement: 'care' }, emergencyNumber: '911',
  });
});

it('asks for your role, with “I help care for them” already chosen', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  expect(screen.getByRole('button', { name: 'Your role I help care for them' })).toBeTruthy();
  choose('Your role', 'Family or friend');
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].involvement).toEqual({ involvement: 'family' });
});

it('asks for one name when the circle is for yourself', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  expect(screen.getByRole('radio', { name: 'Someone else' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByRole('radio', { name: 'Me' }));
  expect(screen.queryByLabelText('Their name')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Your role/ })).toBeNull();
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0]).toMatchObject({ displayName: 'Remy', personName: 'Remy', involvement: { involvement: 'self' } });
});

it('saves the emergency number typed, and won’t go on without one', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  guessEmergencyNumber.mockReturnValue('');
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  const number = screen.getByLabelText('Emergency number');
  expect(number.value).toBe('');
  expect(number.required).toBe(true);
  fireEvent.change(number, { target: { value: 'police' } });
  create();
  expect(screen.getByRole('alert').textContent).toBe('Enter your local emergency number, like 911 or 112.');
  expect(createCircle).not.toHaveBeenCalled();
  fireEvent.change(number, { target: { value: '192' } });
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].emergencyNumber).toBe('192');
});

it('checks the Other note before creating anything', () => {
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  choose('Your role', 'Other');
  create();
  expect(screen.getByText('Say how you know them.')).toBeTruthy();
  expect(createCircle).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Aunt' } });
  expect(screen.queryByText('Say how you know them.')).toBeNull();
});

it('tells the user they are offline instead of hanging on "Creating…"', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  create();
  expect(screen.getByText(/You're offline/)).toBeTruthy();
  expect(createCircle).not.toHaveBeenCalled();
});

const GOOGLE = 'https://lh3.googleusercontent.com/a/me=s96-c';

it('offers your Google picture as your photo, and remembers a removed one so it isn’t added back', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" googlePhoto={GOOGLE} onCreated={vi.fn()} onCancel={vi.fn()} />);
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0].photo).toBe(GOOGLE);
  cleanup();
  render(<Setup uid="u1" googlePhoto={GOOGLE} onCreated={vi.fn()} onCancel={vi.fn()} />);
  toNames();
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalledTimes(2));
  expect(createCircle.mock.calls[1][0].photo).toBe('');
});

it('starts with the circle icon, keeps it when going back, and saves the one chosen', async () => {
  createCircle.mockResolvedValue({ id: 'c1' });
  render(<Setup uid="u1" onCreated={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText('Step 1 of 2')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Seedling' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Color' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Sage' }));
  toNames();
  fireEvent.click(screen.getByText('Back'));
  expect(screen.getByRole('radio', { name: 'Seedling' }).checked).toBe(true);
  create();
  await waitFor(() => expect(createCircle).toHaveBeenCalled());
  expect(createCircle.mock.calls[0][0]).toMatchObject({ icon: 'seedling', iconColor: 'green' });
});

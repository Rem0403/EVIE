// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../data/circles.js', () => ({ createCircle: vi.fn(), joinCircleByCode: vi.fn() }));
vi.mock('../data/demo.js', () => ({ seedDemo: vi.fn() }));

import Welcome from './Welcome.jsx';
import { createCircle, joinCircleByCode } from '../data/circles.js';
import { seedDemo } from '../data/demo.js';
import { DEMO_PEOPLE } from '../lib/demoPeople.js';

function goOffline() {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('opens on the EVIE name, what it stands for, and the two ways in', () => {
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  expect(screen.getByRole('heading', { level: 1, name: 'EVIE' })).toBeTruthy();
  expect(document.querySelector('.welcome-sub').textContent).toBe('Event Video & Information Exchange');
  expect(screen.getByRole('button', { name: 'Start a care circle' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Join a circle with a code' })).toBeTruthy();
});

it('says it’s an early test before starting, and on the join form an invite link opens', () => {
  const notice = 'Early test, for ages 18 and up. Not medical advice or an emergency service.';
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  expect(screen.getByText(notice)).toBeTruthy();
  cleanup();
  render(<Welcome uid="u1" onJoined={vi.fn()} inviteCode="MAYA-7KQ4-M2XP" />);
  expect(screen.getByText(notice)).toBeTruthy();
});

it('starts a circle in two steps, then hands it over for the rest', async () => {
  const circle = { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP' };
  createCircle.mockResolvedValue(circle);
  const onJoined = vi.fn();
  render(<Welcome uid="u1" onJoined={onJoined} />);
  fireEvent.click(screen.getByText('Start a care circle'));
  expect(screen.getByText('Step 1 of 2')).toBeTruthy();
  fireEvent.click(screen.getByText('Next'));
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Remy' } });
  fireEvent.change(screen.getByLabelText('Their name'), { target: { value: 'Maya' } });
  fireEvent.change(screen.getByLabelText('Emergency number'), { target: { value: '999' } });
  fireEvent.click(screen.getByText('Create circle'));
  await waitFor(() => expect(onJoined).toHaveBeenCalledWith(circle, 'Remy', { created: true, involvement: 'care' }));
});

it('says offline rather than "No circle found" when joining without a connection', () => {
  goOffline();
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  fireEvent.click(screen.getByText('Join a circle with a code'));
  fireEvent.change(screen.getByPlaceholderText('MAYA-7KQ4-M2XP'), { target: { value: 'MAYA-7KQ4-M2XP' } });
  fireEvent.change(screen.getByPlaceholderText('e.g. Mom'), { target: { value: 'Mom' } });
  choose('Your role', 'I help care for them');
  fireEvent.click(screen.getByText('Join circle'));
  expect(screen.getByText(/You're offline/)).toBeTruthy();
  expect(screen.queryByText('No circle found with that code.')).toBeNull();
  expect(joinCircleByCode).not.toHaveBeenCalled();
});

it('shows a notice from before, and links to privacy and clearing this phone', () => {
  const onPrivacy = vi.fn();
  const onClearPhone = vi.fn();
  render(<Welcome uid="u1" onJoined={vi.fn()} notice="You left Maya's circle." onPrivacy={onPrivacy} onClearPhone={onClearPhone} />);
  expect(screen.getByRole('status').textContent).toBe("You left Maya's circle.");
  fireEvent.click(screen.getByText('Privacy'));
  expect(onPrivacy).toHaveBeenCalled();
  fireEvent.click(screen.getByText('Clear EVIE data from this phone'));
  expect(onClearPhone).toHaveBeenCalled();
});

it('opens an invite link on the join form with the code filled in', () => {
  render(<Welcome uid="u1" onJoined={vi.fn()} inviteCode="MAYA-7KQ4-M2XP" />);
  expect(screen.getByRole('heading', { name: 'Join a care circle' })).toBeTruthy();
  expect(screen.getByPlaceholderText('MAYA-7KQ4-M2XP').value).toBe('MAYA-7KQ4-M2XP');
});

it('starts a demo circle for one of the made-up people in one tap', async () => {
  const circle = { id: 'c1', personName: 'Maya', joinCode: 'MAYA-7KQ4-M2XP' };
  createCircle.mockResolvedValue(circle);
  seedDemo.mockReturnValue(new Promise(() => {})); // it opens while the sample data is still on its way
  const onJoined = vi.fn();
  render(<Welcome uid="u1" onJoined={onJoined} />);
  fireEvent.click(screen.getByText('Try a demo with sample data'));
  await waitFor(() => expect(onJoined).toHaveBeenCalled());
  const { person } = seedDemo.mock.calls[0][2];
  expect(DEMO_PEOPLE).toContain(person);
  expect(seedDemo).toHaveBeenCalledWith(circle, { uid: 'u1', name: 'You' }, { person });
  expect(createCircle).toHaveBeenCalledWith({ uid: 'u1', displayName: 'You', personName: person.name, icon: person.icon, iconColor: person.iconColor });
  expect(onJoined).toHaveBeenCalledWith(circle, 'You', { demo: person.key });
});

it('shows why Google sign-in failed, and who is signed in once it worked', async () => {
  const onGoogle = vi.fn().mockResolvedValue('Allow pop-ups for EVIE, then try again.');
  render(<Welcome uid="u1" onJoined={vi.fn()} onGoogle={onGoogle} />);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
  expect(await screen.findByText('Allow pop-ups for EVIE, then try again.')).toBeTruthy();
  cleanup();
  const onSignOut = vi.fn();
  render(<Welcome uid="u1" onJoined={vi.fn()} email="remy@example.com" onSignOut={onSignOut} />);
  expect(screen.getByText(/Signed in with Google as remy@example.com/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sign in with Google' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(onSignOut).toHaveBeenCalled();
});

// Opens a dropdown (PickMenu) and picks from it.
const choose = (title, name) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  fireEvent.click(within(screen.getByRole('menu', { name: title })).getByRole('menuitemradio', { name }));
};

function fillJoin() {
  fireEvent.click(screen.getByText('Join a circle with a code'));
  fireEvent.change(screen.getByPlaceholderText('MAYA-7KQ4-M2XP'), { target: { value: 'MAYA-7KQ4-M2XP' } });
  fireEvent.change(screen.getByPlaceholderText('e.g. Mom'), { target: { value: 'Ms. Ruiz' } });
}

it('won’t join until you say how you’re involved', () => {
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  fillJoin();
  fireEvent.click(screen.getByText('Join circle'));
  expect(screen.getByText('Choose how you’re involved.')).toBeTruthy();
  expect(joinCircleByCode).not.toHaveBeenCalled();
  choose('Your role', 'Family or friend');
  expect(screen.queryByText('Choose how you’re involved.')).toBeNull();
});

it('joins with your answer, and your own words for Other', async () => {
  joinCircleByCode.mockResolvedValue({ id: 'c1', personName: 'Maya' });
  const onJoined = vi.fn();
  render(<Welcome uid="u1" onJoined={onJoined} />);
  fillJoin();
  expect(screen.getByRole('button', { name: 'Your role Choose' })).toBeTruthy();
  choose('Your role', 'Other');
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Teacher' } });
  fireEvent.click(screen.getByText('Join circle'));
  await waitFor(() => expect(onJoined).toHaveBeenCalledWith({ id: 'c1', personName: 'Maya' }, 'Ms. Ruiz', { joined: true }));
  expect(joinCircleByCode).toHaveBeenCalledWith(expect.objectContaining({
    displayName: 'Ms. Ruiz', involvement: { involvement: 'other', involvementNote: 'Teacher' },
  }));
});

it('refuses an ID number in the Other note', () => {
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  fillJoin();
  choose('Your role', 'Other');
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Medicaid 12345678' } });
  fireEvent.click(screen.getByText('Join circle'));
  expect(screen.getByText(/Please don’t save ID numbers/)).toBeTruthy();
  expect(joinCircleByCode).not.toHaveBeenCalled();
});

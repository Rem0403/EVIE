// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import ProfileSheet from './ProfileSheet.jsx';

afterEach(cleanup);

// Opens a dropdown (PickMenu) and picks from it.
const choose = (title, name) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  fireEvent.click(within(screen.getByRole('menu', { name: title })).getByRole('menuitemradio', { name }));
};

const circle = { id: 'c1', personName: 'Evie' };
const me = { uid: 'u1', name: 'Remy' };
const props = { circle, me, photo: '', onChangePhoto: vi.fn(), onClose: vi.fn() };

it('shows the Google account and signs out from it', () => {
  const onSignOut = vi.fn();
  render(<ProfileSheet {...props} email="remy@example.com" onGoogle={vi.fn()} onSignOut={onSignOut} />);
  expect(screen.getByText('remy@example.com')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Sign out of Google' }));
  expect(onSignOut).toHaveBeenCalled();
});

it('offers Google’s own button when not signed in, and shows why it failed', async () => {
  const onGoogle = vi.fn().mockResolvedValue('Allow pop-ups for EVIE, then try again.');
  render(<ProfileSheet {...props} onGoogle={onGoogle} onSignOut={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Sign out of Google' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Allow pop-ups for EVIE, then try again.');
});

it('changes how you’re involved straight away, and saves an Other note once it’s typed', () => {
  const onChangeInvolvement = vi.fn();
  render(<ProfileSheet {...props} involvement="care" onChangeInvolvement={onChangeInvolvement} onGoogle={vi.fn()} onSignOut={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Your role I help care for them' })).toBeTruthy();
  choose('Your role', 'Family or friend');
  expect(onChangeInvolvement).toHaveBeenLastCalledWith({ involvement: 'family' });
  choose('Your role', 'Other');
  expect(onChangeInvolvement).toHaveBeenCalledTimes(1); // nothing to save until there's a note
  const note = screen.getByLabelText('How you know them');
  fireEvent.blur(note);
  expect(screen.getByText('Say how you know them.')).toBeTruthy();
  fireEvent.change(note, { target: { value: 'Neighbor' } });
  fireEvent.blur(note);
  expect(onChangeInvolvement).toHaveBeenLastCalledWith({ involvement: 'other', involvementNote: 'Neighbor' });
});

it('saves a typed Other note when the sheet closes without leaving the field', () => {
  const onChangeInvolvement = vi.fn();
  const onClose = vi.fn();
  render(<ProfileSheet {...props} onClose={onClose} involvement="care" onChangeInvolvement={onChangeInvolvement} onGoogle={vi.fn()} onSignOut={vi.fn()} />);
  choose('Your role', 'Other');
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Neighbor' } });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onChangeInvolvement).toHaveBeenLastCalledWith({ involvement: 'other', involvementNote: 'Neighbor' });
  expect(onClose).toHaveBeenCalled();
});

it('doesn’t save again on close when the note hasn’t changed', () => {
  const onChangeInvolvement = vi.fn();
  render(<ProfileSheet {...props} involvement="other" involvementNote="Teacher" onChangeInvolvement={onChangeInvolvement} onGoogle={vi.fn()} onSignOut={vi.fn()} />);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onChangeInvolvement).not.toHaveBeenCalled();
});

it('stays open with the reason when a typed Other note can’t be saved', () => {
  const onChangeInvolvement = vi.fn();
  const onClose = vi.fn();
  render(<ProfileSheet {...props} onClose={onClose} involvement="care" onChangeInvolvement={onChangeInvolvement} onGoogle={vi.fn()} onSignOut={vi.fn()} />);
  choose('Your role', 'Other');
  fireEvent.change(screen.getByLabelText('How you know them'), { target: { value: 'Medicaid 12345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  expect(onChangeInvolvement).not.toHaveBeenCalled();
});

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import LabelCheck from './LabelCheck.jsx';
import { toEntries } from '../lib/medicines.js';

const [lev, levXr, clonidine] = toEntries({ meds: [
  ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['250 mg Tab', '500 mg Tab']],
  ['levetiracetam XR', 'Oral Pill', 0, ['Keppra XR'], ['500 mg 24 HR XR Tab']],
  ['clonidine', 'Oral Pill', 0, [], ['0.1 mg Tab']],
] });
afterEach(cleanup);
const show = (found, props) => {
  const onUse = vi.fn();
  const onNo = vi.fn();
  render(<LabelCheck found={found} photo="data:image/jpeg;base64,AA" onUse={onUse} onNo={onNo} {...props} />);
  return { onUse, onNo };
};
const button = (name) => screen.getByRole('button', { name });
const yes = () => button('Yes, fill it in');

it('shows what it read and fills it in only after a yes', () => {
  const { onUse } = show([{ entry: lev, strength: 1 }], { noteFor: (e, i) => `Fills in ${e.name} ${i}.` });
  expect(screen.getByText('Levetiracetam (Keppra)')).toBeTruthy();
  expect(screen.getByText('500 mg Tab')).toBeTruthy();
  expect(screen.getByText('Fills in levetiracetam 1.')).toBeTruthy();
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(yes());
  expect(onUse).toHaveBeenCalledWith(lev, 1);
});

it('makes the person choose a strength it couldn’t read', () => {
  const { onUse, onNo } = show([{ entry: lev, strength: null }]);
  expect(screen.getByText('Strength not read')).toBeTruthy();
  expect(yes().disabled).toBe(true);
  fireEvent.click(button('250 mg Tab'));
  fireEvent.click(yes());
  expect(onUse).toHaveBeenCalledWith(lev, 0);
  fireEvent.click(button('No')); // nothing else to offer
  expect(onNo).toHaveBeenCalled();
});

it('after a No, offers the other matches, and doesn’t trust the refused strength again', () => {
  const { onUse, onNo } = show([{ entry: lev, strength: 1 }, { entry: levXr, strength: 0 }]);
  expect(screen.getByText(/XR, ER, CR or extended release, tap No/)).toBeTruthy();
  fireEvent.click(button('No'));
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Which medicine is it?' }));
  fireEvent.click(button('Levetiracetam · Oral Pill, another strength'));
  expect(yes().disabled).toBe(true);
  fireEvent.click(button('No'));
  fireEvent.click(button('Levetiracetam XR · Oral Pill'));
  expect(screen.queryByText(/tap No/)).toBeNull();
  fireEvent.click(yes());
  expect(onUse).toHaveBeenCalledWith(levXr, 0);
  fireEvent.click(button('No'));
  fireEvent.click(button('None of these'));
  expect(onNo).toHaveBeenCalledTimes(1);
});

it('chooses nothing when it could be two different medicines', () => {
  const { onUse, onNo } = show([{ entry: lev, strength: 1 }, { entry: clonidine, strength: 0 }], { unclear: true });
  expect(screen.getByText('Which medicine is it?')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Yes, fill it in' })).toBeNull();
  fireEvent.click(button('None of these'));
  expect(onNo).toHaveBeenCalled();
  fireEvent.click(button('Clonidine · Oral Pill'));
  fireEvent.click(yes());
  expect(onUse).toHaveBeenCalledWith(clonidine, 0);
});

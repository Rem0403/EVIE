// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/entries.js', () => ({ addEntry: vi.fn(() => 'n1') }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../components/MedPhotoField.jsx', () => ({ default: ({ onChange }) => <button type="button" onClick={() => onChange({ photoId: 'x', photo: 'data:x' })}>Fake photo</button> }));
vi.mock('../lib/attachments.js', async (orig) => ({ ...(await orig()), saveAttachments: vi.fn() }));
vi.mock('../lib/medicines.js', async (orig) => {
  const real = await orig();
  const list = real.toEntries({ version: 't', meds: [['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']]] });
  return { ...real, loadMedicines: () => Promise.resolve(list) };
});

import QuickLog from './QuickLog.jsx';
import { addEntry } from '../data/entries.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { saveAttachments } from '../lib/attachments.js';

URL.createObjectURL = vi.fn(() => 'blob:x');
URL.revokeObjectURL = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const note = () => render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="note" entries={[]} onDone={vi.fn()} />);
const pick = (...files) => fireEvent.change(document.querySelector('input[type=file]'), { target: { files } });

it('saves a note with several attached files, recording whose phone has them', async () => {
  saveAttachments.mockResolvedValue([{ id: 'a1', name: 'rash.png', type: 'image/png', size: 3 }, { id: 'a2', name: 'letter.pdf', type: 'application/pdf', size: 5 }]);
  note();
  fireEvent.change(document.querySelector('textarea'), { target: { value: 'Rash on arm' } });
  pick(new File(['abc'], 'rash.png', { type: 'image/png' }), new File(['hello'], 'letter.pdf', { type: 'application/pdf' }));
  expect(screen.getByText('letter.pdf')).toBeTruthy();
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(addEntry).toHaveBeenCalledTimes(1));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ type: 'note', note: 'Rash on arm', attachmentsOn: 'Remy', attachments: [{ id: 'a1' }, { id: 'a2' }] });
});

it('saves the note without the files, once, if the phone cannot store them', async () => {
  saveAttachments.mockRejectedValue(new Error('quota'));
  note();
  fireEvent.change(document.querySelector('textarea'), { target: { value: 'Rash on arm' } });
  pick(new File(['abc'], 'rash.png', { type: 'image/png' }));
  fireEvent.click(screen.getByText('Save'));
  expect(await screen.findByText(/Couldn.t save the files on this phone/)).toBeTruthy();
  expect(screen.queryByText('Save')).toBeNull();
  expect(addEntry).toHaveBeenCalledTimes(1);
  expect(addEntry.mock.calls[0][1]).not.toHaveProperty('attachments');
});

it('accepts a note that is only an attachment', async () => {
  saveAttachments.mockResolvedValue([{ id: 'a1', name: 'plan.pdf', type: 'application/pdf', size: 5 }]);
  note();
  pick(new File(['hello'], 'plan.pdf', { type: 'application/pdf' }));
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(addEntry).toHaveBeenCalled());
});

it('logs a behavior with what came before, what helped, length and intensity', () => {
  render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="behavior" entries={[]} onDone={vi.fn()} />);
  const from = (field, ...names) => {
    fireEvent.click(screen.getByRole('button', { name: field }));
    for (const name of names) fireEvent.click(within(screen.getByRole('menu', { name: field })).getByText(name));
  };
  from(/^What happened/, 'Shutdown');
  from(/^Before/, 'Sensory (noise, light, crowds)', 'Pain or unwell');
  expect(screen.getByRole('button', { name: 'Remove Pain or unwell' })).toBeTruthy();
  fireEvent.pointerDown(document.body);
  from(/^What helped/, 'Quiet or dim space');
  from(/^How long/, '5–15 min');
  from(/^Intensity/, 'Severe');
  from(/^Intensity/, 'Severe'); // picking it again clears it
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({
    type: 'behavior', kind: 'shutdown', before: ['sensory', 'pain'], helped: ['quiet'], length: '5to15', intensity: undefined,
  }));
});

it('asks nothing more for a good day', () => {
  render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="behavior" entries={[]} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /^What happened/ }));
  fireEvent.click(screen.getByText('Good day'));
  expect(screen.queryByText('Before')).toBeNull();
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.lastCall[1]).not.toHaveProperty('before');
});

it('refuses a note containing an ID number', () => {
  render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="note" entries={[]} onDone={vi.fn()} />);
  fireEvent.change(document.querySelector('textarea'), { target: { value: 'SSN 123-45-6789 for the form' } });
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText(/Social Security or Medicaid/)).toBeTruthy();
  expect(addEntry).not.toHaveBeenCalled();
});

const goals = [
  { id: 'g1', title: 'Ask for more', status: 'active', createdAt: 2 },
  { id: 'g2', title: 'Shoes on', status: 'active', createdAt: 1 },
  { id: 'g3', title: 'Old goal', status: 'met', createdAt: 3 },
];
const goalLog = (extra = {}) => render(
  <QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="goal" entries={[]} goals={goals} onDone={vi.fn()} {...extra} />,
);

it('logs goal practice against one goal, with how it went, apart from notes', () => {
  goalLog();
  expect(screen.getByRole('heading', { name: 'Log goal' })).toBeTruthy();
  expect(screen.queryByText('Old goal')).toBeNull(); // only goals being worked on
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Choose which goal.')).toBeTruthy();
  fireEvent.click(screen.getByText('Shoes on'));
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Choose how it went.')).toBeTruthy();
  fireEvent.click(screen.getByText('With help'));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenCalledWith('c1', expect.objectContaining({
    type: 'goal', goalId: 'g2', goalTitle: 'Shoes on', result: 'help', createdBy: 'u1',
  }));
});

it('starts on the goal it was opened from', () => {
  goalLog({ goalId: 'g1' });
  expect(screen.getByText('Ask for more').getAttribute('aria-pressed')).toBe('true');
});

it('picks a medication from the list and saves both names and the strength', async () => {
  render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="med" entries={[]} onDone={vi.fn()} />);
  const box = screen.getByRole('combobox', { name: 'Medication' });
  await act(async () => { fireEvent.focus(box); });
  fireEvent.change(box, { target: { value: 'kep' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Keppra · Oral Pill · levetiracetam' }));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ type: 'med', medName: 'Keppra (levetiracetam)', dose: '250 mg' }));
});

it('saves a photo with a logged dose, under the entry’s own id', () => {
  const med = () => render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="med" entries={[]} onDone={vi.fn()} />);
  med();
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Keppra' } });
  fireEvent.click(screen.getByText('Fake photo'));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ type: 'med', medName: 'Keppra', photoStatus: 'shared' });
  expect(saveMedPhotos).toHaveBeenCalledWith('c1', 'u1', { add: [{ id: 'n1', photo: 'data:x' }], remove: [] });
  cleanup();
  vi.clearAllMocks();
  med();
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Keppra' } });
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.calls[0][1].photoStatus).toBeUndefined();
  expect(saveMedPhotos).not.toHaveBeenCalled();
});

it('offers the care plan’s medicines to tap when nothing is filled in', () => {
  render(<QuickLog circle={{ id: 'c1', meds: [{ name: 'Keppra', dose: '500 mg', times: ['08:00'] }, { name: 'Clobazam', times: ['20:00'] }] }}
    me={{ uid: 'u1', name: 'Remy' }} type="med" entries={[]} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Keppra · 500 mg' }));
  expect(screen.queryByRole('button', { name: 'Clobazam' })).toBeNull();
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ medName: 'Keppra', dose: '500 mg' }));
});

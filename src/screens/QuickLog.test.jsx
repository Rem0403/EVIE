// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/entries.js', () => ({ addEntry: vi.fn(() => 'n1'), addMedicine: vi.fn(() => Promise.resolve()), deleteEntry: vi.fn(() => Promise.resolve()), saveCircleWithEntries: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/circles.js', () => ({ changeOwnChoice: vi.fn(() => Promise.resolve()), updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../components/MedPhotoField.jsx', () => ({ default: ({ onChange }) => <button type="button" onClick={() => onChange({ photoId: 'x', photo: 'data:x' })}>Fake photo</button> }));
vi.mock('../lib/attachments.js', async (orig) => ({ ...(await orig()), saveAttachments: vi.fn() }));
vi.mock('../lib/medicines.js', async (orig) => {
  const real = await orig();
  const list = real.toEntries({ version: 't', meds: [['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']]] });
  return { ...real, loadMedicines: () => Promise.resolve(list) };
});

import QuickLog from './QuickLog.jsx';
import { addEntry, addMedicine, saveCircleWithEntries } from '../data/entries.js';
import { changeOwnChoice, updateCircle } from '../data/circles.js';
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
}, 15000);   // a long walk through the form, slow on a busy computer

it('adds a choice of the family’s own, logs its words, and refuses an ID number', () => {
  render(<QuickLog circle={{ id: 'c1', profile: { behaviorHelped: ['Weighted blanket'] } }} me={{ uid: 'u1', name: 'Remy' }} type="behavior" entries={[]} onDone={vi.fn()} />);
  const add = (text) => {
    fireEvent.change(screen.getByPlaceholderText('Type your own'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  };
  fireEvent.click(screen.getByRole('button', { name: /^Before/ }));
  add('Vacuum cleaner');
  expect(changeOwnChoice).toHaveBeenCalledWith('c1', 'behaviorBefore', { add: 'Vacuum cleaner' });
  add('SSN 123-45-6789');
  expect(changeOwnChoice).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Social Security or Medicaid/)).toBeTruthy();
  fireEvent.pointerDown(document.body);
  fireEvent.click(screen.getByRole('button', { name: /^What helped/ }));
  fireEvent.click(screen.getByText('Weighted blanket'));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ before: ['Vacuum cleaner'], helped: ['Weighted blanket'] }));
});

it('takes a behavior in the family’s own words, and goes back to Other when it’s taken off the list', () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<QuickLog circle={{ id: 'c1', profile: { behaviorKind: ['Ran off'] } }} me={{ uid: 'u1', name: 'Remy' }} type="behavior" entries={[]} onDone={vi.fn()} />);
  const field = screen.getByRole('button', { name: /^What happened/ });
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Ran off' }));
  expect(field.textContent).toBe('Ran off');
  fireEvent.click(field);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Take Ran off off the list' }));
  expect(changeOwnChoice).toHaveBeenCalledWith('c1', 'behaviorKind', { remove: 'Ran off' });
  expect(field.textContent).toBe('Other');
  fireEvent.change(screen.getByPlaceholderText('Type your own'), { target: { value: 'Hid under the bed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(changeOwnChoice).toHaveBeenCalledWith('c1', 'behaviorKind', { add: 'Hid under the bed' });
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ type: 'behavior', kind: 'Hid under the bed' }));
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
  fireEvent.click(screen.getByText('As-needed medicine'));
  const box = screen.getByRole('combobox', { name: 'Medication' });
  await act(async () => { fireEvent.focus(box); });
  fireEvent.change(box, { target: { value: 'kep' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Keppra · Oral Pill · Levetiracetam' }));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ type: 'med', medName: 'Keppra (Levetiracetam)', dose: '250 mg' }));
});

it('saves a photo with a logged dose, under the entry’s own id', () => {
  const med = () => {
    render(<QuickLog circle={{ id: 'c1' }} me={{ uid: 'u1', name: 'Remy' }} type="med" entries={[]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByText('As-needed medicine'));
  };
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

const PLAN = [
  { name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], purpose: 'seizures', notes: 'with food' },
  { name: 'Clobazam', dose: '', times: ['20:00'] },
];
const medLog = (circle = {}, props = {}) => {
  const all = { onDone: vi.fn(), onEditMeds: vi.fn(), entries: [], ...props };
  render(<QuickLog circle={{ id: 'c1', meds: PLAN, ...circle }} me={{ uid: 'u1', name: 'Remy' }} type="med" {...all} />);
  return all;
};

it('lists the care plan’s medicines, and opens one in full to log it', () => {
  const at = Date.now() - 60000;
  const { onDone, onEditMeds } = medLog({}, { entries: [
    { id: 'e2', type: 'med', status: 'missed', medName: 'Keppra', occurredAt: at + 1000, createdByName: 'Ana' },
    { id: 'e1', type: 'med', status: 'given', medName: 'Keppra (levetiracetam)', dose: '250 mg', occurredAt: at, createdByName: 'Sam' },
  ] });
  expect(screen.queryByText('Save')).toBeNull(); // nothing can be logged before one is chosen
  expect(within(screen.getByRole('list', { name: 'Medications' })).getAllByRole('button')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: /^Keppra.*500 mg/ }));
  const facts = screen.getByRole('region', { name: 'Keppra' }).textContent;
  for (const part of ['500 mg', '8:00 AM, 8:00 PM', 'seizures', 'with food', '250 mg · Sam']) expect(facts).toContain(part);
  expect(facts).not.toContain('Ana'); // a missed dose wasn't given
  fireEvent.click(screen.getByRole('button', { name: 'Edit Keppra in the care plan' }));
  expect(onEditMeds).toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ medName: 'Keppra', dose: '500 mg', status: 'given' }));
  expect(onDone).toHaveBeenCalled();
});

it('logs a different amount this time, and starts over on another medicine', () => {
  medLog();
  fireEvent.click(screen.getByRole('button', { name: /^Keppra/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Change the amount this time' }));
  expect(screen.queryByRole('combobox')).toBeNull(); // the medicine itself is settled
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '750 mg' } });
  fireEvent.click(screen.getByText('Missed'));
  fireEvent.click(screen.getByText('Back'));
  fireEvent.click(screen.getByRole('button', { name: /^Clobazam/ }));
  expect(screen.getByRole('region', { name: 'Clobazam' }).textContent).toContain('Not listed');
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ medName: 'Clobazam', dose: undefined, status: 'given' }));
  cleanup();
  medLog();
  fireEvent.click(screen.getByRole('button', { name: /^Keppra/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Change the amount this time' }));
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '750 mg' } });
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ medName: 'Keppra', dose: '750 mg' }));
});

it('logs an as-needed medicine: empty to start, never offering one that isn’t in the list any more', () => {
  medLog({}, { entries: [
    { id: 'e2', type: 'med', status: 'given', medName: 'Keppra', dose: '500 mg', occurredAt: 2 },
    { id: 'e1', type: 'med', status: 'given', medName: 'Tylenol', dose: '160 mg', occurredAt: 1 },
  ] });
  fireEvent.click(screen.getByText('As-needed medicine'));
  expect(screen.getByLabelText('Medication').value).toBe('');
  expect(screen.queryByText(/Keppra|Tylenol/)).toBeNull();
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Tylenol' } });
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '160 mg' } });
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry).toHaveBeenLastCalledWith('c1', expect.objectContaining({ medName: 'Tylenol', dose: '160 mg' }));
});

it('lowers the count when a dose is logged, and shows it low in the list', () => {
  const meds = [{ ...PLAN[0], supplyId: 's1' }];
  medLog({ meds, supply: { s1: { left: 10, each: 2, refill: '2099-01-04', at: Date.now() - 3600_000 } } });
  expect(screen.getByRole('button', { name: /^Keppra/ }).textContent).toContain('10 left · 2 days · Refill Jan 4');
  fireEvent.click(screen.getByRole('button', { name: /^Keppra/ }));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ supplyId: 's1', used: 2 });
  expect(Object.keys(updateCircle.mock.calls[0][1])).toEqual(['supply.s1.left']);
});

it('sets how many are left and a refill date', () => {
  medLog();
  fireEvent.click(screen.getByRole('button', { name: /^Keppra/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Add refill' }));
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByRole('alert').textContent).toBe('Enter how many are left or a refill date.');
  fireEvent.change(screen.getByLabelText('Left now'), { target: { value: '60' } });
  fireEvent.change(screen.getByLabelText('Refill date'), { target: { value: '2027-01-20' } });
  fireEvent.click(screen.getByText('Save'));
  const [id, patch] = updateCircle.mock.calls[0];
  expect(id).toBe('c1');
  const { supplyId } = patch.meds[0];
  expect(patch[`supply.${supplyId}`]).toMatchObject({ left: 60, each: 1, refill: '2027-01-20' });
  expect(patch.meds[1]).toEqual(PLAN[1]);
  expect(screen.getByRole('region', { name: 'Keppra' })).toBeTruthy(); // back on the medicine
});

it('takes a dose off a count made while its page was open, unless its time was set earlier', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 31, 8, 0, 50));
  const page = (circle) => <QuickLog circle={{ id: 'c1', meds: PLAN, ...circle }} me={{ uid: 'u1', name: 'Remy' }} type="med" entries={[]} onDone={vi.fn()} />;
  const count = (setTime) => {
    const { rerender } = render(page());
    fireEvent.click(screen.getByRole('button', { name: /^Keppra/ }));
    if (setTime) fireEvent.change(screen.getByLabelText('When'), { target: { value: '2026-12-31T07:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add refill' }));
    fireEvent.change(screen.getByLabelText('Left now'), { target: { value: '10' } });
    vi.setSystemTime(Date.now() + 90_000);
    fireEvent.click(screen.getByText('Save'));
    const patch = updateCircle.mock.lastCall[1];
    const [key] = Object.keys(patch).filter((k) => k.startsWith('supply.'));
    rerender(page({ meds: patch.meds, supply: { [key.slice(7)]: patch[key] } }));
    fireEvent.click(screen.getByText('Save'));
    cleanup();
    return addEntry.mock.lastCall[1];
  };
  expect(count(false)).toMatchObject({ used: 1, occurredAt: new Date(2026, 11, 31, 8, 2).getTime() });
  const earlier = count(true);
  expect(earlier.occurredAt).toBe(new Date(2026, 11, 31, 7, 30).getTime());
  expect(earlier.used).toBeUndefined();
  vi.useRealTimers();
});

it('deletes a medicine only after asking, as stopped or listed by mistake', () => {
  vi.useFakeTimers();
  const ask = () => {
    fireEvent.click(screen.getByRole('button', { name: /^Clobazam/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    return within(screen.getByRole('alertdialog', { name: 'Delete Clobazam?' }));
  };
  medLog();
  fireEvent.click(ask().getByText('Cancel'));
  act(() => { vi.runAllTimers(); });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(saveCircleWithEntries).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Back'));
  fireEvent.click(ask().getByRole('button', { name: 'Delete' }));
  expect(saveCircleWithEntries).toHaveBeenLastCalledWith('c1', { meds: [PLAN[0]] }, [expect.objectContaining({ type: 'medchange', change: 'stopped', medName: 'Clobazam' })]);
  expect(screen.getByRole('status').textContent).toBe('Deleted');
  act(() => { vi.runAllTimers(); });
  expect(screen.getByRole('list', { name: 'Medications' })).toBeTruthy();
  const again = ask();
  fireEvent.click(again.getByText('Listed by mistake'));
  fireEvent.click(again.getByRole('button', { name: 'Delete' }));
  expect(saveCircleWithEntries.mock.lastCall[2]).toEqual([]);
  vi.useRealTimers();
});

it('after the last medicine is deleted, shows a blank page and every medicine to choose from', async () => {
  vi.useFakeTimers();
  const page = (meds) => (
    <QuickLog circle={{ id: 'c1', meds }} me={{ uid: 'u1', name: 'Remy' }} type="med" onDone={vi.fn()}
      entries={[{ id: 'e1', type: 'med', status: 'given', medName: 'Clobazam', dose: '10 mg', occurredAt: 1 }]} />
  );
  const { rerender } = render(page([PLAN[1]]));
  fireEvent.click(screen.getByRole('button', { name: /^Clobazam/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
  rerender(page([])); // the list empties at once, while the check is still being drawn
  expect(screen.getByRole('status').textContent).toBe('Deleted');
  await act(async () => { vi.runAllTimers(); });
  vi.useRealTimers();
  expect(screen.getByText('No medications')).toBeTruthy();
  expect(screen.queryByText('Save')).toBeNull();
  expect(screen.queryByText(/Clobazam/)).toBeNull();
  fireEvent.click(within(await screen.findByRole('list', { name: 'A–Z' })).getByRole('button', { name: /^Keppra/ }));
  expect(screen.getByRole('heading', { name: 'New medication' })).toBeTruthy();
  expect(screen.getByLabelText('Medication').value).toBe('Keppra (Levetiracetam)');
  expect(screen.getByRole('slider')).toBeTruthy();
  fireEvent.click(screen.getByText('Add medication'));
  expect(addMedicine.mock.calls[0][1]).toMatchObject({ name: 'Keppra (Levetiracetam)', dose: '250 mg' });
});

const newMed = (name) => {
  fireEvent.click(screen.getByText('+ New medication'));
  if (name) fireEvent.change(screen.getByRole('combobox', { name: 'Medication' }), { target: { value: name } });
};

it('adds a new medicine to the care plan without logging a dose', () => {
  medLog();
  newMed('Lamictal');
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '25 mg' } });
  fireEvent.click(screen.getByText('Fake photo'));
  fireEvent.click(screen.getByText('Add medication'));
  const [id, med, entries] = addMedicine.mock.calls[0];
  expect(id).toBe('c1');
  expect(med).toEqual({ name: 'Lamictal', dose: '25 mg', times: ['08:00'], purpose: '', notes: '', photoId: 'x' });
  expect(entries).toEqual([expect.objectContaining({ type: 'medchange', change: 'started', medName: 'Lamictal', to: '25 mg', createdBy: 'u1' })]);
  expect(saveMedPhotos).toHaveBeenCalledWith('c1', 'u1', { add: [{ id: 'x', photo: 'data:x' }], remove: [] });
  expect(addEntry).not.toHaveBeenCalled();
  expect(screen.getByRole('list', { name: 'Medications' })).toBeTruthy(); // back on the list
});

it('puts one they already take in the care plan, and not on the timeline', () => {
  medLog({ meds: undefined }); // as in a new circle that skipped medications: no list yet
  newMed('Lamictal'); // a first one is taken as one they already take
  fireEvent.click(screen.getByText('Add medication'));
  expect(addMedicine.mock.calls[0][2]).toEqual([]);
});

it('won’t add a medicine with no name, one already listed, an ID number or a start in the future', () => {
  medLog();
  newMed();
  const add = () => { fireEvent.click(screen.getByText('Add medication')); return screen.getByRole('alert').textContent; };
  const name = screen.getByRole('combobox', { name: 'Medication' });
  expect(add()).toBe('Enter the medication name.');
  fireEvent.change(name, { target: { value: 'levetiracetam (Keppra)' } });
  expect(add()).toMatch(/^Keppra is already in the care plan/);
  fireEvent.change(name, { target: { value: 'Lamictal' } });
  fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'SSN 123-45-6789' } });
  expect(add()).toMatch(/Social Security or Medicaid/);
  fireEvent.change(screen.getByLabelText('Notes'), { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2099-01-01T08:00' } });
  expect(add()).toBe('The time can’t be in the future.');
  expect(addMedicine).not.toHaveBeenCalled();
});

const sideEffect = (props = {}) => {
  const onDone = vi.fn();
  render(<QuickLog circle={{ id: 'c1', meds: [{ name: 'Keppra', dose: '500 mg', times: ['08:00'] }, { name: 'Keppra', dose: '750 mg', times: ['20:00'] }] }}
    me={{ uid: 'u1', name: 'Remy' }} type="sideeffect" entries={[]} onDone={onDone} {...props} />);
  return onDone;
};

it('logs a side effect: what it was, and the medicine and intensity if known', () => {
  const onDone = sideEffect();
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Choose what you noticed.')).toBeTruthy();
  expect(addEntry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /^Side effect/ }));
  fireEvent.click(screen.getByText('Sleepy or tired'));
  fireEvent.click(screen.getByText('Upset stomach'));
  fireEvent.pointerDown(document.body);
  fireEvent.click(screen.getByRole('button', { name: /^Medicine/ }));
  expect(screen.getAllByRole('menuitemradio', { name: 'Keppra' })).toHaveLength(1); // listed twice in the plan, once here
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Keppra' }));
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.calls[0][1]).toMatchObject({ type: 'sideeffect', effects: ['sleepy', 'stomach'], medName: 'Keppra', intensity: undefined, createdBy: 'u1' });
  expect(onDone).toHaveBeenCalled();
});

it('says not to stop a medicine, and when to call the doctor for a rash or a change in mood', () => {
  sideEffect({ circle: { id: 'c1' } });
  expect(screen.getByText('Don’t stop or change a medicine without talking to the doctor.')).toBeTruthy();
  expect(screen.queryByText(/^Rash:/)).toBeNull();
  expect(screen.queryByRole('button', { name: /^Medicine/ })).toBeNull(); // no medicines in the care plan
  const pick = (name) => { fireEvent.click(screen.getByRole('button', { name: /^Side effect/ })); fireEvent.click(screen.getByRole('menuitemcheckbox', { name })); };
  pick('Rash');
  expect(screen.getByRole('status').textContent).toBe('Rash: call the doctor immediately.');
  pick('Mood or behavior');
  expect(screen.getByRole('status').textContent).toMatch(/hurting themselves: call the doctor right away/);
});

it.each([
  ['Skin rash on arms', /^Rash: call/], ['Hives', /^Rash: call/], ['Aggressive', /right away/], ['Says he wants to hurt himself', /right away/], ['Sore gums', /^$/],
])('takes “%s” typed after Other, with the doctor line if it needs one', (typed, line) => {
  sideEffect();
  fireEvent.click(screen.getByRole('button', { name: /^Side effect/ }));
  fireEvent.change(screen.getByPlaceholderText('Type your own'), { target: { value: typed } });
  fireEvent.pointerDown(screen.getByText('Save')); // no tap on Add
  expect(changeOwnChoice).toHaveBeenLastCalledWith('c1', 'sideEffects', { add: typed });
  expect(screen.getByRole('status').textContent).toMatch(line);
  fireEvent.click(screen.getByText('Save'));
  expect(addEntry.mock.lastCall[1]).toMatchObject({ type: 'sideeffect', effects: [typed] });
});

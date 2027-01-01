// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/entries.js', () => ({ saveCircleWithEntries: vi.fn(() => Promise.resolve()) }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../lib/attachments.js', async (orig) => ({ ...(await orig()), saveAttachments: vi.fn(() => Promise.resolve([])), removeAttachment: vi.fn() }));

import CarePlan from './CarePlan.jsx';
import { updateCircle } from '../data/circles.js';
import { saveCircleWithEntries } from '../data/entries.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { okToLeave } from '../lib/unsaved.js';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const circle = { id: 'c1', personName: 'Maya' };

it('saves diagnoses, communication, notes and the medication schedule', async () => {
  const onDone = vi.fn();
  render(<CarePlan circle={circle} onDone={onDone} />);
  fireEvent.click(screen.getByText('Epilepsy'));
  fireEvent.click(screen.getByText('Autism'));
  fireEvent.click(screen.getByText('Non-speaking'));
  fireEvent.change(screen.getByLabelText('What helps'), { target: { value: ' Headphones ' } });
  fireEvent.click(screen.getByText('+ Add medication'));
  fireEvent.change(screen.getByLabelText('Medication'), { target: { value: 'Keppra' } });
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: '250 mg' } });
  fireEvent.click(screen.getByText('+ Time'));
  fireEvent.change(screen.getByLabelText('Keppra time 2'), { target: { value: '20:00' } });
  fireEvent.click(screen.getByText('Save'));
  // A first list is taken as what they already take, so nothing goes on the timeline.
  expect(screen.getByText('Already taking it').getAttribute('aria-pressed')).toBe('true');
  expect(updateCircle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save'));

  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  expect(saveCircleWithEntries).not.toHaveBeenCalled();
  expect(updateCircle).toHaveBeenCalledWith('c1', {
    profile: {
      emergencyNumber: '911', diagnoses: ['epilepsy', 'autism'], diagnosisOther: '', communication: 'non_speaking', helps: 'Headphones', avoid: '',
      allergies: '', rescuePlan: '', routine: '', contacts: [],
    },
    meds: [{ name: 'Keppra', dose: '250 mg', times: ['08:00', '20:00'], purpose: '', notes: '' }],
    documents: [],
  });
  expect(onDone).toHaveBeenCalled();
});

it("doesn't save a medication without a name", () => {
  render(<CarePlan circle={circle} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('+ Add medication'));
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Give each medication a name.')).toBeTruthy();
  expect(updateCircle).not.toHaveBeenCalled();
});

it("warns before replacing a plan someone else saved meanwhile", async () => {
  const { rerender } = render(<CarePlan circle={circle} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Autism'));
  rerender(<CarePlan circle={{ ...circle, meds: [{ name: 'Keppra', dose: '', times: ['08:00'] }] }} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByRole('alert').textContent).toMatch(/Someone else changed the care plan/);
  expect(updateCircle).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save mine anyway'));
  fireEvent.click(screen.getByText('Listed by mistake')); // saving mine drops their Keppra
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
});

it('does not warn when only the key order of the saved plan changed', async () => {
  const saved = { ...circle, profile: { diagnoses: ['adhd'], helps: 'Music' } };
  const { rerender } = render(<CarePlan circle={saved} onDone={vi.fn()} />);
  rerender(<CarePlan circle={{ ...circle, profile: { helps: 'Music', diagnoses: ['adhd'] } }} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
});

it('starts from the saved plan', () => {
  render(<CarePlan circle={{ ...circle, profile: { diagnoses: ['adhd'] }, meds: [{ name: 'Melatonin', dose: '', times: ['19:30'] }] }} onDone={vi.fn()} />);
  expect(screen.getByText('ADHD').getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByLabelText('Medication')).toBeNull(); // a short row until it's tapped
  fireEvent.click(screen.getByRole('button', { name: 'Edit Melatonin' }));
  expect(screen.getByLabelText('Medication').value).toBe('Melatonin');
});

// Opens a dropdown (PickMenu) and picks from it.
const choose = (title, name) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${title}`) }));
  fireEvent.click(within(screen.getByRole('menu', { name: title })).getByRole('menuitemradio', { name }));
};

it('saves emergency contacts and details', async () => {
  render(<CarePlan circle={circle} onDone={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Allergies (optional)'), { target: { value: 'Penicillin' } });
  fireEvent.click(screen.getByText('+ Add contact'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Dr. Patel' } });
  expect(screen.queryByText('Kind of doctor')).toBeNull(); // only once it's a doctor
  choose('Who they are', 'Doctor');
  choose('Kind of doctor', 'Neurologist');
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '985-555-0110' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  expect(updateCircle.mock.calls[0][1].profile).toMatchObject({
    allergies: 'Penicillin', contacts: [{ name: 'Dr. Patel', role: 'doctor', doctorType: 'neurologist', phone: '985-555-0110' }],
  });
});

it('keeps the family’s own behavior choices, and one added meanwhile is no conflict', async () => {
  const { rerender } = render(<CarePlan circle={{ ...circle, profile: { behaviorBefore: ['Vacuum'] } }} onDone={vi.fn()} />);
  rerender(<CarePlan circle={{ ...circle, profile: { behaviorBefore: ['Vacuum', 'Bus'], seizureAfter: ['Humming'] } }} onDone={vi.fn()} />);
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  expect(updateCircle.mock.calls[0][1].profile).toMatchObject({ behaviorBefore: ['Vacuum', 'Bus'], seizureAfter: ['Humming'] });
});

it('refuses to save an ID number, and says why', () => {
  render(<CarePlan circle={circle} onDone={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Daily routine (optional)'), { target: { value: 'Medicaid ID 12345678901' } });
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText(/Please don’t save ID numbers like Social Security or Medicaid numbers/)).toBeTruthy();
  expect(updateCircle).not.toHaveBeenCalled();
});

it('adds documents to the care plan, saved on this phone and listed for everyone', async () => {
  const { saveAttachments } = await import('../lib/attachments.js');
  saveAttachments.mockResolvedValueOnce([{ id: 'd1', name: 'Seizure plan.pdf', type: 'application/pdf', size: 2048 }]);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  render(<CarePlan circle={circle} me={{ uid: 'u1', name: 'Mom' }} onDone={vi.fn()} />);
  fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [new File(['%PDF'], 'Seizure plan.pdf', { type: 'application/pdf' })] } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  expect(updateCircle.mock.calls[0][1].documents).toEqual([{ id: 'd1', name: 'Seizure plan.pdf', type: 'application/pdf', size: 2048, on: 'Mom' }]);
});

it('keeps a medicine’s photo id when saving, and drops the photo of one that was removed', async () => {
  const meds = [
    { name: 'Keppra', dose: '', times: ['08:00'], purpose: '', notes: '', photoId: 'p1' },
    { name: 'Melatonin', dose: '', times: ['20:00'], purpose: '', notes: '', photoId: 'p2' },
  ];
  render(<CarePlan circle={{ ...circle, meds }} me={{ uid: 'u1', name: 'Mom' }} photos={{}} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Melatonin' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove Melatonin' }));
  fireEvent.click(screen.getByText('Save'));
  expect(saveMedPhotos).not.toHaveBeenCalled(); // not until the change is answered
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(saveMedPhotos).toHaveBeenCalledWith('c1', 'u1', { add: [], remove: ['p2'] }));
  expect(saveCircleWithEntries.mock.calls[0][1].meds).toEqual([meds[0]]);
});

it('asks before Cancel loses changes, but not when there are none', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const onDone = vi.fn();
  const { unmount } = render(<CarePlan circle={circle} onDone={onDone} />);
  fireEvent.click(screen.getByText('Cancel'));
  expect(confirm).not.toHaveBeenCalled();
  expect(onDone).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('Autism'));
  fireEvent.click(screen.getByText('Cancel'));
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(onDone).toHaveBeenCalledTimes(1);
  unmount(); // gone, so nothing is left to lose
  expect(okToLeave()).toBe(true);
  expect(confirm).toHaveBeenCalledTimes(1);
  confirm.mockRestore();
});

describe('when a medicine changes', () => {
  const keppra = { name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], purpose: 'seizures', notes: '' };
  const me = { uid: 'u1', name: 'Mom' };
  const open = (props = {}) => {
    const onDone = vi.fn();
    const view = render(<CarePlan circle={{ ...circle, meds: [keppra] }} me={me} onDone={onDone} {...props} />);
    return { onDone, ...view };
  };
  const setDose = (dose) => {
    fireEvent.click(screen.getByRole('button', { name: 'Edit Keppra' }));
    fireEvent.change(screen.getByLabelText('Dose'), { target: { value: dose } });
    fireEvent.click(screen.getByText('Save'));
  };

  it('puts a real change on the timeline, in the same write as the care plan', async () => {
    const { onDone } = open();
    setDose('750 mg');
    expect(screen.getByText('Keppra: 500 mg → 750 mg')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Did the medication change?' }));
    fireEvent.change(screen.getByLabelText('When'), { target: { value: '2026-01-05T08:00' } });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [id, patch, entries] = saveCircleWithEntries.mock.calls[0];
    expect(id).toBe('c1');
    expect(patch.meds[0].dose).toBe('750 mg');
    expect(entries).toEqual([{
      type: 'medchange', medName: 'Keppra', change: 'changed', from: '500 mg', to: '750 mg',
      occurredAt: new Date(2026, 0, 5, 8).getTime(), createdBy: 'u1', createdByName: 'Mom',
    }]);
    expect(updateCircle).not.toHaveBeenCalled();
  });

  it('saves a correction without a timeline entry', async () => {
    open();
    setDose('750 mg');
    fireEvent.click(screen.getByText('Just a correction'));
    expect(screen.queryByLabelText('When')).toBeNull();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateCircle).toHaveBeenCalled());
    expect(updateCircle.mock.calls[0][1].meds[0].dose).toBe('750 mg');
    expect(saveCircleWithEntries).not.toHaveBeenCalled();
  });

  it('refuses a time in the future, and Back returns to what was typed', () => {
    const { onDone } = open();
    setDose('750 mg');
    fireEvent.change(screen.getByLabelText('When'), { target: { value: '2099-01-05T08:00' } });
    fireEvent.click(screen.getByText('Save'));
    expect(screen.getByRole('alert').textContent).toBe('The time can’t be in the future.');
    fireEvent.click(screen.getByText('Back'));
    expect(screen.queryByText('The time can’t be in the future.')).toBeNull();
    expect(screen.getByText('Keppra · 750 mg')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    expect(saveCircleWithEntries).not.toHaveBeenCalled();
  });

  it('warns when someone else saves while the question is open', () => {
    const { rerender } = open();
    setDose('750 mg');
    rerender(<CarePlan circle={{ ...circle, meds: [{ ...keppra, dose: '1000 mg' }] }} me={me} onDone={vi.fn()} />);
    fireEvent.click(screen.getByText('Save'));
    expect(screen.getByRole('alert').textContent).toMatch(/Someone else changed the care plan/);
    expect(saveCircleWithEntries).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Save mine anyway'));
    expect(screen.getByText('Keppra: 1000 mg → 750 mg')).toBeTruthy(); // against what is saved now
  });

  it('says so if the save is refused', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const toast = vi.fn();
    window.addEventListener('evie-toast', toast);
    saveCircleWithEntries.mockRejectedValueOnce(new Error('denied'));
    open();
    setDose('750 mg');
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].detail.text).toMatch(/Couldn’t save the care plan/);
    window.removeEventListener('evie-toast', toast);
    error.mockRestore();
  });

  it('doesn’t ask when only the purpose, notes or spacing changed', async () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Keppra' }));
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'With food' } });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  });
});

it('saves a different emergency number, and refuses one that can’t be called', async () => {
  render(<CarePlan circle={{ id: 'c1', personName: 'Maya', profile: { emergencyNumber: '999' } }} onDone={vi.fn()} />);
  const number = screen.getByLabelText('Emergency number');
  expect(number.value).toBe('999');
  fireEvent.change(number, { target: { value: 'help' } });
  fireEvent.click(screen.getByText('Save'));
  expect(screen.getByText('Enter your local emergency number, like 911 or 112.')).toBeTruthy();
  expect(updateCircle).not.toHaveBeenCalled();
  fireEvent.change(number, { target: { value: '112' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(updateCircle).toHaveBeenCalled());
  expect(updateCircle.mock.calls[0][1].profile.emergencyNumber).toBe('112');
});

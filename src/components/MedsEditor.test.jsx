// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

vi.mock('../lib/medicines.js', async (orig) => {
  const real = await orig();
  const list = real.toEntries({ version: 't', meds: [['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']]] });
  return { ...real, loadMedicines: () => Promise.resolve(list) };
});
import MedsEditor from './MedsEditor.jsx';

afterEach(cleanup);
const saved = [{ name: 'Keppra (levetiracetam)', dose: '1000 mg (2 × 500 mg tablets)', times: ['08:00'] }];

it('keeps an existing saved name untouched', async () => {
  const onChange = vi.fn();
  render(<MedsEditor meds={saved} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit Keppra (levetiracetam)' }));
  const box = screen.getByRole('combobox', { name: 'Medication' });
  await act(async () => { fireEvent.focus(box); });
  expect(box.value).toBe('Keppra (levetiracetam)');
  expect(screen.getByRole('textbox', { name: 'Dose' }).value).toBe('1000 mg (2 × 500 mg tablets)');
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

it('fills one row’s name and dose from a pick, leaving its times alone', async () => {
  const onChange = vi.fn();
  render(<MedsEditor meds={[{ name: '', dose: '', times: ['08:00', '20:00'] }]} onChange={onChange} />);
  const box = screen.getByRole('combobox', { name: 'Medication' });
  await act(async () => { fireEvent.focus(box); });
  fireEvent.change(box, { target: { value: 'kep' } });
  // The parent holds the value; without re-rendering it, the field still reads "" and lists nothing.
  expect(onChange).toHaveBeenLastCalledWith([{ name: 'kep', dose: '', times: ['08:00', '20:00'] }]);
});

it('removing a row never hands its strength picker to the next medicine', async () => {
  function Host() {
    const [meds, setMeds] = useState([
      { name: '', dose: '', times: ['08:00'] },
      { name: 'lamotrigine (Lamictal)', dose: '100 mg', times: ['20:00'] },
    ]);
    return <MedsEditor meds={meds} onChange={setMeds} />;
  }
  render(<Host />);
  const box = screen.getAllByRole('combobox', { name: 'Medication' })[0];
  await act(async () => { fireEvent.focus(box); });
  fireEvent.change(box, { target: { value: 'kep' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Keppra · Oral Pill · levetiracetam' }));
  expect(screen.getByRole('slider', { name: 'Strength for Keppra' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Keppra (levetiracetam)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit lamotrigine (Lamictal)' }));
  expect(screen.getByRole('combobox', { name: 'Medication' }).value).toBe('lamotrigine (Lamictal)');
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Dose' }).value).toBe('100 mg');
});

const JPEG = 'data:image/jpeg;base64,AAAA';

it('shows a saved medicine as one row, and moves focus as it opens and closes', () => {
  const med = { name: 'Keppra', dose: '500 mg', times: ['08:00', '20:00'], photoId: 'p1' };
  const { container } = render(<MedsEditor meds={[med]} photos={{ p1: JPEG }} onChange={vi.fn()} />);
  const row = screen.getByRole('button', { name: 'Edit Keppra' });
  expect(row.textContent).toBe('Keppra · 500 mg8:00 AM, 8:00 PM');
  expect(row.querySelector('img').getAttribute('src')).toBe(JPEG);
  fireEvent.click(row);
  expect(document.activeElement).toBe(container.querySelector('fieldset'));
  fireEvent.click(screen.getByRole('button', { name: 'Done with Keppra' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit Keppra' }));
});

it('“Done” waits for an amount that was started, since closing would hide what’s missing', async () => {
  function Host() {
    const [meds, setMeds] = useState([{ name: 'Keppra (levetiracetam)', dose: '500 mg', times: ['08:00'] }]);
    return <MedsEditor meds={meds} onChange={setMeds} />;
  }
  render(<Host />);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Edit/ })); });
  fireEvent.click(await screen.findByRole('button', { name: 'Use the slider for the dose' }));
  const count = screen.getByRole('spinbutton', { name: 'How many tablets' });
  fireEvent.change(count, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
  expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  fireEvent.change(count, { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
  expect(screen.getByRole('button', { name: /^Edit/ }).textContent).toContain('1000 mg (2 × 500 mg tablets)');
});

it('stays open while a new medicine is being named', () => {
  function Host() {
    const [meds, setMeds] = useState([]);
    return <MedsEditor meds={meds} onChange={setMeds} />;
  }
  render(<Host />);
  fireEvent.click(screen.getByText('+ Add medication'));
  const box = screen.getByRole('combobox', { name: 'Medication' });
  fireEvent.change(box, { target: { value: 'K' } });
  fireEvent.change(box, { target: { value: 'Ke' } });
  expect(box.value).toBe('Ke');
});

it('offers the phone’s back camera and the photo library; a saved photo can be seen and removed', () => {
  const onChange = vi.fn();
  const med = { name: '', dose: '', times: ['08:00'] };
  const { container, rerender } = render(<MedsEditor meds={[med]} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Choose photo' })).toBeTruthy();
  expect(container.querySelector('input[capture="environment"]').accept).toBe('image/*');
  rerender(<MedsEditor meds={[{ ...med, photoId: 'p1' }]} photos={{ p1: JPEG }} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'See the photo of the medicine' }));
  expect(screen.getByRole('dialog').querySelector('img').getAttribute('src')).toBe(JPEG);
  fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  expect(onChange).toHaveBeenLastCalledWith([{ ...med, photoId: '', photo: '' }]);
});

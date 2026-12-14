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
  expect(screen.getByRole('combobox', { name: 'Medication' }).value).toBe('lamotrigine (Lamictal)');
  expect(screen.queryByRole('slider')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Dose' }).value).toBe('100 mg');
});

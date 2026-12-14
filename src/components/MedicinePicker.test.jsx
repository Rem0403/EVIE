// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { toEntries } from '../lib/medicines.js';

const FIXTURE = toEntries({ version: 'test', meds: [
  ['Keppra XR', 'Oral Pill', 1, ['levetiracetam'], ['500 mg 24 HR XR Tab']],
  ['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']],
  ['levetiracetam', 'Oral Liquid', 0, ['Keppra'], ['500 mg/5ml Sol']],
  ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab']],
  ['Diastat', 'Rectal', 1, ['diazepam'], ['0.5% Gel']],
  ['Lactocal', 'Oral Pill', 1, [], ['100-200-0.01-2-30-65-1-10-20-0.15-5-4,000-3.4-3-0.012-15 var units Tab']],
] });

const load = vi.fn();
vi.mock('../lib/medicines.js', async (real) => ({ ...(await real()), loadMedicines: () => load() }));
const { default: MedicinePicker } = await import('./MedicinePicker.jsx');

let onChange;
// A parent that keeps the fields, the way MedsEditor and Quick log do.
function Host({ start = {} }) {
  const [v, setV] = useState({ name: '', dose: '', ...start });
  return <MedicinePicker name={v.name} dose={v.dose} idBase="t" onChange={(p) => { onChange(p); setV((o) => ({ ...o, ...p })); }} />;
}

beforeEach(() => {
  onChange = vi.fn();
  load.mockReset().mockResolvedValue(FIXTURE);
});
afterEach(cleanup);

const nameField = () => screen.getByRole('combobox', { name: 'Medication' });
async function type(text) {
  const box = nameField();
  await act(async () => { fireEvent.focus(box); });
  await act(async () => { fireEvent.change(box, { target: { value: text } }); });
  return box;
}
async function pickKeppra() {
  const box = await type('kep');
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'Enter' });
  return box;
}

it('suggests medicines with their form and other name, and announces how many', async () => {
  render(<Host />);
  const box = await type('kep');
  expect(box.getAttribute('aria-expanded')).toBe('true');
  const list = screen.getByRole('listbox');
  expect(box.getAttribute('aria-controls')).toBe(list.id);
  expect(within(list).getByRole('option', { name: 'Keppra · Oral Pill · levetiracetam' })).toBeTruthy();
  expect(screen.getByText('4 suggestions').getAttribute('aria-live')).toBe('polite');
  expect(within(list).getAllByRole('option').at(-1).textContent).toBe('Use “kep” as typed');
});

it('picks with the keyboard: both names, and the lowest strength, one tablet', async () => {
  render(<Host />);
  const box = await type('kep');
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id);
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Keppra (levetiracetam)', dose: '250 mg' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('slider', { name: 'Strength for Keppra' }).getAttribute('aria-valuetext')).toBe('250 mg Tab');
  expect(screen.getByText('Use the dose on the prescription label.')).toBeTruthy();
});

it('counts tablets in halves, and saves the total with the count', async () => {
  render(<Host />);
  await pickKeppra();
  const howMany = screen.getByRole('group', { name: 'How many' });
  fireEvent.click(within(howMany).getByRole('button', { name: 'More' }));
  fireEvent.click(within(howMany).getByRole('button', { name: 'More' }));
  expect(onChange).toHaveBeenLastCalledWith({ dose: '500 mg (2 × 250 mg tablets)' });
  expect(screen.getByText('2 × 250 mg = 500 mg')).toBeTruthy();
  fireEvent.click(within(howMany).getByRole('button', { name: 'Fewer' }));
  fireEvent.click(within(howMany).getByRole('button', { name: 'Fewer' }));
  fireEvent.click(within(howMany).getByRole('button', { name: 'Fewer' }));
  expect(onChange).toHaveBeenLastCalledWith({ dose: '125 mg (½ × 250 mg tablet)' });
  expect(within(howMany).getByRole('button', { name: 'Fewer' }).disabled).toBe(true);
});

it('moves the strength with the slider', async () => {
  render(<Host />);
  await pickKeppra();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '500 mg' });
});

it('keeps a name that is not in the list, with no dose picker', async () => {
  render(<Host />);
  await type('Kepler drops');
  fireEvent.click(screen.getByRole('option', { name: 'Use “Kepler drops” as typed' }));
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Kepler drops' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.queryByRole('slider')).toBeNull();
});

it('“Other dose” closes the picker and puts the cursor in the dose field', async () => {
  render(<Host />);
  await pickKeppra();
  fireEvent.click(screen.getByRole('button', { name: 'Other dose' }));
  expect(screen.queryByRole('slider')).toBeNull();
  const doseField = screen.getByRole('textbox', { name: 'Dose' });
  expect(document.activeElement).toBe(doseField);
  expect(doseField.value).toBe('250 mg');
});

it('Escape closes the list without picking', async () => {
  render(<Host />);
  const box = await type('kep');
  fireEvent.keyDown(box, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(box.getAttribute('aria-expanded')).toBe('false');
  expect(onChange).toHaveBeenLastCalledWith({ name: 'kep' });
  fireEvent.keyDown(box, { key: 'ArrowDown' }); // and the arrow key brings it back
  expect(screen.getByRole('listbox')).toBeTruthy();
});

it('works as plain text fields when the list cannot load', async () => {
  load.mockRejectedValue(new Error('offline'));
  render(<Host />);
  await type('Keppra');
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Keppra' });
  expect(screen.queryByRole('listbox')).toBeNull();
  fireEvent.change(screen.getByRole('textbox', { name: 'Dose' }), { target: { value: '250 mg' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '250 mg' });
});

it('measures a liquid in ml, starting at 5', async () => {
  render(<Host />);
  const box = await type('levetiracetam');
  const liquid = screen.getByRole('option', { name: 'levetiracetam · Oral Liquid · Keppra' });
  fireEvent.click(liquid);
  expect(onChange).toHaveBeenLastCalledWith({ name: 'levetiracetam (Keppra)', dose: '500 mg (5 ml of 500 mg/5 ml)' });
  const ml = screen.getByRole('spinbutton', { name: 'Amount (ml)' });
  expect(ml.value).toBe('5');
  fireEvent.change(ml, { target: { value: '7.5' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '750 mg (7.5 ml of 500 mg/5 ml)' });
  expect(box.value).toBe('levetiracetam (Keppra)');
});

it('saves a gel by its strength, with no count', async () => {
  render(<Host />);
  await type('diastat');
  fireEvent.click(screen.getByRole('option', { name: 'Diastat · Rectal · diazepam' }));
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Diastat (diazepam)', dose: '0.5% gel' });
  expect(screen.queryByRole('group', { name: 'How many' })).toBeNull();
  expect(screen.getByText('0.5% Gel')).toBeTruthy();
});

it('leaves a saved name alone until someone types in it', async () => {
  render(<Host start={{ name: 'Keppra (levetiracetam)', dose: '500 mg' }} />);
  await act(async () => { fireEvent.focus(nameField()); });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
  expect(nameField().value).toBe('Keppra (levetiracetam)');
});

it('ArrowUp from the field goes to the last row, the “as typed” one', async () => {
  render(<Host />);
  const box = await type('kep');
  fireEvent.keyDown(box, { key: 'ArrowUp' });
  const rows = screen.getAllByRole('option');
  expect(box.getAttribute('aria-activedescendant')).toBe(rows.at(-1).id);
});

it('keeps the field focused when the list itself is pressed (its scrollbar), so it stays open', async () => {
  render(<Host />);
  await type('kep');
  expect(fireEvent.mouseDown(screen.getByRole('listbox'))).toBe(false); // default prevented
});

it('shows the ml range instead of a readout while the amount is empty or out of range', async () => {
  render(<Host />);
  await type('levetiracetam');
  fireEvent.click(screen.getByRole('option', { name: 'levetiracetam · Oral Liquid · Keppra' }));
  const ml = screen.getByRole('spinbutton', { name: 'Amount (ml)' });
  for (const v of ['', '0', '150']) {
    fireEvent.change(ml, { target: { value: v } });
    expect(screen.getByText('Enter 0.5 to 100 ml.')).toBeTruthy();
    expect(screen.queryByText(/ ml = /)).toBeNull();
  }
  expect(onChange).toHaveBeenLastCalledWith({ name: 'levetiracetam (Keppra)', dose: '500 mg (5 ml of 500 mg/5 ml)' });
});

it('leaves the dose for the label when a strength is too long to save (over 60 characters)', async () => {
  render(<Host />);
  await type('lactocal');
  fireEvent.click(screen.getByRole('option', { name: 'Lactocal · Oral Pill' }));
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Lactocal' });
  expect(screen.getByRole('textbox', { name: 'Dose' }).value).toBe('');
});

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
// The photo itself (camera, framing) has its own tests; here it's one tap. The reader "sees" readText's text.
const readText = vi.fn();
vi.mock('../lib/ocr.js', () => ({ readText: (canvas, found) => readText(canvas, found) }));
let sharp = {};
let scanList = []; // what the label scanner settled on
vi.mock('./MedPhotoField.jsx', () => ({
  default: ({ onChange, onFramed, onScanned }) => (
    <>
      <button onClick={() => onScanned({ list: scanList, photo: 'data:s' })}>scan</button>
      <button onClick={() => { onChange({ photoId: 'p', photo: 'data:p' }); onFramed(sharp, 'data:p'); }}>snap</button>
      <button onClick={() => onChange({ photoId: '', photo: '' })}>remove</button>
    </>
  ),
}));
const { default: MedicinePicker } = await import('./MedicinePicker.jsx');
const [, { readLabel }] = await Promise.all([import('../lib/ocr.js'), import('../lib/labelReader.js')]); // so the first photo here doesn't wait for them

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
  expect(within(list).getByRole('option', { name: 'Keppra · Oral Pill · Levetiracetam' })).toBeTruthy();
  expect(screen.getByText('4 suggestions').getAttribute('aria-live')).toBe('polite');
  expect(within(list).getAllByRole('option').at(-1).textContent).toBe('Use “kep” as typed');
});

it('picks with the keyboard: both names, and the lowest strength, one tablet', async () => {
  render(<Host />);
  const box = await type('kep');
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[0].id);
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Keppra (Levetiracetam)', dose: '250 mg' });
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

it('“Type the dose” closes the picker and puts the cursor in the dose field', async () => {
  render(<Host />);
  await pickKeppra();
  fireEvent.click(screen.getByRole('button', { name: 'Type the dose' }));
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
  const liquid = screen.getByRole('option', { name: 'Levetiracetam · Oral Liquid · Keppra' });
  fireEvent.click(liquid);
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Levetiracetam (Keppra)', dose: '500 mg (5 ml of 500 mg/5 ml)' });
  const ml = screen.getByRole('spinbutton', { name: 'Amount (ml)' });
  expect(ml.value).toBe('5');
  fireEvent.change(ml, { target: { value: '7.5' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '750 mg (7.5 ml of 500 mg/5 ml)' });
  expect(box.value).toBe('Levetiracetam (Keppra)');
});

it('saves a gel by its strength, with no count', async () => {
  render(<Host />);
  await type('diastat');
  fireEvent.click(screen.getByRole('option', { name: 'Diastat · Rectal · Diazepam' }));
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Diastat (Diazepam)', dose: '0.5% gel' });
  expect(screen.queryByRole('group', { name: 'How many' })).toBeNull();
  expect(screen.getByText('0.5% Gel')).toBeTruthy();
});

it('leaves a saved name alone until someone types in it', async () => {
  render(<Host start={{ name: 'Keppra (Levetiracetam)', dose: '500 mg' }} />);
  await act(async () => { fireEvent.focus(nameField()); });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
  expect(nameField().value).toBe('Keppra (Levetiracetam)');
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
  fireEvent.click(screen.getByRole('option', { name: 'Levetiracetam · Oral Liquid · Keppra' }));
  const ml = screen.getByRole('spinbutton', { name: 'Amount (ml)' });
  for (const v of ['', '0', '150']) {
    fireEvent.change(ml, { target: { value: v } });
    expect(screen.getByText('Set how many ml, from 0.1 to 100.')).toBeTruthy();
    expect(screen.queryByText(/ ml = /)).toBeNull();
  }
  expect(onChange).toHaveBeenLastCalledWith({ dose: '' }); // never the last amount, out of sight
});

it('leaves the dose for the label when a strength is too long to save (over 60 characters)', async () => {
  render(<Host />);
  await type('lactocal');
  fireEvent.click(screen.getByRole('option', { name: 'Lactocal · Oral Pill' }));
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Lactocal' });
  expect(screen.getByRole('textbox', { name: 'Dose' }).value).toBe('');
});

// ---- From a photo of the label

const onPhoto = vi.fn();
function PhotoHost({ start = {}, ...rest }) {
  const [v, setV] = useState({ name: '', dose: '', ...start });
  return <MedicinePicker name={v.name} dose={v.dose} idBase="t" photo="" onPhoto={onPhoto} {...rest}
    onChange={(p) => { onChange(p); setV((o) => ({ ...o, ...p })); }} />;
}
const sees = (text) => readText.mockReset().mockImplementation(async (canvas, found) => { found(text); return text; });
const snap = () => act(async () => { fireEvent.click(screen.getByText('snap')); await new Promise((r) => { setTimeout(r, 50); }); });

const yes = () => fireEvent.click(screen.getByRole('button', { name: 'Yes, fill it in' }));
const howMany = () => screen.getByRole('spinbutton', { name: 'How many tablets' });

it('fills in the name and strength from a photo, only after a yes; how many is left to set', async () => {
  sees('LEVETIRACETAM 500 MG TABLET');
  render(<PhotoHost />);
  await snap();
  expect(onPhoto).toHaveBeenCalledWith({ photoId: 'p', photo: 'data:p' });
  expect(onChange).not.toHaveBeenCalled();
  yes();
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Levetiracetam (Keppra)', dose: '' });
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'How much' }));
  expect(screen.getByText(/Now set how much/)).toBeTruthy();
  expect(howMany().checkValidity()).toBe(false); // so the form can't be saved without it
  const more = screen.getByRole('button', { name: 'More' });
  fireEvent.click(more);
  expect(onChange).toHaveBeenLastCalledWith({ dose: '500 mg' });
  expect(howMany().checkValidity()).toBe(true);
  fireEvent.click(more);
  expect(onChange).toHaveBeenLastCalledWith({ dose: '750 mg (1½ × 500 mg tablets)' });
  expect(screen.queryByText(/Now set how much/)).toBeNull();
});

it('slides to an amount, but a slide the phone interrupts sets nothing, not even how many', async () => {
  sees('KEPPRA 500 MG TABLETS');
  render(<PhotoHost />);
  await snap();
  yes();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100); // 250 mg at 0, 500 mg at 100
  const touch = (type, clientX) => fireEvent[type](screen.getByRole('slider'), { pointerId: 1, pointerType: 'touch', isPrimary: true, clientX });
  touch('pointerDown', 90);
  touch('pointerMove', 10);
  expect(howMany().value).toBe('1');
  expect(onChange).toHaveBeenLastCalledWith({ dose: '250 mg' });
  touch('pointerCancel', 10);
  vi.restoreAllMocks();
  expect(howMany().value).toBe('');
  expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('500 mg Tab');
  expect(onChange).toHaveBeenLastCalledWith({ dose: '' });
});

it('takes a typed count, and no dose is kept while it makes no sense', async () => {
  render(<Host />);
  await pickKeppra();
  fireEvent.change(howMany(), { target: { value: '3' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '750 mg (3 × 250 mg tablets)' });
  fireEvent.change(howMany(), { target: { value: '250' } }); // mg typed as a count
  expect(onChange).toHaveBeenLastCalledWith({ dose: '' });
  expect(screen.getByText('Set how many, from 0.25 to 10.')).toBeTruthy();
  expect(howMany().checkValidity()).toBe(false);
});

it('leaves a liquid’s amount empty until someone sets it', async () => {
  sees('LEVETIRACETAM 100 MG/ML SOLN');
  render(<PhotoHost />);
  await snap();
  yes();
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Levetiracetam (Keppra)', dose: '' });
  fireEvent.change(screen.getByRole('slider', { name: 'Slide to set the ml' }), { target: { value: '5' } });
  expect(onChange).toHaveBeenLastCalledWith({ dose: '500 mg (5 ml of 500 mg/5 ml)' });
});

it('“No” changes nothing, and removing the photo takes its reading away', async () => {
  sees('KEPPRA 500 MG TABLET');
  render(<PhotoHost />);
  await snap();
  fireEvent.click(screen.getByRole('button', { name: 'No' }));
  fireEvent.click(screen.getByRole('button', { name: 'None of these' }));
  expect(screen.getByText(/^Nothing was filled in/)).toBeTruthy();
  await snap();
  expect(screen.getByRole('button', { name: 'Yes, fill it in' })).toBeTruthy();
  fireEvent.click(screen.getByText('remove'));
  expect(screen.queryByRole('button', { name: 'Yes, fill it in' })).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

it('a photo removed while it is still being read brings nothing back', async () => {
  let finish;
  readText.mockReset().mockImplementation((canvas, found) => new Promise((r) => { finish = () => { found('LEVETIRACETAM 500 MG TABLET'); r(''); }; }));
  render(<PhotoHost />);
  await snap();
  expect(screen.getByText(/^Reading the label/)).toBeTruthy();
  fireEvent.click(screen.getByText('remove'));
  await act(async () => { finish(); });
  expect(screen.queryByRole('button', { name: 'Yes, fill it in' })).toBeNull();
  expect(screen.queryByText(/^Reading the label/)).toBeNull();
});

it('says so when it finds no medicine, or can’t read at all; the fields still work', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  sees('HAPPY BIRTHDAY');
  render(<PhotoHost />);
  await snap();
  expect(screen.getByText(/^Couldn’t find a medicine name/)).toBeTruthy();
  sharp = null; // the phone couldn't make the bigger picture
  await snap();
  sharp = {};
  expect(screen.getByText(/the photo is still added/)).toBeTruthy();
  await type('Keppra');
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Keppra' });
  quiet.mockRestore();
});

it('asks nothing when the label is what’s already filled in, so a photo never resets a saved dose', async () => {
  sees('LEVETIRACETAM 250 MG TABLET\nGENERIC FOR KEPPRA');
  load.mockResolvedValue(toEntries({ meds: [
    ['Keppra', 'Oral Pill', 1, ['levetiracetam'], ['250 mg Tab', '500 mg Tab']],
    ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['250 mg Tab', '500 mg Tab']],
  ] }));
  render(<PhotoHost start={{ name: 'Keppra', dose: '500 mg (2 × 250 mg tablets)' }} />);
  await snap();
  expect(screen.getByText('The label matches what’s filled in.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Yes, fill it in' })).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

it('says what a yes would replace', async () => {
  sees('LEVETIRACETAM 500 MG TABLET');
  render(<PhotoHost start={{ name: 'Diastat', dose: '10 mg' }} />);
  await snap();
  expect(screen.getByText('This replaces “Diastat, 10 mg”.')).toBeTruthy();
  yes();
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Levetiracetam (Keppra)', dose: '' });
});

it('offers the slider for a saved medicine, at its saved dose', async () => {
  render(<PhotoHost start={{ name: 'Keppra (Levetiracetam)', dose: '500 mg (2 × 250 mg tablets)' }} />);
  await act(async () => {});
  expect(screen.queryByRole('slider')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Use the slider for the dose' }));
  expect(screen.getByText('2 × 250 mg = 500 mg')).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled(); // opening it changes nothing
});

// ---- Log medication: last time's medicine is filled in

const LAST = { name: 'Keppra (Levetiracetam)', dose: '500 mg' };
const PLAN = [{ name: 'Keppra', dose: '1000 mg (2 × 500 mg tablets)', from: 'as in the care plan' }];

it('opens with the slider showing, at last time’s dose', async () => {
  render(<PhotoHost prefilled start={LAST} />);
  await act(async () => {});
  expect(screen.getByRole('slider', { name: 'Strength for Keppra' }).getAttribute('aria-valuetext')).toBe('500 mg Tab');
});

it('a photo clears last time’s medicine, so it can’t be saved with a picture of another', async () => {
  sees('HAPPY BIRTHDAY');
  render(<PhotoHost prefilled start={LAST} usual={PLAN} />);
  await snap();
  expect(onChange).toHaveBeenLastCalledWith({ name: '', dose: '' });
  expect(nameField().value).toBe('');
  expect(screen.queryByRole('slider')).toBeNull();
});

const scan = () => act(async () => { fireEvent.click(screen.getByText('scan')); await new Promise((r) => { setTimeout(r, 50); }); });
const scanned = (text) => { scanList = readLabel(FIXTURE, text); };

it('fills in from a scan, only after a yes, and saves no photo of it', async () => {
  scanned('LEVETIRACETAM 500 MG TABLET');
  render(<PhotoHost />);
  await scan();
  expect(onChange).not.toHaveBeenCalled();
  yes();
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Levetiracetam (Keppra)', dose: '' });
  expect(onPhoto).not.toHaveBeenCalled();
});

it('a scan clears last time’s medicine; a photo added after one is only a photo', async () => {
  scanned('LEVETIRACETAM 500 MG TABLET');
  render(<PhotoHost prefilled start={{ name: 'Diastat', dose: '10 mg' }} />);
  await scan();
  expect(onChange).toHaveBeenLastCalledWith({ name: '', dose: '' });
  yes();
  readText.mockClear();
  await snap();
  expect(onPhoto).toHaveBeenCalledWith({ photoId: 'p', photo: 'data:p' });
  expect(readText).not.toHaveBeenCalled();
  expect(nameField().value).toBe('Levetiracetam (Keppra)');
});

it('but leaves alone what someone has already changed', async () => {
  sees('HAPPY BIRTHDAY');
  render(<PhotoHost prefilled start={LAST} />);
  await type('Diastat');
  onChange.mockClear();
  await snap();
  expect(onChange).not.toHaveBeenCalled();
});

it('fills in the care plan’s own name and dose for its medicine, whatever the label calls it', async () => {
  sees('LEVETIRACETAM 500 MG TABLET');
  render(<PhotoHost prefilled start={LAST} usual={PLAN} />);
  await snap();
  expect(screen.getByText('Levetiracetam (Keppra)')).toBeTruthy();
  expect(screen.getByText('Fills in “Keppra, 1000 mg (2 × 500 mg tablets)”, as in the care plan.')).toBeTruthy();
  yes();
  expect(onChange).toHaveBeenLastCalledWith({ name: 'Keppra', dose: '1000 mg (2 × 500 mg tablets)' });
  expect(howMany().value).toBe('2');
});

it('asks about close spellings when nothing matches, and capitalizes a typed name', async () => {
  const onChange = vi.fn();
  render(<Host start={{ name: '', dose: '' }} />);
  await type('kepra');
  const list = screen.getByRole('listbox');
  expect(list.textContent).toContain('Did you mean');
  expect(within(list).getAllByRole('option')[0].textContent).toContain('Keppra');
  fireEvent.blur(nameField());
  expect(nameField().value).toBe('Kepra');
  expect(onChange).not.toHaveBeenCalled();
});

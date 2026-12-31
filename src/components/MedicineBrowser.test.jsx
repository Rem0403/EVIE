// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import MedicineBrowser from './MedicineBrowser.jsx';
import { loadMedicines } from '../lib/medicines.js';

vi.mock('../lib/medicines.js', async (orig) => {
  const real = await orig();
  const many = Array.from({ length: 200 }, (_, i) => [`zz${String(i).padStart(3, '0')}`, 'Topical', 0, [], []]);
  const list = real.toEntries({ version: 't', meds: [
    ...many,
    ['levetiracetam', 'Injectable', 0, ['Keppra'], ['500 mg/5ml Injection 5 ml']],
    ['levetiracetam', 'Oral Pill', 0, ['Keppra'], ['500 mg Tab']],
    ['Advil', 'Oral Pill', 1, ['ibuprofen'], ['200 mg Tab']],
  ] });
  return { ...real, loadMedicines: vi.fn(() => Promise.resolve(list)) };
});
afterEach(cleanup);

const names = (list) => within(screen.getByRole('list', { name: list })).getAllByRole('button').map((b) => b.textContent);
const search = (value) => fireEvent.change(screen.getByRole('searchbox', { name: 'Search medications' }), { target: { value } });

it('lists common ones, then everything from A to Z, drawing more as it’s scrolled', async () => {
  const onPick = vi.fn();
  render(<MedicineBrowser onPick={onPick} />);
  await screen.findByRole('list', { name: 'Common' });
  expect(names('Common')).toEqual(['LevetiracetamOral Pill · Keppra']); // the pill, not the injection
  expect(names('A–Z').slice(0, 3)).toEqual(['AdvilOral Pill · Ibuprofen', 'LevetiracetamOral Pill · Keppra', 'LevetiracetamInjectable · Keppra']);
  expect(names('A–Z')).toHaveLength(80);
  fireEvent.scroll(screen.getByRole('list', { name: 'Common' }).closest('.med-browse-list'));
  expect(names('A–Z')).toHaveLength(160);
  fireEvent.click(screen.getByText('Advil'));
  expect(onPick).toHaveBeenCalledWith({ entry: expect.objectContaining({ name: 'Advil' }) });
});

it('searches by either name, offers close spellings, and takes one that isn’t listed', async () => {
  const onPick = vi.fn();
  render(<MedicineBrowser onPick={onPick} />);
  await screen.findByRole('list', { name: 'Common' });
  search('a');
  expect(names('Matches')).toEqual(['AdvilOral Pill · Ibuprofen']);
  search('kepp');
  expect(names('Matches')).toHaveLength(2);
  search('ibuprofin');
  expect(names('Did you mean')).toEqual(['AdvilOral Pill · Ibuprofen']);
  search('fish oil');
  expect(screen.queryByRole('list')).toBeNull();
  fireEvent.click(screen.getByText('Use “fish oil” as typed'));
  expect(onPick).toHaveBeenCalledWith({ name: 'Fish oil' });
});

it('still takes a typed name when the list can’t load', async () => {
  loadMedicines.mockRejectedValueOnce(new Error('offline'));
  render(<MedicineBrowser onPick={vi.fn()} />);
  await screen.findByText('Couldn’t load the list.');
  search('Keppra');
  expect(screen.getByText('Use “Keppra” as typed')).toBeTruthy();
});

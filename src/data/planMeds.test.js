import { afterEach, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({ increment: (n) => ({ add: n }), deleteField: () => 'gone' }));
vi.mock('./circles.js', () => ({ updateCircle: vi.fn(() => Promise.resolve()) }));
vi.mock('./entries.js', () => ({ addEntry: vi.fn(() => 'e1'), deleteEntry: vi.fn(() => Promise.resolve()), saveCircleWithEntries: vi.fn(() => Promise.resolve()) }));
vi.mock('./medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));

import { updateCircle } from './circles.js';
import { addEntry, deleteEntry, saveCircleWithEntries } from './entries.js';
import { saveMedPhotos } from './medPhotos.js';
import { deleteLogged, droppedSupply, logDose, removeMedicine, saveSupply } from './planMeds.js';

const med = { name: 'Keppra', dose: '500 mg', times: ['08:00'], supplyId: 's1', photoId: 'p1' };
const other = { name: 'Zinc', dose: '', times: ['08:00'] };
const circle = { id: 'c1', meds: [med, other], supply: { s1: { left: 10, each: 1, at: 1 } } };
const dose = { type: 'med', status: 'given', medName: 'Keppra', dose: '500 mg', occurredAt: 5 };
afterEach(() => vi.clearAllMocks());

it('logs a dose, takes it off, and puts it back when that log is deleted', () => {
  const logged = logDose(circle, dose, med);
  expect(logged).toEqual({ ...dose, supplyId: 's1', used: 1, id: 'e1' });
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { 'supply.s1.left': { add: -1 } });
  deleteLogged(circle, logged);
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { 'supply.s1.left': { add: 1 } });
  expect(deleteEntry).toHaveBeenCalledWith('c1', 'e1');
});

it('still logs the dose when the count can’t be saved, or isn’t kept', async () => {
  updateCircle.mockRejectedValueOnce(new Error('refused'));
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(logDose(circle, dose, med).id).toBe('e1');
  await Promise.resolve();
  updateCircle.mockClear();
  logDose(circle, { ...dose, medName: 'Zinc' }, other);
  expect(addEntry).toHaveBeenCalledTimes(2);
  expect(updateCircle).not.toHaveBeenCalled();
  quiet.mockRestore();
});

it('keeps a count under the medicine’s own id, made the first time', () => {
  saveSupply(circle, med, { left: 3 });
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { 'supply.s1': { left: 3 } });
  saveSupply(circle, med, null);
  expect(updateCircle).toHaveBeenLastCalledWith('c1', { 'supply.s1': 'gone' });
  saveSupply(circle, other, { left: 3 });
  const patch = updateCircle.mock.lastCall[1];
  expect(patch.meds[0]).toEqual(med);
  expect(patch[`supply.${patch.meds[1].supplyId}`]).toEqual({ left: 3 });
});

it('removes a medicine with its photo and count', () => {
  removeMedicine(circle, { uid: 'u1', name: 'Remy' }, med, true);
  const [id, patch, entries] = saveCircleWithEntries.mock.calls[0];
  expect([id, patch]).toEqual(['c1', { meds: [other], 'supply.s1': 'gone' }]);
  expect(entries).toEqual([expect.objectContaining({ type: 'medchange', change: 'stopped', medName: 'Keppra', createdBy: 'u1' })]);
  expect(saveMedPhotos).toHaveBeenCalledWith('c1', 'u1', { add: [], remove: ['p1'] });
  expect(droppedSupply(undefined, [])).toEqual({});
});

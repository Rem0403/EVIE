import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../firebase.js', () => ({ db: {} }));
vi.mock('../lib/mediaStore.js', () => ({ deleteMedia: vi.fn(() => Promise.resolve()), getMedia: vi.fn(), putMedia: vi.fn() }));
vi.mock('firebase/firestore', () => {
  const batch = { set: vi.fn(), commit: vi.fn(() => Promise.resolve()) };
  return {
    arrayUnion: (x) => ({ union: x }),
    collection: vi.fn(() => 'entries'),
    doc: vi.fn(() => ({ id: 'new-id' })),
    setDoc: vi.fn(() => Promise.resolve()),
    writeBatch: vi.fn(() => batch),
    Timestamp: { fromMillis: (ms) => ({ ms }) },
    getDocFromServer: vi.fn(), deleteDoc: vi.fn(), onSnapshot: vi.fn(), orderBy: vi.fn(), query: vi.fn(), updateDoc: vi.fn(), where: vi.fn(),
  };
});

import { getDocFromServer, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { deleteMedia } from '../lib/mediaStore.js';
import { addEntriesBatch, addEntry, subscribeEntries } from './entries.js';

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

it('stamps when an entry was logged, apart from when it happened', () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 15, 12).getTime() });
  const at8 = new Date(2026, 11, 15, 8).getTime();
  expect(addEntry('c1', { type: 'med', status: 'missed', occurredAt: at8, createdBy: 'u1', createdByName: 'Sam' })).toBe('new-id');
  const [, data] = setDoc.mock.calls[0];
  expect(data.occurredAt).toEqual({ ms: at8 });
  expect(data.createdAt).toEqual({ ms: Date.now() });
});

it('stamps every entry in a batch too', async () => {
  await addEntriesBatch('c1', [{ type: 'note', occurredAt: 1, note: 'a' }, { type: 'note', occurredAt: 2, note: 'b' }]);
  const { set } = writeBatch.mock.results[0].value;
  expect(set.mock.calls.map(([, d]) => typeof d.createdAt?.ms)).toEqual(['number', 'number']);
});

// What the phone holding the video does when the entry disappears from its list.
describe('when an entry leaves the list', () => {
  const change = (type, data) => ({ type, doc: { id: 'e1', data: () => data } });
  const arrive = async (...changes) => {
    const onChange = vi.fn();
    subscribeEntries('c1', 30, onChange, vi.fn());
    onSnapshot.mock.calls[0][2]({ docs: [], metadata: { fromCache: false }, docChanges: () => changes });
    await new Promise((r) => setTimeout(r));
    expect(onChange).toHaveBeenCalledWith([], { fromCache: false });
  };
  const seizure = { type: 'seizure', clipStatus: 'done' };

  it('deletes its video once the server says it was deleted', async () => {
    getDocFromServer.mockResolvedValueOnce({ exists: () => false });
    await arrive(change('removed', seizure));
    expect(deleteMedia.mock.calls).toEqual([['clip:e1']]);
  });
  it('keeps the video if the entry still exists, or the server can’t say', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    getDocFromServer.mockResolvedValueOnce({ exists: () => true });
    await arrive(change('removed', seizure));
    onSnapshot.mockClear();
    getDocFromServer.mockRejectedValueOnce(new Error('permission-denied'));
    await arrive(change('removed', seizure));
    expect(deleteMedia).not.toHaveBeenCalled();
    warn.mockRestore();
  });
  it('asks nothing about entries that changed, or had no files', async () => {
    await arrive(change('added', seizure), change('modified', seizure), change('removed', { type: 'note', note: 'hi' }));
    expect(getDocFromServer).not.toHaveBeenCalled();
    expect(deleteMedia).not.toHaveBeenCalled();
  });
});

it('saves the circle and its entries as one write', async () => {
  const { saveCircleWithEntries } = await import('./entries.js');
  const batch = writeBatch();
  batch.update = vi.fn();
  await saveCircleWithEntries('c1', { meds: [] }, [{ type: 'medchange', occurredAt: 5, medName: 'Keppra', change: 'stopped' }]);
  expect(batch.update.mock.calls[0][1]).toEqual({ meds: [] });
  expect(batch.set.mock.calls[0][1]).toMatchObject({ type: 'medchange', occurredAt: { ms: 5 }, createdAt: { ms: expect.any(Number) } });
  expect(batch.commit).toHaveBeenCalledTimes(1);
});

it('adds a medicine to whatever list is saved, together with its entry', async () => {
  const batch = writeBatch();
  batch.update = vi.fn();
  batch.set.mockClear();
  const { addMedicine } = await import('./entries.js');
  await addMedicine('c1', { name: 'Lamictal' }, [{ type: 'medchange', occurredAt: 5, medName: 'Lamictal', change: 'started' }]);
  expect(batch.update.mock.calls[0][1]).toEqual({ meds: { union: { name: 'Lamictal' } } });
  expect(batch.set).toHaveBeenCalledTimes(1);
});

import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../firebase.js', () => ({ db: {} }));
vi.mock('firebase/firestore', () => {
  const batch = { set: vi.fn(), commit: vi.fn(() => Promise.resolve()) };
  return {
    collection: vi.fn(() => 'entries'),
    doc: vi.fn(() => ({ id: 'new-id' })),
    setDoc: vi.fn(() => Promise.resolve()),
    writeBatch: vi.fn(() => batch),
    Timestamp: { fromMillis: (ms) => ({ ms }) },
    deleteDoc: vi.fn(), onSnapshot: vi.fn(), orderBy: vi.fn(), query: vi.fn(), updateDoc: vi.fn(), where: vi.fn(),
  };
});

import { setDoc, writeBatch } from 'firebase/firestore';
import { addEntriesBatch, addEntry } from './entries.js';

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

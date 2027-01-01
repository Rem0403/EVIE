import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ docs: {}, batches: [] }));
vi.mock('firebase/app', () => ({ getApp: vi.fn(() => ({})) }));
vi.mock('firebase/firestore/lite', () => ({
  getFirestore: vi.fn(() => 'db'),
  doc: (_, ...path) => path.join('/'),
  collection: (ref, name) => `${ref}/${name}`,
  getDocs: vi.fn(async (path) => ({ docs: (m.docs[path] || []).map((id) => ({ ref: `${path}/${id}` })) })),
  writeBatch: () => {
    const paths = [];
    return { delete: (ref) => paths.push(ref), commit: async () => { m.batches.push(paths); } };
  },
}));

import { deleteCircle } from './deleteCircle.js';

beforeEach(() => {
  m.docs = {};
  m.batches = [];
});

it('deletes everything inside first, in batches Firestore allows, then the code and the circle', async () => {
  m.docs = { 'circles/c1/entries': Array.from({ length: 450 }, (_, i) => `e${i}`), 'circles/c1/goals': ['g'], 'circles/c1/members': ['u1'], 'circles/c1/medPhotos': ['p'], 'circles/c1/questions': ['q'], 'circles/c1/resources': ['r'] };
  await deleteCircle({ id: 'c1', joinCode: 'MAYA-7KQ4-M2XP' });
  expect(m.batches.map((b) => b.length)).toEqual([400, 55, 2]);
  expect(new Set(m.batches.slice(0, 2).flat()).size).toBe(455);
  expect(m.batches[2]).toEqual(['joinCodes/MAYA-7KQ4-M2XP', 'circles/c1']);
});

it('leaves the circle when what’s inside can’t be read or deleted', async () => {
  const { getDocs } = await import('firebase/firestore/lite');
  getDocs.mockRejectedValueOnce(new Error('offline'));
  await expect(deleteCircle({ id: 'c1', joinCode: '' })).rejects.toThrow('offline');
  expect(m.batches).toEqual([]);
});

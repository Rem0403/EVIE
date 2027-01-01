// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { addEndedDemo, deleteEndedDemos, ENDED_DEMOS_KEY } from './endedDemos.js';
import { clearEvieStorage } from './wipe.js';

const saved = () => JSON.parse(localStorage.getItem(ENDED_DEMOS_KEY));
beforeEach(() => localStorage.clear());

it('remembers an ended demo through clearing the phone, then deletes it once', async () => {
  addEndedDemo({ id: 'c1', joinCode: 'MAYA-7KQ4-M2XP', personName: 'Maya' });
  addEndedDemo({ id: 'c1', joinCode: 'MAYA-7KQ4-M2XP' });
  clearEvieStorage();
  expect(saved()).toEqual([{ id: 'c1', joinCode: 'MAYA-7KQ4-M2XP' }]);
  const remove = vi.fn(() => Promise.resolve());
  await deleteEndedDemos(remove);
  await deleteEndedDemos(remove);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(saved()).toBeNull();
});

it('tries again next time after losing signal, but not after a refusal', async () => {
  const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
  addEndedDemo({ id: 'offline', joinCode: 'A' });
  addEndedDemo({ id: 'gone', joinCode: 'B' });
  await deleteEndedDemos(({ id }) => Promise.reject(Object.assign(new Error(id), { code: id === 'gone' ? 'permission-denied' : 'unavailable' })));
  expect(saved()).toEqual([{ id: 'offline', joinCode: 'A' }]);
  quiet.mockRestore();
});

it('keeps a demo that ended while another was being deleted, and ignores junk', async () => {
  addEndedDemo({ id: 'c1', joinCode: 'A' });
  await deleteEndedDemos(async () => addEndedDemo({ id: 'c2', joinCode: 'B' }));
  expect(saved()).toEqual([{ id: 'c2', joinCode: 'B' }]);
  for (const junk of ['{', '{"id":"x"}', '[null,{"id":5}]']) {
    localStorage.setItem(ENDED_DEMOS_KEY, junk);
    const remove = vi.fn();
    await deleteEndedDemos(remove);
    expect(remove).not.toHaveBeenCalled();
  }
});

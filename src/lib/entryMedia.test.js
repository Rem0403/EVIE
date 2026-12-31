import { afterEach, expect, it, vi } from 'vitest';

vi.mock('./mediaStore.js', () => ({ putMedia: vi.fn(), getMedia: vi.fn(), deleteMedia: vi.fn(() => Promise.resolve()) }));

import { deleteQuestion, forgetMedia, hasPhoneMedia } from './entryMedia.js';
import { deleteMedia } from './mediaStore.js';

afterEach(() => vi.clearAllMocks());

const keys = () => deleteMedia.mock.calls.map(([k]) => k).sort();

it('deletes the video, an older photo and every attached file of that entry only', async () => {
  await forgetMedia({ id: 'e1', clipStatus: 'done', photoStatus: 'done', attachments: [{ id: 'a' }, { id: 'b' }] });
  expect(keys()).toEqual(['clip:e1', 'file:a', 'file:b', 'photo:e1']);
});

it('also clears a video whose saving was cut off', async () => {
  await forgetMedia({ id: 'e1', clipStatus: 'uploading' });
  expect(keys()).toEqual(['clip:e1']);
});

it('has nothing to do for an entry without any, or a dose photo the circle shares', async () => {
  for (const entry of [{ id: 'e1' }, { id: 'e1', clipStatus: 'none' }, { id: 'e1', photoStatus: 'shared' }, { id: 'e1', attachments: [] }]) {
    expect(hasPhoneMedia(entry)).toBe(false);
    await forgetMedia(entry);
  }
  expect(deleteMedia).not.toHaveBeenCalled();
});

it('goes on to the files when the video can’t be deleted', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  deleteMedia.mockRejectedValueOnce(new Error('blocked'));
  await forgetMedia({ id: 'e1', clipStatus: 'done', attachments: [{ id: 'a' }] });
  expect(keys()).toEqual(['clip:e1', 'file:a']);
  log.mockRestore();
});

it('says what goes with the entry, and whose it is', () => {
  expect(deleteQuestion({}, true)).toBe('Delete this entry for everyone?');
  expect(deleteQuestion({ clipStatus: 'done' }, true)).toBe('Delete this entry for everyone? Its video will be deleted too.');
  expect(deleteQuestion({ createdByName: 'Sam', clipStatus: 'done', attachments: [{ id: 'a' }] }, false))
    .toBe('Delete the entry Sam logged for everyone? Its video and files will be deleted too.');
});

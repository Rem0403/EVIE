import { removeAttachment } from './attachments.js';
import { SHARED_PHOTO } from './medPhotos.js';
import { deleteMedia } from './mediaStore.js';

// The video, photo and files kept only on a phone for one entry. A dose's photo isn't one of them:
// it's shared with the circle (see medPhotos.js).
const mayHave = (status) => !!status && status !== 'none' && status !== SHARED_PHOTO;
export const hasPhoneMedia = (entry) =>
  mayHave(entry.clipStatus) || mayHave(entry.photoStatus) || !!entry.attachments?.length;

// Deletes this phone's copies. A phone that never had them has nothing to delete.
export async function forgetMedia(entry) {
  const gone = (key) => deleteMedia(key).catch((err) => console.error('media not deleted', err));
  await Promise.all([
    mayHave(entry.clipStatus) && gone(`clip:${entry.id}`),
    mayHave(entry.photoStatus) && gone(`photo:${entry.id}`),
    ...(entry.attachments || []).map((a) => removeAttachment(a.id)),
  ]);
}

// What the person is asked before an entry goes.
export function deleteQuestion(entry, mine) {
  const video = entry.clipStatus === 'done';
  const files = !!entry.attachments?.length || entry.photoStatus === 'done';
  const what = [video && 'video', files && 'files'].filter(Boolean).join(' and ');
  const whose = mine ? 'this entry' : `the entry ${entry.createdByName || 'someone else'} logged`;
  return `Delete ${whose} for everyone?${what ? ` Its ${what} will be deleted too.` : ''}`;
}

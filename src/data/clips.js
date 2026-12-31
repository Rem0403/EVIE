import { putMedia } from '../lib/mediaStore.js';
import { loadSession } from '../lib/session.js';
import { updateEntry } from './entries.js';
import { videoTypeOf } from '../lib/validate.js';

// Saves a clip on this phone and records on the entry whose phone has it.
export async function attachClip(circleId, entryId, file, onProgress) {
  // Playback needs a type, so fill in the inferred one when the browser left it blank.
  const blob = new Blob([file], { type: videoTypeOf(file) });
  updateEntry(circleId, entryId, { clipStatus: 'uploading' }).catch(() => {});
  try {
    await putMedia(`clip:${entryId}`, blob);
  } catch (err) {
    updateEntry(circleId, entryId, { clipStatus: 'failed' }).catch(() => {});
    throw err;
  }
  onProgress?.(1);
  // Queued locally and synced later, so offline this must not wait for the server.
  updateEntry(circleId, entryId, { clipStatus: 'done', clipOn: loadSession()?.name || 'another' })
    .catch((err) => console.error('clip status update failed', err));
}

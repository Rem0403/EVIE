import {
  arrayUnion, collection, deleteDoc, doc, getDocFromServer, onSnapshot, orderBy, query, setDoc, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { forgetMedia, hasPhoneMedia } from '../lib/entryMedia.js';
import { capitalName } from '../lib/medicines.js';
import { safeEntry } from '../lib/safeData.js';

// createdAt: when it was logged (this phone's clock), apart from occurredAt, when it happened.
// A dose marked missed at noon happened at 8 AM; "Since you last looked" goes by createdAt.
const TIME_FIELDS = ['occurredAt', 'bedtime', 'wakeTime', 'createdAt'];
const stamped = (entry) => ({ ...entry, createdAt: Date.now() });

const entriesRef = (circleId) => collection(db, 'circles', circleId, 'entries');

// JS (ms numbers, maybe undefined fields) → Firestore (Timestamps, no undefined)
function toFirestore(entry) {
  const out = {};
  for (const [key, value] of Object.entries(entry)) {
    if (value === undefined || key === 'id') continue;
    out[key] = TIME_FIELDS.includes(key) && typeof value === 'number' ? Timestamp.fromMillis(value) : value;
  }
  return out;
}

function fromFirestore(snap) {
  const data = snap.data();
  const times = Object.fromEntries(TIME_FIELDS.filter((key) => data[key]?.toMillis).map((key) => [key, data[key].toMillis()]));
  const out = { ...safeEntry({ ...data, ...times }), id: snap.id };
  if (out.medName) out.medName = capitalName(out.medName); // as in circles.js
  return out;
}

// Returns the new id immediately. The write is queued locally (works offline) and syncs in the background.
export function addEntry(circleId, entry) {
  const ref = doc(entriesRef(circleId));
  setDoc(ref, toFirestore(stamped(entry))).catch((err) => console.error('addEntry failed', err));
  return ref.id;
}

export async function addEntriesBatch(circleId, entries) {
  const batch = writeBatch(db);
  for (const entry of entries) batch.set(doc(entriesRef(circleId)), toFirestore(stamped(entry)));
  await batch.commit();
}

// Saves the circle's record and the entries that go with it as one, so a changed dose is never saved without
// its place on the timeline, or the other way round. Queued like addEntry.
export function saveCircleWithEntries(circleId, patch, entries) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'circles', circleId), patch);
  for (const entry of entries) batch.set(doc(entriesRef(circleId)), toFirestore(stamped(entry)));
  return batch.commit();
}

// Adds one medicine to the care plan. Added to whatever list is saved by then, so two people adding at once keep both.
export const addMedicine = (circleId, med, entries) => saveCircleWithEntries(circleId, { meds: arrayUnion(med) }, entries);

export function updateEntry(circleId, id, patch) {
  return updateDoc(doc(db, 'circles', circleId, 'entries', id), toFirestore(patch));
}

export function deleteEntry(circleId, id) {
  return deleteDoc(doc(db, 'circles', circleId, 'entries', id));
}

// An entry someone deleted takes its video and files with it, on whichever phone has them. Firestore
// can also drop an entry from the list when this phone has lost access to it, so the server has to say
// it's really gone. Any doubt (offline, refused) keeps the files.
async function clearIfDeleted(circleId, entry) {
  if (!hasPhoneMedia(entry)) return;
  try {
    const snap = await getDocFromServer(doc(entriesRef(circleId), entry.id));
    if (!snap.exists()) await forgetMedia(entry);
  } catch (err) {
    console.warn('kept the files of an entry that may be deleted', err);
  }
}

// Entries from the last `days` days, live. The app opens with a short window (each entry read is
// billed, and the free plan allows 50,000 a day for everyone), and widens it for older entries
// or a longer care summary.
export function subscribeEntries(circleId, days, onChange, onError) {
  const since = Timestamp.fromMillis(Date.now() - days * 24 * 3600 * 1000);
  const q = query(entriesRef(circleId), where('occurredAt', '>=', since), orderBy('occurredAt', 'desc'));
  // fromCache: the first answer to a wider window comes from this phone's cache, which may only
  // hold the narrower one. Metadata changes are included so the server's answer always arrives,
  // even when it matches the cache.
  return onSnapshot(q, { includeMetadataChanges: true },
    (snap) => {
      for (const change of snap.docChanges()) if (change.type === 'removed') clearIfDeleted(circleId, fromFirestore(change.doc));
      onChange(snap.docs.map(fromFirestore), { fromCache: snap.metadata.fromCache });
    }, onError);
}

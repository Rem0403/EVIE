import { getApp } from 'firebase/app';
import { collection, doc, getDocs, getFirestore, writeBatch } from 'firebase/firestore/lite';

// Firestore Lite: plain requests, apart from the live connection the rest of the app uses. In Safari's engine each
// answer on that one can take seconds, and it would hold up whatever is saved next. Loaded only when it's needed.
const BATCH_LIMIT = 400; // Firestore allows 500 writes in one batch
const INSIDE = ['entries', 'goals', 'questions', 'resources', 'medPhotos', 'members'];

// Deletes the circle and everything in it, for everyone: entries (all of them, not just the ones
// loaded), goals, questions, resources, medicine photos, member records and its code, then the circle itself last, because
// the rules check membership against it. Only whoever started the circle may (firestore.rules).
export async function deleteCircle({ id, joinCode }) {
  const db = getFirestore(getApp());
  const ref = doc(db, 'circles', id);
  const lists = await Promise.all(INSIDE.map((name) => getDocs(collection(ref, name))));
  const refs = lists.flatMap((snap) => snap.docs.map((d) => d.ref));
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const r of refs.slice(i, i + BATCH_LIMIT)) batch.delete(r);
    await batch.commit();
  }
  const last = writeBatch(db);
  if (typeof joinCode === 'string' && joinCode && !joinCode.includes('/')) last.delete(doc(db, 'joinCodes', joinCode));
  last.delete(ref);
  await last.commit();
}

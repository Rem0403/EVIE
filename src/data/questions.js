import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase.js';

const questionsRef = (circleId) => collection(db, 'circles', circleId, 'questions');

// One doc per question, so two people adding or answering at once never overwrite each other.
// Writes are queued locally (work offline) and sync in the background, like goals.
// onChange also gets fromCache: false once the server has confirmed this is the whole list.
export function subscribeQuestions(circleId, onChange, onError) {
  return onSnapshot(
    questionsRef(circleId),
    { includeMetadataChanges: true },
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() })), { fromCache: snap.metadata.fromCache }),
    onError,
  );
}

export function addQuestion(circleId, question) {
  const ref = doc(questionsRef(circleId));
  setDoc(ref, question).catch((err) => console.error('addQuestion failed', err));
  return ref.id;
}

export function updateQuestion(circleId, id, patch) {
  return updateDoc(doc(questionsRef(circleId), id), patch).catch((err) => console.error('updateQuestion failed', err));
}

export function deleteQuestion(circleId, id) {
  return deleteDoc(doc(questionsRef(circleId), id)).catch((err) => console.error('deleteQuestion failed', err));
}

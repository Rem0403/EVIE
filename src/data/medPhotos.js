import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase.js';
import { isAllowedPhoto } from '../lib/avatar.js';
import { showToast } from '../lib/toast.js';

const photoRef = (circleId, id) => doc(db, 'circles', circleId, 'medPhotos', id);

// One photo, live: onChange(id, JPEG data URL, or '' when there's none). Kept in the offline copy like
// the rest. One at a time on purpose: photos of logged doses pile up, and only an opened one is needed.
export function subscribeMedPhoto(circleId, id, onChange, onError) {
  return onSnapshot(photoRef(circleId, id), (snap) => {
    const photo = snap.data()?.photo;
    onChange(id, photo && isAllowedPhoto(photo) ? photo : '');
  }, onError);
}

// Queued like entries, so it works offline. Separate from saving the schedule on purpose: if a photo
// is ever refused, the medicine and its times, or the logged dose, are still saved.
export function saveMedPhotos(circleId, uid, { add, remove }) {
  for (const { id, photo } of add) {
    setDoc(photoRef(circleId, id), { photo, createdBy: uid }).catch((err) => {
      console.error('medicine photo', err);
      showToast("Couldn't save the medicine's photo. Everything else was saved.");
    });
  }
  for (const id of remove) deleteDoc(photoRef(circleId, id)).catch((err) => console.error('remove medicine photo', err));
}

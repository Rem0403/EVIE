import { deleteField, increment } from 'firebase/firestore';
import { updateCircle } from './circles.js';
import { addEntry, deleteEntry, saveCircleWithEntries } from './entries.js';
import { saveMedPhotos } from './medPhotos.js';
import { medChanges } from '../lib/medChanges.js';
import { newPhotoId, photoChanges } from '../lib/medPhotos.js';
import { doseUse, givesBack, medKey } from '../lib/supply.js';

// The care plan's medicines: logging a dose and what that leaves, refills, and taking one off the list.

// Apart from the dose on purpose: if the count can't be saved, the dose still is. Added and subtracted by the
// server, so two phones logging at once both count.
const changeLeft = (circleId, supplyId, by) => updateCircle(circleId, { [`supply.${supplyId}.left`]: increment(by) })
  .catch((err) => console.error('medicine count', err));

// med: the care plan's medicine, when it was logged from there. Returns the entry with its id.
export function logDose(circle, entry, med) {
  const use = doseUse(circle, entry, med);
  const id = addEntry(circle.id, { ...entry, ...use });
  if (use.used) changeLeft(circle.id, use.supplyId, -use.used);
  return { ...entry, ...use, id };
}

// Deletes any entry; a dose goes back in the count.
export function deleteLogged(circle, entry) {
  if (givesBack(circle, entry)) changeLeft(circle.id, entry.supplyId, entry.used);
  return deleteEntry(circle.id, entry.id);
}

// supply: from cleanSupply(), or null to stop tracking.
export function saveSupply(circle, med, supply) {
  const id = med.supplyId || newPhotoId();
  return updateCircle(circle.id, {
    [`supply.${id}`]: supply || deleteField(),
    ...(med.supplyId ? {} : { meds: circle.meds.map((m) => (medKey(m) === medKey(med) ? { ...m, supplyId: id } : m)) }),
  });
}

// The counts of medicines that aren't in the list any more go with them.
export function droppedSupply(before = [], after = []) {
  const kept = new Set(after.map((m) => m.supplyId));
  return Object.fromEntries((before || []).filter((m) => m.supplyId && !kept.has(m.supplyId)).map((m) => [`supply.${m.supplyId}`, deleteField()]));
}

// stopped: they stopped taking it, so it goes on the timeline; otherwise it was listed by mistake.
export function removeMedicine(circle, me, med, stopped) {
  const meds = circle.meds.filter((m) => medKey(m) !== medKey(med));
  const entries = stopped
    ? medChanges(circle.meds, meds).map((c) => ({ type: 'medchange', occurredAt: Date.now(), createdBy: me.uid, createdByName: me.name, ...c }))
    : [];
  saveMedPhotos(circle.id, me.uid, photoChanges(circle.meds, meds));
  return saveCircleWithEntries(circle.id, { meds, ...droppedSupply(circle.meds, meds) }, entries);
}

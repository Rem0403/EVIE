// A photo of a medicine (the bottle, box or pill), so whoever gives a dose can check they have the
// right one. Shared with the circle: each is its own small JPEG record (data/medPhotos.js), and the
// medicine in the schedule holds only its id, so the circle's record stays small.
export const MED_PHOTO_PX = 480; // big enough to read a medicine's name when opened full size

export const MED_PHOTO_HINT = 'Fill the frame with the medicine’s name and strength. Everyone in the circle sees this photo, so leave out their full name, address and prescription number.';

// A logged dose with a photo: the photo's record has the entry's own id, and the entry says there is one.
export const SHARED_PHOTO = 'shared';

export const newPhotoId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

const idsOf = (meds) => (meds || []).map((m) => m.photoId).filter(Boolean);

// What saving the form means for the photo records: new ones to add, and ones no medicine uses now.
// savedMeds: the schedule before this save. rows: the form's rows, where a new photo sits in `photo`.
export function photoChanges(savedMeds, rows) {
  const kept = new Set(idsOf(rows));
  return {
    add: rows.filter((r) => r.photoId && r.photo).map((r) => ({ id: r.photoId, photo: r.photo })),
    remove: idsOf(savedMeds).filter((id) => !kept.has(id)),
  };
}

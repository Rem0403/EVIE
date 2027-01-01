// When the label scanner has seen enough. Each look at the camera's picture is one readLabel() list.
const TWICE = 2; // the same medicine and strength, in two separate looks: one alone can misread a digit
const NAME_ONLY = 3; // the name keeps coming back but, after a while, no strength does: the strength is asked for
export const PATIENCE_MS = 8000; // that while, from the first name read

const mostSeen = (looks, keyOf) => {
  const seen = new Map();
  for (const look of looks) {
    const key = keyOf(look[0]);
    seen.set(key, [...(seen.get(key) || []), look]);
  }
  const [first, second] = [...seen.values()].sort((a, b) => b.length - a.length);
  return first && first.length > (second?.length || 0) ? first : [];
};

// looks: the lists so far, oldest first, without the empty ones. sameDrug: from lib/labelReader.js.
// patient: whether PATIENCE_MS is up. Returns the list to confirm, or null to keep looking.
export function settled(looks, sameDrug, patient) {
  const clear = looks.filter((l) => (l[0].strength !== null || !l[0].entry.strengths.length) && l.every((f) => sameDrug(f.entry, l[0].entry)));
  const sure = mostSeen(clear, (f) => `${f.entry.name}|${f.entry.form}|${f.strength}`);
  if (sure.length >= TWICE) return sure.at(-1);
  const named = patient ? mostSeen(looks, (f) => `${f.entry.name}|${f.entry.form}`) : [];
  if (named.length < NAME_ONLY) return null;
  const [top, ...rest] = named.at(-1);
  return [{ ...top, strength: null }, ...rest];
}

// The square of the camera's picture to read, `frame` wide on the screen and `down` from the middle, for a picture
// that fills its box (object-fit: cover).
export function framedPart(video, stage, frame, down = 0) {
  const scale = Math.max(stage.width / video.width, stage.height / video.height);
  const size = Math.min(frame / scale, video.width, video.height);
  const room = Math.max(0, Math.min(stage.height / scale, video.height) - size) / 2; // no further than what's on the screen
  const moved = Math.max(-room, Math.min(room, down / scale));
  return { sx: (video.width - size) / 2, sy: (video.height - size) / 2 + moved, size };
}

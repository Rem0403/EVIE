// Profile pictures. A photo is shrunk to a small square JPEG and kept, as a data URL, on the
// member record, so everyone in the circle sees it (see firestore.rules for the same limits).

const PHOTO_PX = 240; // sharp at the biggest size shown (96px) on a 2.5x screen
export const MAX_PHOTO_CHARS = 60000; // ~44 KB of JPEG; a 240px photo is usually 10–30 KB
const MAX_FILE_BYTES = 50 * 1024 * 1024; // above a 200 MP phone photo; stops decoding something huge

const JPEG_DATA_URL = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
const GOOGLE_PHOTO_URL = /^https:\/\/lh[0-9]+\.googleusercontent\.com\/[^\s"<>]+$/;

// What a member record may hold as a photo: our own JPEG, or the Google account picture.
// '' means the person removed theirs (so the Google picture isn't put back automatically).
export function isAllowedPhoto(photo) {
  return photo === '' || (typeof photo === 'string' && photo.length <= MAX_PHOTO_CHARS
    && (JPEG_DATA_URL.test(photo) || GOOGLE_PHOTO_URL.test(photo)));
}

// Up to two letters for the circle shown when there's no photo, like Contacts: "Remy Jacob" -> "RJ".
export function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((w) => [...w][0]).join('').toUpperCase();
}

// Opens a chosen picture for the cropper. Rejects with a message that can be shown as is.
// The image element applies the photo's rotation (EXIF) when drawn, and on iPhone the photo
// picker already hands over HEIC photos as JPEG. Call close() when done with the image.
export async function openPhoto(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Choose a photo (an image file).');
  if (file.size > MAX_FILE_BYTES) throw new Error('That photo is too big. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Couldn't open that photo. Try a different one.");
  }
  return { img, close: () => URL.revokeObjectURL(url) };
}

// Draws the chosen square of the photo (see lib/crop.js) as a small JPEG data URL. Throws with
// a message that can be shown as is if it can't be made small enough.
export function squareToDataUrl(img, square, px = PHOTO_PX) {
  // A bigger photo with too much detail to fit is tried again smaller.
  for (const side of new Set([px, Math.min(px, 360), PHOTO_PX])) {
    const data = drawSquare(img, square, side);
    if (data) return data;
  }
  throw new Error("Couldn't use that photo. Try a different one.");
}

// Copies of a live picture's square, taken a moment apart; returns the sharpest, since a phone held by hand
// blurs some of them. { canvas, square } to hand to the functions below.
export async function sharpestLook(video, { sx, sy, size }, times = 3, gapMs = 70) {
  let best = null;
  const side = Math.round(size);
  const part = Math.min(480, side); // the middle is enough to judge by
  for (let i = 0; i < times; i += 1) {
    if (i) await new Promise((r) => { setTimeout(r, gapMs); });
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, sx, sy, size, size, 0, 0, side, side);
    const at = Math.floor((side - part) / 2);
    const sharp = sharpness(ctx.getImageData(at, at, part, part));
    if (!best || sharp > best.sharp) best = { canvas, sharp };
  }
  return { canvas: best.canvas, square: { sx: 0, sy: 0, size: side } };
}

// How abruptly neighboring pixels change: more in a sharp picture than in a blurred one of the same thing.
export function sharpness({ data, width, height }) {
  let sum = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 1; x < width; x += 1) {
      const i = (y * width + x) * 4 + 1; // green carries most of the detail
      sum += (data[i] - data[i - 4]) ** 2;
    }
  }
  return sum;
}

// The same square, bigger and in high-contrast gray, for the label reader. Never saved or sent.
export function squareForReading(img, { sx, sy, size }) {
  const side = Math.round(Math.min(1800, Math.max(1200, size)));
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, size, size, 0, 0, side, side);
  const pixels = ctx.getImageData(0, 0, side, side);
  const d = pixels.data;
  const counts = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
    counts[d[i]] += 1;
  }
  // Stretches the grays between the darkest and lightest 2%, so a dim photo reads like a bright one.
  const edge = (side * side) * 0.02;
  let lo = 0;
  let hi = 255;
  for (let n = counts[0]; n < edge; n += counts[lo]) lo += 1;
  for (let n = counts[255]; n < edge; n += counts[hi]) hi -= 1;
  for (let i = 0; i < d.length; i += 4) {
    const v = ((d[i] - lo) * 255) / Math.max(1, hi - lo);
    d[i] = v; d[i + 1] = v; d[i + 2] = v;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function drawSquare(img, { sx, sy, size }, px) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // a transparent PNG gets a white background, not black
  ctx.fillRect(0, 0, px, px);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, size, size, 0, 0, px, px);
  for (const quality of [0.85, 0.7, 0.5]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (isAllowedPhoto(data)) return data;
  }
  return null;
}

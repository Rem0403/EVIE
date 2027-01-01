import { withTimeout } from './timeout.js';

// Reads the text in a picture, on this phone. Nothing is sent anywhere: the reader's files come from
// EVIE's own site (scripts/ocr-assets.mjs) and the service worker keeps them for offline use.
const START_MS = 90000; // the first time includes the download (about 9.5 MB)
const READ_MS = 25000; // a label takes a few seconds; an old phone and a busy background can take far longer
export const QUICK = 640; // how big the picture is when it looks for lines of text,
export const CLOSER = 960; // or bigger: twice as slow, for smaller print

// A reader that stays open, for one look after another from the camera (components/LabelScanner.jsx).
// Rejects if it can't start. Close it when done: it holds a lot of memory.
export async function openReader() {
  const worker = new Worker(new URL('./ocrWorker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let fail;
  const ready = new Promise((resolve, reject) => {
    fail = (err) => {
      reject(err);
      for (const w of waiting.values()) w.reject(err);
      waiting.clear();
    };
    worker.onmessage = ({ data }) => {
      if (data.ready) { resolve(); return; }
      if (data.id === undefined) { fail(new Error(data.failed)); return; }
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.failed) w?.reject(new Error(data.failed));
      else w?.resolve(data.text);
    };
    worker.onerror = (e) => fail(new Error(e.message || 'The label reader couldn’t start'));
  });
  let looks = 0;
  const look = (canvas, size = QUICK) => new Promise((resolve, reject) => {
    const { width: side } = canvas; // always a square
    const pixels = canvas.getContext('2d').getImageData(0, 0, side, side).data.buffer;
    looks += 1;
    waiting.set(looks, { resolve, reject });
    worker.postMessage({ id: looks, pixels, side, size }, [pixels]);
  });
  const close = () => worker.terminate(); // frees its memory, which matters on a phone
  try {
    await withTimeout(ready, START_MS);
    return { look, close };
  } catch (err) {
    close();
    throw err;
  }
}

// found(text) says whether the text so far is enough. A photo is looked at once, then again closer up if that wasn't.
// Resolves when it's enough or time is up; rejects if the reader can't start, or breaks.
export async function readText(canvas, found) {
  const reader = await openReader();
  let over = false;
  let timer;
  const look = async () => {
    let text = '';
    for (const size of [QUICK, CLOSER]) {
      const seen = await reader.look(canvas, size);
      if (over) return;
      text += seen;
      if (found(text)) return;
    }
  };
  try {
    await Promise.race([look(), new Promise((r) => { timer = setTimeout(r, READ_MS); })]);
  } finally {
    over = true;
    clearTimeout(timer);
    reader.close();
  }
}

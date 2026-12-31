import { OCR_PATH } from './ocrPath.js';
import { withTimeout } from './timeout.js';

// Reads the text in a picture, on this phone. Nothing is sent anywhere: the engine's files come from
// EVIE's own site (scripts/ocr-assets.mjs) and the service worker keeps them for offline use.
const START_MS = 60000; // the first time includes the download (7 MB, about 4.4 compressed)
const READ_MS = 25000; // a label takes a few seconds; foil or wood grain filling the frame can take minutes
const SURE = 60; // out of 100; a number read with less confidence is left out, so it's asked for instead

const onceLine = (line) => line.words
  .map((w) => (/\d/.test(w.text) && w.confidence < SURE ? '?' : w.text)).join(' ');
const linesOf = (data) => (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));

async function startWorker() {
  const { createWorker } = await import('tesseract.js');
  const base = new URL(OCR_PATH, window.location.origin).href;
  return createWorker('eng', 1, {
    workerPath: `${base}worker.min.js`, corePath: base, langPath: base,
    workerBlobURL: false, cacheMethod: 'none', errorHandler: (err) => console.error('label reader', err),
  });
}

// One look at a picture, as scattered words. lightAndDark: '0' judges the whole picture at once, '2' place by place.
async function lookOnce(worker, canvas, lightAndDark) {
  await worker.setParameters({ tessedit_pageseg_mode: '11', thresholding_method: lightAndDark, debug_file: '/dev/null' });
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  return `${linesOf(data).map(onceLine).join('\n')}\n`;
}

// A reader that stays open, for one look after another from the camera (components/LabelScanner.jsx).
// Rejects if it can't start. Close it when done: it holds a lot of memory.
export async function openReader() {
  const start = startWorker();
  const free = () => start.then((w) => w.terminate()).catch(() => {});
  try {
    const worker = await withTimeout(start, START_MS);
    return { look: (canvas, lightAndDark) => lookOnce(worker, canvas, lightAndDark), close: free };
  } catch (err) {
    free();
    throw err;
  }
}

// found(text) says whether the text so far is enough. A label is looked at once as scattered words, which
// suits a curved bottle, then again judging light and dark place by place, which suits glare and shadow.
// Resolves when it's enough or time is up; rejects if the reader can't start, or breaks.
export async function readText(canvas, found) {
  let worker = null;
  const start = startWorker();
  const done = async () => { (worker || await start).terminate(); };
  let over = false;
  let timer;
  const look = async () => {
    let text = '';
    for (const lightAndDark of ['0', '2']) { // over the whole picture, then place by place
      const seen = await lookOnce(worker, canvas, lightAndDark);
      if (over) return;
      text += seen;
      if (found(text)) return;
    }
  };
  try {
    worker = await withTimeout(start, START_MS);
    await Promise.race([look(), new Promise((r) => { timer = setTimeout(r, READ_MS); })]);
  } finally {
    over = true;
    clearTimeout(timer);
    done().catch(() => {}); // frees its memory, which matters on a phone
  }
}

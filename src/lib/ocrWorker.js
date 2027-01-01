import * as ort from 'onnxruntime-web/wasm';
import { cutLine, findLines, isUpright, lineText, turned, wholePicture } from './ocrText.js';
import { OCR_PATH } from './ocrPath.js';

// Runs the label reader away from the screen, so the camera stays smooth: PP-OCRv6 tiny (models/), one model that
// finds the lines of text and one that reads them. lib/ocr.js starts and stops it.

// The engine asks for room to grow to 4 GB, which iPhones refuse. Reading a label took 110 MB, so it gets 256.
const MAX_PAGES = (256 * 1024 * 1024) / (64 * 1024);
WebAssembly.Memory = new Proxy(WebAssembly.Memory, {
  construct: (Memory, [wants]) => new Memory({ ...wants, maximum: Math.min(wants.maximum ?? MAX_PAGES, MAX_PAGES) }),
});

async function file(name) {
  const res = await fetch(OCR_PATH + name);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) throw new Error(`No ${name}`);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes; // a server that says it's zipped has it unzipped already
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

async function start() {
  const [engine, find, read, characters] = await Promise.all(['engine.wasm.gz', 'find.onnx.gz', 'read.onnx.gz', 'characters.txt'].map(file));
  ort.env.wasm.numThreads = 1; // more needs headers that would break Google sign-in
  ort.env.wasm.wasmBinary = engine;
  return {
    find: await ort.InferenceSession.create(find),
    read: await ort.InferenceSession.create(read),
    characters: new TextDecoder().decode(characters).split(/\r?\n/),
  };
}

const run = async (model, data, dims) => {
  const answer = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', data, dims) }))[model.outputNames[0]];
  return { data: answer.data, dims: answer.dims };
};

async function look({ find, read, characters }, gray, side, size) {
  const map = await run(find, wholePicture(gray, side, size), [1, 3, size, size]);
  const scale = side / size;
  const readOne = async (line) => {
    const { data, width } = cutLine(gray, side, line);
    const answer = await run(read, data, [1, 3, 48, width]);
    return lineText(answer.data, answer.dims[1], characters);
  };
  const text = [];
  for (const small of findLines(map.data, size)) {
    const line = { ...small, x: (small.x + 0.5) * scale, y: (small.y + 0.5) * scale, w: small.w * scale, h: small.h * scale };
    if (isUpright(line)) { text.push((await readOne(line)).text); continue; }
    const [down, up] = [await readOne(turned(line, 1)), await readOne(turned(line, -1))]; // it runs along the bottle
    text.push((down.sure > up.sure ? down : up).text);
  }
  return `${text.filter(Boolean).join('\n')}\n`;
}

const started = start();
started.then(() => postMessage({ ready: true }), (err) => postMessage({ failed: String(err?.message || err) }));

addEventListener('message', async ({ data: { id, pixels, side, size } }) => {
  try {
    const rgba = new Uint8Array(pixels);
    const gray = new Uint8Array(side * side);
    for (let i = 0; i < gray.length; i += 1) gray[i] = rgba[i * 4]; // it's already gray (squareForReading)
    postMessage({ id, text: await look(await started, gray, side, size) });
  } catch (err) {
    postMessage({ id, failed: String(err?.message || err) });
  }
});

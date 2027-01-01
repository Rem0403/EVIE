import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { OCR_PATH } from '../src/lib/ocrPath.js';

// Serves the label reader (ONNX Runtime Web, and the PP-OCRv6 tiny models in models/) from EVIE's own site, so no
// label ever depends on, or is seen by, anyone else's. A phone downloads it, about 9.5 MB zipped, the first time
// someone scans a label. The files are zipped here because hosting doesn't zip these kinds itself.
const engine = path.dirname(createRequire(import.meta.url).resolve('onnxruntime-web/ort-wasm-simd-threaded.wasm'));
const model = (name) => fileURLToPath(new URL(`../models/pp-ocrv6-tiny/${name}`, import.meta.url));
export const OCR_FILES = {
  'engine.wasm.gz': path.join(engine, 'ort-wasm-simd-threaded.wasm'),
  'find.onnx.gz': model('find.onnx'),
  'read.onnx.gz': model('read.onnx'),
  'characters.txt': model('characters.txt'),
  'LICENSE.txt': model('LICENSE'), // Apache 2.0 and MIT ask for a copy wherever they're served
  'LICENSE-onnxruntime.txt': model('LICENSE-onnxruntime'),
};
const made = new Map();
function contents(name) {
  if (!made.has(name)) {
    const file = readFileSync(OCR_FILES[name]);
    made.set(name, name.endsWith('.gz') ? gzipSync(file, { level: 9 }) : file);
  }
  return made.get(name);
}

// The engine's code names its own copy of the .wasm file, so the build would add a second one, 15 MB, that nobody
// downloads: the reader hands it the zipped one instead (lib/ocrWorker.js). For the worker's part of the build.
const ITS_OWN = 'new URL("ort-wasm-simd-threaded.wasm",import.meta.url)';
export function oneEngine() {
  return {
    name: 'evie-one-engine',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('ort.wasm.bundle')) return null;
      if (!code.includes(ITS_OWN)) throw new Error('onnxruntime-web changed: check oneEngine in scripts/ocr-assets.mjs');
      return { code: code.replaceAll(ITS_OWN, 'new URL(self.location.href)'), map: null };
    },
  };
}

export default function ocrAssets() {
  return {
    name: 'evie-ocr-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.startsWith(OCR_PATH) && req.url.slice(OCR_PATH.length).split('?')[0];
        if (!name || !Object.hasOwn(OCR_FILES, name)) return next();
        res.setHeader('Content-Type', name.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'application/octet-stream');
        return res.end(contents(name));
      });
    },
    generateBundle() {
      for (const name of Object.keys(OCR_FILES)) {
        this.emitFile({ type: 'asset', fileName: OCR_PATH.slice(1) + name, source: contents(name) });
      }
    },
  };
}

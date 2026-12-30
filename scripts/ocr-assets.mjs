import { createReadStream, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { OCR_PATH } from '../src/lib/ocrPath.js';

// Serves the label reader's engine (tesseract.js, its core and its English data) from EVIE's own site,
// so no label ever depends on, or is seen by, anyone else's. A phone downloads one core (whichever it
// supports) and the data, 7 MB (about 4.4 compressed), the first time someone photographs a label.
const require = createRequire(import.meta.url);
const dir = (pkg) => path.dirname(require.resolve(`${pkg}/package.json`));
export const OCR_FILES = {
  'worker.min.js': path.join(dir('tesseract.js'), 'dist/worker.min.js'),
  ...Object.fromEntries(['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map((kind) => [
    `tesseract-core-${kind}.wasm.js`, path.join(dir('tesseract.js-core'), `tesseract-core-${kind}.wasm.js`)])),
  'LICENSE.txt': path.join(dir('tesseract.js'), 'LICENSE.md'), // Apache 2.0 asks for a copy wherever it's served
  'eng.traineddata.gz': path.join(dir('@tesseract.js-data/eng'), '4.0.0_best_int/eng.traineddata.gz'),
};

export default function ocrAssets() {
  return {
    name: 'evie-ocr-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url?.startsWith(OCR_PATH) && OCR_FILES[req.url.slice(OCR_PATH.length).split('?')[0]];
        if (!file) return next();
        res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        return createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const [name, file] of Object.entries(OCR_FILES)) {
        this.emitFile({ type: 'asset', fileName: OCR_PATH.slice(1) + name, source: readFileSync(file) });
      }
    },
  };
}

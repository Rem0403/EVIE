import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { OCR_FILES } from '../../scripts/ocr-assets.mjs';
import { OCR_VERSION } from './ocrPath.js';

it('serves the installed label reader, under its own version (the files are cached for good)', () => {
  expect(JSON.parse(readFileSync('node_modules/onnxruntime-web/package.json', 'utf8')).version).toBe(OCR_VERSION);
  for (const file of Object.values(OCR_FILES)) expect(existsSync(file)).toBe(true);
});

it('uses the models as they were published (new ones need a new folder name in OCR_PATH)', () => {
  const credits = readFileSync('models/pp-ocrv6-tiny/README.md', 'utf8');
  for (const name of ['find.onnx', 'read.onnx']) {
    expect(credits).toContain(createHash('sha256').update(readFileSync(`models/pp-ocrv6-tiny/${name}`)).digest('hex'));
  }
  expect(readFileSync(OCR_FILES['characters.txt'], 'utf8').split(/\r?\n/)).toHaveLength(6904);
});

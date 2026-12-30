import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { OCR_FILES } from '../../scripts/ocr-assets.mjs';
import { OCR_VERSION } from './ocrPath.js';

it('serves the installed label reader, under its own version (the files are cached for good)', () => {
  for (const pkg of ['tesseract.js', 'tesseract.js-core']) {
    expect(JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')).version).toBe(OCR_VERSION);
  }
  for (const file of Object.values(OCR_FILES)) expect(existsSync(file)).toBe(true);
});

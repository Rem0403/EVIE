// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openReader, readText } from './ocr.js';

// The engine itself is the real tesseract.js in the app; here it "sees" whatever `looks` says.
const worker = { setParameters: vi.fn(async () => {}), recognize: vi.fn(), terminate: vi.fn() };
const createWorker = vi.fn(async () => worker);
vi.mock('tesseract.js', () => ({ createWorker: (...args) => createWorker(...args) }));

const page = (...lines) => ({ data: { blocks: [{ paragraphs: [{ lines: lines.map((line) => ({
  words: line.split(' ').map((w) => (w.endsWith('~') ? { text: w.slice(0, -1), confidence: 40 } : { text: w, confidence: 90 })),
})) }] }] } });

beforeEach(() => {
  vi.clearAllMocks();
  worker.recognize.mockReset();
  createWorker.mockImplementation(async () => worker);
});
afterEach(() => { vi.useRealTimers(); });

it('stops at the first look when that’s enough', async () => {
  worker.recognize.mockResolvedValueOnce(page('LEVETIRACETAM 500 MG', 'TABLET'));
  const found = vi.fn(() => true);
  await readText('canvas', found);
  expect(found.mock.calls).toEqual([['LEVETIRACETAM 500 MG\nTABLET\n']]);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

it('looks again if not, and judges both looks together', async () => {
  worker.recognize.mockResolvedValueOnce(page('LEVETIRACETAM')).mockResolvedValueOnce(page('500 MG'));
  const found = vi.fn(() => false);
  await readText('canvas', found);
  expect(found).toHaveBeenCalledTimes(2);
  expect(found).toHaveBeenLastCalledWith('LEVETIRACETAM\n500 MG\n');
  expect(worker.setParameters.mock.calls.map(([p]) => p.thresholding_method)).toEqual(['0', '2']);
});

it('leaves out numbers it isn’t sure of, but keeps unsure words', async () => {
  worker.recognize.mockResolvedValue(page('KEPPRA~ 750~ MG'));
  const found = vi.fn(() => true);
  await readText('canvas', found);
  expect(found).toHaveBeenCalledWith('KEPPRA ? MG\n');
});

it('gives up on a photo that takes too long, keeping what it already read', async () => {
  vi.useFakeTimers();
  worker.recognize.mockResolvedValueOnce(page('KEPPRA')).mockReturnValueOnce(new Promise(() => {}));
  const found = vi.fn(() => false);
  const reading = readText('canvas', found);
  await vi.advanceTimersByTimeAsync(25000);
  await reading;
  expect(found.mock.calls).toEqual([['KEPPRA\n']]);
  expect(worker.terminate).toHaveBeenCalledTimes(1); // or it would go on using the phone's battery
});

it('stays open for one look after another, until it’s closed', async () => {
  worker.recognize.mockResolvedValueOnce(page('KEPPRA')).mockResolvedValueOnce(page('500 MG'));
  const reader = await openReader();
  expect(await reader.look('one', '0')).toBe('KEPPRA\n');
  expect(await reader.look('two', '2')).toBe('500 MG\n');
  expect(createWorker).toHaveBeenCalledTimes(1);
  expect(worker.terminate).not.toHaveBeenCalled();
  await reader.close();
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

it('says so when the reader can’t be downloaded', async () => {
  createWorker.mockRejectedValue(new Error('offline'));
  await expect(readText('canvas', vi.fn())).rejects.toThrow('offline');
});

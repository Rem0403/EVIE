// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CLOSER, openReader, QUICK, readText } from './ocr.js';

// The worker runs the real models in the app; here it "sees" whatever `looks` says. null: it never answers.
let workers;
let looks;
let opening;
class FakeWorker {
  constructor() {
    workers.push(this);
    this.asked = [];
    this.terminate = vi.fn();
    queueMicrotask(() => opening(this));
  }

  postMessage({ id, side, size }) {
    this.asked.push([side, size]);
    const seen = looks.shift();
    if (seen !== null) queueMicrotask(() => this.onmessage({ data: { id, ...(seen instanceof Error ? { failed: seen.message } : { text: seen }) } }));
  }
}
const picture = { width: 2, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(16) }) }) };

beforeEach(() => {
  workers = [];
  looks = [];
  opening = (w) => w.onmessage({ data: { ready: true } });
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('stops at the first look when that’s enough', async () => {
  looks = ['LEVETIRACETAM 500 MG\nTABLET\n'];
  const found = vi.fn(() => true);
  await readText(picture, found);
  expect(found.mock.calls).toEqual([['LEVETIRACETAM 500 MG\nTABLET\n']]);
  expect(workers[0].terminate).toHaveBeenCalledTimes(1);
});

it('looks again, closer, if not, and judges both looks together', async () => {
  looks = ['LEVETIRACETAM\n', '500 MG\n'];
  const found = vi.fn(() => false);
  await readText(picture, found);
  expect(found).toHaveBeenLastCalledWith('LEVETIRACETAM\n500 MG\n');
  expect(workers[0].asked).toEqual([[2, QUICK], [2, CLOSER]]);
});

it('gives up on a photo that takes too long, keeping what it already read', async () => {
  vi.useFakeTimers();
  looks = ['KEPPRA\n', null];
  const found = vi.fn(() => false);
  const reading = readText(picture, found);
  await vi.advanceTimersByTimeAsync(25000);
  await reading;
  expect(found.mock.calls).toEqual([['KEPPRA\n']]);
  expect(workers[0].terminate).toHaveBeenCalledTimes(1); // or it would go on using the phone's battery
});

it('stays open for one look after another, until it’s closed', async () => {
  looks = ['KEPPRA\n', '500 MG\n'];
  const reader = await openReader();
  expect(await reader.look(picture)).toBe('KEPPRA\n');
  expect(await reader.look(picture, CLOSER)).toBe('500 MG\n');
  expect(workers).toHaveLength(1);
  expect(workers[0].terminate).not.toHaveBeenCalled();
  reader.close();
  expect(workers[0].terminate).toHaveBeenCalledTimes(1);
});

it('says so when the reader can’t be downloaded, or can’t run on this phone', async () => {
  opening = (w) => w.onmessage({ data: { failed: 'No engine.wasm.gz' } });
  await expect(readText(picture, vi.fn())).rejects.toThrow('No engine.wasm.gz');
  opening = (w) => w.onerror({ message: 'no workers here' });
  await expect(openReader()).rejects.toThrow('no workers here');
  expect(workers.map((w) => w.terminate.mock.calls.length)).toEqual([1, 1]);
});

it('says so when it breaks partway', async () => {
  looks = [new Error('out of memory'), null];
  await expect(readText(picture, vi.fn())).rejects.toThrow('out of memory');
  const reader = await openReader();
  const look = reader.look(picture);
  workers[1].onerror({ message: 'crashed' });
  await expect(look).rejects.toThrow('crashed');
});

import { expect, it } from 'vitest';
import { cutLine, findLines, isUpright, lineText, turned, wholePicture } from './ocrText.js';

// A map with lines of text on it: each [center x, center y, length, height, tilt in degrees, how sure].
function mapOf(side, ...lines) {
  const map = new Float32Array(side * side);
  for (const [cx, cy, w, h, tilt = 0, sure = 0.9] of lines) {
    const [ux, uy] = [Math.cos((tilt * Math.PI) / 180), Math.sin((tilt * Math.PI) / 180)];
    for (let y = 0; y < side; y += 1) {
      for (let x = 0; x < side; x += 1) {
        const [dx, dy] = [x - cx, y - cy];
        if (Math.abs(dx * ux + dy * uy) <= w / 2 && Math.abs(dy * ux - dx * uy) <= h / 2) map[y * side + x] = sure;
      }
    }
  }
  return map;
}

it('finds lines of text, top to bottom, reaching past the letters’ middles', () => {
  const [top, left, right] = findLines(mapOf(200, [150, 120, 60, 10], [50, 120, 60, 10], [100, 40, 120, 20]), 200);
  expect([top.x, top.y, top.ux]).toEqual([100, 40, 1]);
  expect(top.w - 120).toBeCloseTo((120 * 20 * 1.4) / 140, 5);
  expect(top.h - 20).toBeCloseTo((120 * 20 * 1.4) / 140, 5);
  expect([left.x, right.x]).toEqual([50, 150]);
});

it('follows a tilted line', () => {
  for (const tilt of [-30, 12, 40]) {
    const [line] = findLines(mapOf(200, [100, 100, 120, 14, tilt]), 200);
    expect((Math.atan2(line.uy, line.ux) * 180) / Math.PI).toBeCloseTo(tilt, -0.5);
    expect(line.x).toBeCloseTo(100, 0);
    expect(line.y).toBeCloseTo(100, 0);
  }
});

it('leaves out specks and what it isn’t sure is text, and keeps the biggest of very many', () => {
  expect(findLines(mapOf(200, [20, 20, 2, 2], [100, 100, 80, 10, 0, 0.3]), 200)).toEqual([]);
  expect(findLines(new Float32Array(100 * 100), 100)).toEqual([]);
  const many = Array.from({ length: 60 }, (_, i) => [30 + (i % 6) * 60, 20 + Math.floor(i / 6) * 30, i < 10 ? 40 : 20, 8]);
  const kept = findLines(mapOf(400, ...many), 400);
  expect(kept).toHaveLength(40);
  expect(kept.filter((l) => l.w > 40)).toHaveLength(10);
});

it('cuts a line out straight, whichever way it runs', () => {
  const side = 200;
  // Dark to light along a line running right, and along one running down.
  const across = new Uint8Array(side * side).map((_, i) => (i % side));
  const downward = new Uint8Array(side * side).map((_, i) => Math.floor(i / side));
  const box = { x: 100, y: 100, ux: 1, uy: 0, w: 96, h: 24 };
  const level = cutLine(across, side, box);
  expect(level.width).toBe(192);
  expect(level.data).toHaveLength(3 * 48 * 192);
  const rising = ({ data, width }) => data[24 * width + width - 5] - data[24 * width + 5];
  expect(rising(level)).toBeGreaterThan(0.6);
  expect(level.data[5]).toBe(level.data[2 * 48 * 192 + 5]); // the same in all three colors

  const tall = { ...box, w: 24, h: 96 };
  expect([isUpright(box), isUpright(tall)]).toEqual([true, false]);
  expect(rising(cutLine(downward, side, turned(tall, 1)))).toBeGreaterThan(0.6);
  expect(rising(cutLine(downward, side, turned(tall, -1)))).toBeLessThan(-0.6);
});

it('shrinks the picture for the finding model, in its own scale', () => {
  const data = wholePicture(new Uint8Array(80 * 80).fill(255), 80, 32);
  expect(data).toHaveLength(3 * 32 * 32);
  expect(data[0]).toBeCloseTo((1 - 0.485) / 0.229, 4);
  expect(data[2 * 32 * 32]).toBeCloseTo((1 - 0.406) / 0.225, 4);
});

// What the reading model answers for a line, one [character, how sure] per step; '' is "none".
const CHARACTERS = [...'0125KMG'];
function answer(...steps) {
  const kinds = CHARACTERS.length + 2;
  const scores = new Float32Array(steps.length * kinds);
  steps.forEach(([c, sure = 0.99], i) => { scores[i * kinds + (c === '' ? 0 : c === ' ' ? kinds - 1 : CHARACTERS.indexOf(c) + 1)] = sure; });
  return lineText(scores, steps.length, CHARACTERS);
}

it('reads a character lasting several steps once, and a real double twice', () => {
  expect(answer(['5'], ['5'], ['0'], ['0'], [''], ['0'], [' '], ['M'], ['M'], ['G']).text).toBe('500 MG');
});

it('leaves out a number with any digit it isn’t sure of, but keeps unsure words', () => {
  expect(answer(['K', 0.3], ['G'], [' '], ['5'], ['0', 0.5], [' '], ['M'], ['G']).text).toBe('KG ? MG');
  expect(answer([''], ['']).text).toBe('');
  expect(answer(['K', 0.5], ['G', 0.7]).sure).toBeCloseTo(0.6, 5);
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { framedPart, settled } from './labelScan.js';
import { readLabel, sameDrug } from './labelReader.js';
import { toEntries } from './medicines.js';

const LIST = toEntries(JSON.parse(readFileSync('src/data/medicines.json', 'utf8')));
const look = (text) => readLabel(LIST, text);
const strengthOf = ([f]) => f.strength !== null && f.entry.strengths[f.strength];

describe('settled', () => {
  const lev500 = look('LEVETIRACETAM 500 MG TABLET');
  const lev750 = look('LEVETIRACETAM 750 MG TABLET');
  const nameOnly = look('LEVETIRACETAM TABLET');

  it('needs the same medicine and strength twice', () => {
    expect(settled([], sameDrug)).toBeNull();
    expect(settled([lev500], sameDrug)).toBeNull();
    expect(settled([lev500, lev750], sameDrug)).toBeNull(); // one of them was misread
    expect(strengthOf(settled([lev500, nameOnly, lev500], sameDrug))).toMatch(/^500 mg/);
  });

  it('doesn’t choose between two strengths seen equally often', () => {
    expect(settled([lev500, lev750, lev750, lev500], sameDrug)).toBeNull();
    expect(strengthOf(settled([lev500, lev750, lev750, lev500, lev500], sameDrug))).toMatch(/^500 mg/);
  });

  it('settles for the name when no strength holds up, so the strength is asked for', () => {
    expect(settled(Array(9).fill(nameOnly), sameDrug, false)).toBeNull(); // not before it has tried for a while
    expect(settled(Array(2).fill(nameOnly), sameDrug, true)).toBeNull();
    const found = settled([...Array(3).fill(nameOnly), lev500], sameDrug, true);
    expect(found[0].entry.name).toMatch(/levetiracetam/i);
    expect(found[0].strength).toBeNull();
  });
});

describe('framedPart', () => {
  it('finds the frame in a picture that fills the screen, whichever way it was cut off', () => {
    // A 1080x1920 picture on a 400x600 screen: 0.370 of its size, with the top and bottom cut off
    expect(framedPart({ width: 1080, height: 1920 }, { width: 400, height: 600 }, 360)).toEqual({ sx: 54, sy: 474, size: 972 });
    // Sideways: the sides are cut off instead
    expect(framedPart({ width: 1920, height: 1080 }, { width: 400, height: 600 }, 360)).toEqual({ sx: 636, sy: 216, size: 648 });
  });

  it('moves down or up with the bottle, but never off the screen', () => {
    const at = (down) => framedPart({ width: 1080, height: 1920 }, { width: 400, height: 600 }, 360, down).sy;
    expect([at(37), at(-37), at(999), at(-999)]).toEqual([573.9, 374.1, 798, 150].map((n) => expect.closeTo(n, 0)));
  });
  it('never asks for more than the picture has', () => {
    const { sx, sy, size } = framedPart({ width: 640, height: 480 }, { width: 400, height: 400 }, 400);
    expect([sx, sy, size]).toEqual([80, 0, 480]);
  });
});

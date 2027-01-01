import { describe, expect, it } from 'vitest';
import { agreed, findBottle, guide, LOOK_ACROSS as W, outlinePath, shrink, toward } from './bottleOutline.js';

const H = 95;
// A white bottle with a cap and a printed label, on a gray table. lean: pixels sideways for each one down.
function scene({ x = 27, top = 15, bottom = 80, neck = 28, cap = 12, body = 17, lean = 0, bottle = 230 } = {}) {
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y += 1) {
    for (let i = 0; i < W; i += 1) {
      const off = Math.abs(i - (x + lean * (y - (top + bottom) / 2)));
      const inside = y >= top && y < bottom && off <= (y < neck ? cap : body);
      const print = inside && y > 40 && y < 65 && off < 11 && (y % 6 < 2) && i % 3;
      data.fill(print ? 20 : inside ? bottle : 110 + ((i * 7 + y * 13) % 9), (y * W + i) * 4, (y * W + i) * 4 + 3);
    }
  }
  return { data, width: W, height: H };
}
const near = (found, want) => { for (const [k, v] of Object.entries(want)) expect(Math.abs(found[k] * W - v), `${k}: ${found[k] * W}`).toBeLessThanOrEqual(2.5); };

describe('findBottle', () => {
  it('finds the whole bottle, cap and all, and not just the print on its label', () => {
    const found = findBottle(scene());
    near(found, { x: 27, y: 47.5, height: 65, neck: 13, cap: 12, body: 17 });
    expect(found.sure).toBeGreaterThan(0.7);
  });
  it('follows it when it’s moved or tipped', () => {
    near(findBottle(scene({ x: 31, top: 20, neck: 33, bottom: 88 })), { x: 31, y: 54, height: 68 });
    expect(findBottle(scene({ lean: 0.12 })).lean).toBeCloseTo(0.12, 1);
  });
  it('takes a box without a cap', () => {
    near(findBottle(scene({ top: 25, bottom: 65, neck: 0, body: 20 })), { height: 40, neck: 0, body: 20 });
  });
  it('isn’t sure of anything on an empty table', () => {
    expect(findBottle(scene({ bottom: 0 })).sure).toBeLessThan(0.7);
  });
});

it('only shows what several looks agree on, and ignores one that’s off', () => {
  const at = (x, sure = 0.9) => ({ x, y: 0.9, lean: 0, height: 1, neck: 0.2, cap: 0.3, body: 0.4, sure });
  expect(agreed([at(0.5), at(0.5)])).toBeNull();
  expect(agreed([at(0.5), at(0.51), at(0.52)]).x).toBe(0.51);
  expect(agreed([at(0.5), at(0.5), at(0.36), at(0.5), at(0.5)]).x).toBe(0.5);
  expect(agreed([at(0.5, 0.3), at(0.5, 0.3), at(0.5, 0.3)])).toBeNull();
  expect(agreed([at(0.36), at(0.5), at(0.64)])).toBeNull();
});

it('glides from one outline to another', () => {
  const [a, b] = [guide(1.7), { ...guide(1.7), x: 0.6 }];
  expect(toward(a, b, 0.5).x).toBeCloseTo(0.55);
  expect(toward(a, b, 1)).toEqual(b);
});

it('draws a closed line that stays where the bottle is', () => {
  const path = outlinePath(guide(1.7), 400, 10);
  expect(path).toMatch(/^M.* Z$/);
  const xs = [...path.matchAll(/(-?[\d.]+) -?[\d.]+/g)].map((m) => Number(m[1]));
  expect(Math.min(...xs)).toBeCloseTo(10 + 0.09 * 400, 0);
  expect(Math.max(...xs)).toBeCloseTo(10 + 0.91 * 400, 0);
  expect(path).not.toMatch(/NaN/);
});

it('makes a picture small by averaging it', () => {
  const data = new Uint8ClampedArray(8 * 4 * 4).map((_, i) => (Math.floor(i / 4) % 2 ? 200 : 100));
  const small = shrink({ data, width: 8, height: 4 });
  expect([small.width, small.height, small.data[0], small.data[4]]).toEqual([2, 1, 150, 150]);
});

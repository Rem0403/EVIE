// Finds the bottle (or box) in front of the camera, so the scanner can draw a line round it. It's only for
// show: what gets read doesn't depend on it. A bottle here is a body with a cap on it, the same on both sides
// of its middle and perhaps tipped a little. Every such shape is tried, and the one lying on the most edges wins.

export const LOOK_ACROSS = 54; // how many pixels wide the picture is when it's looked at: small is quick, and enough
const STRONG = 30; // a change in color this big across two pixels is as sure an edge as any
const LEANS = [-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18]; // how far it's tipped: pixels sideways for each one down
const WIDE = 0.35; // a label has edges too, so the outer of two pairs is preferred
const FAINT = 0.42; // rows with less of an edge than this count against it
const ENDS = 8; // how much a line across counts toward being its top or bottom
const UNSEEN = 0.45; // its top or bottom is past the picture, which may well be so
const CAP = 2.5; // how much better it has to fit before it's given a cap

function edges({ data, width: w, height: h }) {
  const gap = (i, j) => Math.min(1, Math.max(Math.abs(data[i] - data[j]), Math.abs(data[i + 1] - data[j + 1]), Math.abs(data[i + 2] - data[j + 2])) / STRONG);
  const across = new Float32Array(w * h);
  const down = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = (y * w + x) * 4;
      across[y * w + x] = gap(i - 4, i + 4);
      down[y * w + x] = gap(i - w * 4, i + w * 4);
    }
  }
  // An edge a pixel away still counts for something: real ones are never quite straight.
  const soft = (from, step) => from.map((v, i) => Math.max(v, 0.7 * (from[i - step] || 0), 0.7 * (from[i + step] || 0)));
  return { across: soft(across, 1), down: soft(down, w) };
}

// picture: RGBA pixels, LOOK_ACROSS wide. Returns the outline, each length as a part of the picture's width:
// { x, y: its middle, lean, height, neck: how far down the cap goes (0 without one), cap, body: half widths,
// sure: 0 to 1 }, or null when there's no room for one.
export function findBottle(picture) {
  const { width: w, height: h } = picture;
  const { across, down } = edges(picture);
  const min = Math.round(w * 0.14);
  const n = Math.round(w * 0.49) - min + 1;
  const row = h + 1;
  const leastNeck = Math.round(w * 0.12);
  const leastBody = Math.round(w * 0.4);
  const side = new Float32Array(n * row); // for each half width, what its two edges add up to above each row
  const line = new Float32Array(n * h); // and how much of a line goes across there
  const above = new Float32Array(n * row); // the best it does from a top edge down to this row,
  const topAt = new Int16Array(n * row);
  const below = new Float32Array(n * row); // and from this row to a bottom edge
  const bottomAt = new Int16Array(n * row);
  const filled = new Float32Array(w + 1);
  let best = null;

  for (const lean of LEANS) {
    for (let x = Math.round(w * 0.34); x <= w * 0.66; x += 1) {
      for (let y = 0; y < h; y += 1) {
        const c = Math.round(x + lean * (y - h / 2));
        for (let i = 0; i < w; i += 1) filled[i + 1] = filled[i] + down[y * w + i];
        for (let k = 0; k < n; k += 1) {
          const r = min + k;
          const a = c - r > 0 ? across[y * w + c - r] : 0;
          const b = c + r < w ? across[y * w + c + r] : 0;
          const at = k * row + y;
          side[at + 1] = (y ? side[at] : 0) + (Math.min(a, b) * 0.7 + (a + b) * 0.15) * (1 + (WIDE * k) / n) - FAINT;
          const [l, e] = [Math.max(0, c - r + 1), Math.min(w, c + r)];
          line[k * h + y] = y === 0 || y === h - 1 ? UNSEEN : (filled[e] - filled[l]) / (2 * r - 1);
        }
      }
      for (let k = 0; k < n; k += 1) {
        let hold = -Infinity;
        let held = 0;
        for (let y = 0; y <= h; y += 1) {
          above[k * row + y] = hold + side[k * row + y];
          topAt[k * row + y] = held;
          const v = y < h * 0.5 ? line[k * h + y] * ENDS - side[k * row + y] : -Infinity;
          if (v > hold) { hold = v; held = y; }
        }
        hold = -Infinity;
        for (let y = h; y >= 0; y -= 1) {
          const v = y > h * 0.5 ? line[k * h + y - 1] * ENDS + side[k * row + y] : -Infinity;
          if (v > hold) { hold = v; held = y; }
          below[k * row + y] = hold - side[k * row + y];
          bottomAt[k * row + y] = held;
        }
      }
      for (let y = leastNeck; y < h * 0.6; y += 1) {
        let most = -Infinity;
        for (let c = 0; c < n; c += 1) most = Math.max(most, above[c * row + y]);
        for (let b = 0; b < n; b += 1) {
          const rest = below[b * row + y];
          if (best && rest + most <= best.total) continue; // no cap could make it the best
          const ends = bottomAt[b * row + y];
          if (ends - y < leastBody) continue;
          for (let c = Math.max(0, Math.round((min + b) * 0.5) - min); c < n && min + c <= (min + b) * 1.15; c += 1) {
            const total = rest + above[c * row + y] - (c === b ? 0 : CAP);
            if (best && total <= best.total) continue;
            const top = topAt[c * row + y];
            if (c !== b && y - top < leastNeck) continue;
            best = { total, x, lean, top, neck: c === b ? 0 : y - top, bottom: ends, cap: min + c, body: min + b };
          }
        }
      }
    }
  }
  if (!best) return null;
  const { x, lean, top, neck, bottom, cap, body, total } = best;
  const y = (top + bottom) / 2;
  return {
    x: (x + lean * (y - h / 2) + 0.5) / w, y: y / w, lean, height: (bottom - top) / w, neck: neck / w,
    cap: (cap + 0.5) / w, body: (body + 0.5) / w, sure: Math.min(1, Math.max(0, total / (bottom - top + 2 * ENDS) + FAINT)),
  };
}

// A picture four times as wide, made small by averaging, which keeps print and noise from looking like edges.
export function shrink({ data, width, height }) {
  const [w, h] = [Math.floor(width / 4), Math.floor(height / 4)];
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      for (let c = 0; c < 3; c += 1) {
        let sum = 0;
        for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) sum += data[((y * 4 + j) * width + x * 4 + i) * 4 + c];
        out[(y * w + x) * 4 + c] = sum / 16;
      }
    }
  }
  return { data: out, width: w, height: h };
}

// Where to hold the bottle, before one is found. tall: the picture's height, as a part of its width.
export function guide(tall) {
  const height = Math.min(1.45, tall * 0.86);
  return { x: 0.5, y: tall / 2, lean: 0, height, neck: height * 0.17, cap: 0.34, body: 0.41 };
}

const PARTS = ['x', 'y', 'lean', 'height', 'neck', 'cap', 'body'];
const SURE = 0.7;
const KEEP = 5;

// What the last few looks agree on, or null: the middle value of each part, so one bad look never shows.
export function agreed(looks) {
  const last = looks.slice(-KEEP);
  const good = last.filter((b) => b && b.sure >= SURE);
  if (good.length < 3 || good.length * 2 <= last.length) return null;
  const mid = Object.fromEntries(PARTS.map((p) => [p, good.map((b) => b[p]).sort((a, b) => a - b)[good.length >> 1]]));
  const near = good.filter((b) => Math.abs(b.x - mid.x) < 0.1 && Math.abs(b.body - mid.body) < 0.1 && Math.abs(b.y - mid.y) < 0.2);
  return near.length >= 3 ? mid : null;
}

// One step of the way from one outline to another, so it glides.
export const toward = (from, to, part) => Object.fromEntries(PARTS.map((p) => [p, from[p] + (to[p] - from[p]) * part]));

// The outline as an SVG path, for a picture `width` wide on the screen whose left edge is at `left`.
export function outlinePath({ x, y, lean, height, neck, cap, body }, width, left = 0) {
  const top = y - height / 2;
  const bottom = y + height / 2;
  const meet = top + neck;
  const shoulder = meet + Math.max(0, body - cap) * 0.7;
  const right = neck > 0.02
    ? [[cap, top, 0.05], [cap, meet, 0.02], [body, shoulder, 0.06], [body, bottom, 0.07]]
    : [[body, top, 0.05], [body, bottom, 0.05]];
  const corners = [...right, ...right.map(([half, at, r]) => [-half, at, r]).reverse()]
    .map(([half, at, r]) => ({ x: left + (x + half + lean * (at - y)) * width, y: at * width, r: r * width }));
  const on = (from, to, r) => {
    const far = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const part = Math.min(r / far, 0.5);
    return `${(from.x + (to.x - from.x) * part).toFixed(1)} ${(from.y + (to.y - from.y) * part).toFixed(1)}`;
  };
  return `${corners.map((c, i) => {
    const before = corners.at(i - 1);
    const after = corners[(i + 1) % corners.length];
    return `${i ? 'L' : 'M'}${on(c, before, c.r)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${on(c, after, c.r)}`;
  }).join(' ')} Z`;
}

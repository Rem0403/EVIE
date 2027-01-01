// The sums around the two label reading models (lib/ocrWorker.js runs them). Pictures here are one gray byte per pixel.
// The numbers come with the models: how sure a pixel or a line has to be to count as text, and how far past the
// letters' middles a line reaches.
const TEXT_PIXEL = 0.2;
const TEXT_LINE = 0.4;
const REACH = 1.4;
const MAX_LINES = 40; // a busy background can look like hundreds: keep the biggest
const LINE_PX = 48; // the height the reading model takes
const MAX_WIDTH = 1600;
const SURE = 0.6; // a number with a character read less surely than this is left out, so it's asked for instead

// The smallest box, at any tilt, around points: its center, its two directions (u along the line, v down it) and size.
function boxAround(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const hull = [...half(sorted), ...half(sorted.reverse())];
  let best = null;
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!long) return;
    let [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    if (Math.abs(ux) < Math.abs(uy)) [ux, uy] = [-uy, ux]; // u is the more level of the two sides,
    if (ux < 0) [ux, uy] = [-ux, -uy]; // pointing right
    const along = hull.map(([x, y]) => x * ux + y * uy);
    const down = hull.map(([x, y]) => y * ux - x * uy);
    const [l, r, t, d] = [Math.min(...along), Math.max(...along), Math.min(...down), Math.max(...down)];
    const area = (r - l) * (d - t);
    if (best && area >= best.area) return;
    const [m, n] = [(l + r) / 2, (t + d) / 2];
    best = { area, x: m * ux - n * uy, y: m * uy + n * ux, ux, uy, w: r - l, h: d - t };
  });
  return best;
}

// How sure the model is, on average, inside a box.
function sureness(map, side, { x, y, ux, uy, w, h }) {
  const rx = (Math.abs(ux) * w + Math.abs(uy) * h) / 2;
  const ry = (Math.abs(uy) * w + Math.abs(ux) * h) / 2;
  let sum = 0;
  let n = 0;
  for (let py = Math.max(0, Math.floor(y - ry)); py <= Math.min(side - 1, y + ry + 1); py += 1) {
    for (let px = Math.max(0, Math.floor(x - rx)); px <= Math.min(side - 1, x + rx + 1); px += 1) {
      const [dx, dy] = [px - x, py - y];
      if (Math.abs(dx * ux + dy * uy) > w / 2 + 0.5 || Math.abs(dy * ux - dx * uy) > h / 2 + 0.5) continue;
      sum += map[py * side + px];
      n += 1;
    }
  }
  return n ? sum / n : 0;
}

// The lines of text in the finding model's answer, a side x side map of how likely each pixel is to be text.
// Top to bottom, then left to right.
export function findLines(map, side) {
  const seen = new Uint8Array(side * side);
  const lines = [];
  for (let start = 0; start < map.length; start += 1) {
    if (seen[start] || map[start] <= TEXT_PIXEL) continue;
    const edges = new Map(); // each row's first and last pixel: enough to draw a box around
    const todo = [start];
    seen[start] = 1;
    while (todo.length) {
      const at = todo.pop();
      const x = at % side;
      const y = (at - x) / side;
      const row = edges.get(y);
      if (!row) edges.set(y, [x, x]);
      else if (x < row[0]) row[0] = x;
      else if (x > row[1]) row[1] = x;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(side - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(side - 1, x + 1); nx += 1) {
          const next = ny * side + nx;
          if (!seen[next] && map[next] > TEXT_PIXEL) { seen[next] = 1; todo.push(next); }
        }
      }
    }
    const box = boxAround([...edges].flatMap(([y, [l, r]]) => [[l, y], [r, y]]));
    if (!box || Math.min(box.w, box.h) < 3 || sureness(map, side, box) < TEXT_LINE) continue;
    const grow = (box.area * REACH) / (box.w + box.h); // twice the reach on each side: the model marks only the letters' middles
    lines.push({ ...box, w: box.w + grow, h: box.h + grow });
  }
  const top = (l) => Math.round(l.y / 20);
  return lines.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, MAX_LINES).sort((a, b) => top(a) - top(b) || a.x - b.x);
}

// A line turned a quarter, to read one that runs up or down the bottle. way: 1 or -1.
export const turned = ({ ux, uy, w, h, ...at }, way) => ({ ...at, ux: -uy * way, uy: ux * way, w: h, h: w });
export const isUpright = (line) => line.h <= line.w * 1.5;

// The picture of one line, straightened, as the reading model takes it: [1, 3, 48, width], from -1 to 1.
export function cutLine(gray, side, { x, y, ux, uy, w, h }) {
  const width = Math.min(MAX_WIDTH, Math.max(LINE_PX, Math.round((LINE_PX * w) / h)));
  const data = new Float32Array(3 * LINE_PX * width);
  const [sx, sy] = [w / width, h / LINE_PX];
  const n = Math.min(4, Math.max(1, Math.round(sy))); // points averaged per pixel each way, so big letters stay smooth
  const at = (px, py) => gray[Math.min(side - 1, Math.max(0, py)) * side + Math.min(side - 1, Math.max(0, px))];
  for (let row = 0; row < LINE_PX; row += 1) {
    for (let col = 0; col < width; col += 1) {
      let sum = 0;
      for (let i = 0; i < n * n; i += 1) {
        const a = (col + ((i % n) + 0.5) / n) * sx - w / 2;
        const b = (row + (Math.floor(i / n) + 0.5) / n) * sy - h / 2;
        const [px, py] = [x + a * ux - b * uy - 0.5, y + a * uy + b * ux - 0.5];
        const [x0, y0] = [Math.floor(px), Math.floor(py)];
        const [fx, fy] = [px - x0, py - y0];
        sum += (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
      }
      data[row * width + col] = sum / (n * n) / 127.5 - 1;
    }
  }
  data.copyWithin(LINE_PX * width, 0, LINE_PX * width); // gray, so all three colors are the same
  data.copyWithin(2 * LINE_PX * width, 0, LINE_PX * width);
  return { data, width };
}

// The whole picture, smaller, as the finding model takes it: [1, 3, size, size].
export function wholePicture(gray, side, size) {
  const data = new Float32Array(3 * size * size);
  const step = side / size;
  for (let row = 0; row < size; row += 1) {
    const py = Math.max(0, (row + 0.5) * step - 0.5);
    const y0 = Math.floor(py);
    const y1 = Math.min(side - 1, y0 + 1);
    for (let col = 0; col < size; col += 1) {
      const px = Math.max(0, (col + 0.5) * step - 0.5);
      const x0 = Math.floor(px);
      const x1 = Math.min(side - 1, x0 + 1);
      const [fx, fy] = [px - x0, py - y0];
      const v = ((gray[y0 * side + x0] * (1 - fx) + gray[y0 * side + x1] * fx) * (1 - fy)
        + (gray[y1 * side + x0] * (1 - fx) + gray[y1 * side + x1] * fx) * fy) / 255;
      const i = row * size + col;
      data[i] = (v - 0.485) / 0.229;
      data[i + size * size] = (v - 0.456) / 0.224;
      data[i + 2 * size * size] = (v - 0.406) / 0.225;
    }
  }
  return data;
}

// The reading model's answer as text. scores: for each step along the line, how likely each character is; 0 is "none",
// then the characters in order, then a space. A character lasting several steps counts once.
// sure: how sure it was of the whole line, to choose between two ways up.
export function lineText(scores, steps, characters) {
  const kinds = characters.length + 2;
  const words = [{ text: '', sure: 1 }];
  let before = 0;
  let sum = 0;
  let n = 0;
  for (let step = 0; step < steps; step += 1) {
    let best = 0;
    for (let k = 1; k < kinds; k += 1) if (scores[step * kinds + k] > scores[step * kinds + best]) best = k;
    const sure = scores[step * kinds + best];
    const same = best === before;
    before = best;
    if (!best || same) continue;
    sum += sure;
    n += 1;
    const character = characters[best - 1];
    if (character === undefined || character === '\u3000') { words.push({ text: '', sure: 1 }); continue; }
    const word = words.at(-1);
    word.text += character;
    word.sure = Math.min(word.sure, sure);
  }
  return {
    text: words.filter((w) => w.text).map((w) => (/\d/.test(w.text) && w.sure < SURE ? '?' : w.text)).join(' '),
    sure: n ? sum / n : 0,
  };
}

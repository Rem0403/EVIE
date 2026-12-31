import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { hexToHsv, hsvToHex, hueName, needsLightInk, parseHex } from './color.js';

it('reads a color code however it’s typed', () => {
  expect(parseHex('#C9B8EA')).toBe('#c9b8ea');
  expect(parseHex(' c9b8ea ')).toBe('#c9b8ea');
  expect(parseHex('0f8')).toBe('#00ff88');
  for (const bad of ['', '#', '#12', '#12345', '#1234567', 'purple', '#gggggg']) expect(parseHex(bad), bad).toBeNull();
});

it('goes from hex to hue, saturation and brightness and back without changing the color', () => {
  expect(hexToHsv('#0000ff')).toEqual({ h: 240, s: 1, v: 1 });
  expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000'); // both ends of the slider are red
  const parts = ['00', '01', '33', '7f', '80', 'c9', 'fe', 'ff'];
  for (const r of parts) for (const g of parts) for (const b of parts) expect(hsvToHex(hexToHsv(`#${r}${g}${b}`))).toBe(`#${r}${g}${b}`);
});

it('names every hue', () => {
  expect([0, 30, 60, 120, 180, 220, 270, 320, 360].map(hueName)).toEqual(['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Red']);
});

it('keeps the symbol at 3:1 or better on any color', () => {
  expect(readFileSync('src/styles.css', 'utf8')).toMatch(/--icon-ink: #2b2340;/); // the ink the choice is worked out for
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (let h = 0; h < 360; h += 15) for (let s = 0; s <= 1; s += 0.1) for (let v = 0; v <= 1; v += 0.05) {
    const hex = hsvToHex({ h, s, v });
    expect(ratio(hex, needsLightInk(hex) ? '#ffffff' : '#2b2340'), hex).toBeGreaterThanOrEqual(3);
  }
  expect([needsLightInk('#c9b8ea'), needsLightInk('#000000')]).toEqual([false, true]);
});

// Color math for the color picker: hex, and hue / saturation / brightness (h 0–360, s and v 0–1).

// "#C9B8EA", "c9b8ea" or "fff" -> "#c9b8ea"; anything else -> null.
export function parseHex(text) {
  const t = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(t)) return `#${t}`;
  return /^[0-9a-f]{3}$/.test(t) ? `#${t.replace(/./g, '$&$&')}` : null;
}

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function hexToHsv(hex) {
  const [r, g, b] = rgbOf(hex);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  let h = 0;
  if (d) h = 60 * (v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return { h, s: v ? d / v : 0, v };
}

export function hsvToHex({ h, s, v }) {
  const part = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
  };
  return `#${part(5)}${part(3)}${part(1)}`;
}

const HUES = [[15, 'Red'], [45, 'Orange'], [70, 'Yellow'], [165, 'Green'], [195, 'Teal'], [255, 'Blue'], [290, 'Purple'], [345, 'Pink'], [361, 'Red']];
export const hueName = (h) => HUES.find(([end]) => h < end)[1];

function luminance(hex) {
  const [r, g, b] = rgbOf(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const DARK_INK = luminance('#2b2340'); // --icon-ink

// Whether white shows up better than EVIE's dark ink on this color. The better of the two always has
// at least 3:1, which is what a symbol needs.
export function needsLightInk(hex) {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) > (Math.max(l, DARK_INK) + 0.05) / (Math.min(l, DARK_INK) + 0.05);
}

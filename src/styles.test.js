import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

it('puts a week of days in one row, and hides a calendar arrow that leads nowhere', () => {
  expect(rule('.chips.days')).toMatch(/grid-template-columns: repeat\(auto-fit, minmax\(2rem, 1fr\)\)/);
  expect(rule('.cal-arrow:disabled')).toMatch(/visibility: hidden/);
});

// Every literal colour lives in a custom-property declaration (the design system);
// rules use var(--…). Palettes and themes are all custom properties too.
it('keeps colours in design tokens, not in rules', () => {
  const offenders = css.split('\n').filter((line) => /#[0-9a-fA-F]{3,8}\b/.test(line))
    .filter((line) => line.replace(/--[a-z0-9-]+:\s*#[0-9a-fA-F]{3,8}\b;?/g, '').match(/#[0-9a-fA-F]{3,8}\b/));
  expect(offenders).toEqual([]);
});

it('tints shadows with the theme ink instead of pure black', () => {
  const shadows = css.split('\n').filter((line) => /box-shadow:|--shadow-sheet:/.test(line) && /\d+px \d+px/.test(line));
  expect(shadows.length).toBeGreaterThan(3);
  for (const line of shadows) expect(line).not.toMatch(/rgb\(0 0 0/);
});

it('hangs the opening quote of a handoff note outside the text edge', () => {
  const rule = css.match(/\n\.handoff-note \{([^}]*)\}/)[1];
  expect(rule).toMatch(/hanging-punctuation: first/);
  expect(css).toMatch(/@supports not \(hanging-punctuation: first\)\s*\{\s*\.handoff-note \{[^}]*text-indent: -0\.\d+em/);
});

it('draws the year view’s day squares as blocks, with unloaded days as faint outlines', () => {
  const squares = css.match(/\n\.cal-mini-grid > span \{([^}]*)\}/)[1];
  expect(squares).toMatch(/display: block/); // inline spans ignore aspect-ratio and collapse to nothing
  expect(css).toMatch(/\.cal-mini-grid > \.heat-out \{[^}]*box-shadow: inset 0 0 0 1px/);
});

// The body of the first rule whose selector is exactly `sel` (at the start of a line).
const rule = (sel) => {
  const at = css.indexOf(`\n${sel} {`);
  return at < 0 ? '' : css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
};

it('shades the activity calendar with --heat (a type color or neutral ink), never the accent purple', () => {
  for (const l of [1, 2, 3]) expect(rule(`.heat-${l}`)).toMatch(/var\(--heat\)/);
  expect(rule('.heat-4')).toMatch(/var\(--heat\)/);
  expect(css).toMatch(/\.heat-seizure \{[^}]*--heat: var\(--seizure\)/);
});

it('sizes calendar and day-modal text in rem, labels at 0.875rem or larger', () => {
  for (const sel of ['.cal-title', '.cal-weekday', '.cal-mini-title', '.heat-legend', '.cal-day', '.day-modal-head h2']) {
    const size = rule(sel).match(/font-size: ([\d.]+)(\w+)/);
    expect(size, sel).toBeTruthy();
    expect(size[2], sel).toBe('rem');
    expect(Number(size[1]), sel).toBeGreaterThanOrEqual(0.875);
  }
});

it('times the day modal with the motion tokens and plain ease', () => {
  const modal = css.slice(css.indexOf("/* A day's entries (timeline)"), css.indexOf('/* Collapsible sections'));
  expect(modal).not.toMatch(/\d+ms/);
  expect(modal).not.toMatch(/cubic-bezier/);
  expect(modal).toMatch(/var\(--dur-slide\)/);
});

it('makes the seizure chart’s labels large enough to read', () => {
  expect(Number(rule('.chart-axis').match(/font-size: (\d+)px/)[1])).toBeGreaterThanOrEqual(13);
});

it('puts each shaded day’s number on the card color, so it reads at 4.5:1 on every shade, type and theme', () => {
  const num = rule('.cal-num');
  expect(num).toMatch(/background: var\(--surface\)/);
  expect(num).toMatch(/color: var\(--text\)/);
  expect(css).not.toMatch(/\.cal-day\.heat-3, \.cal-day\.heat-4 \{/); // no per-shade text color guesses
});

it('shades the unfiltered calendar in neutral ink, so purple only ever means seizures', () => {
  expect(rule('.heat-all')).toMatch(/--heat: var\(--muted\)/);
});

it('has no Earth palette any more', () => {
  expect(css).not.toMatch(/data-palette="earth"/);
});

it('defines Cream for light, for a dark phone, and for dark chosen in EVIE, each with its own accent', () => {
  const light = css.split(':root[data-palette="cream"] {')[1]?.split('}')[0] ?? '';
  expect(light).toMatch(/--bg: #f7f1e3;/);
  expect(light).toMatch(/--accent: #/);
  expect(css).toMatch(/@media \(prefers-color-scheme: dark\) \{ :root\[data-palette="cream"\]:not\(\[data-theme="light"\]\) \{[^}]*--accent: #/);
  expect(css).toMatch(/:root\[data-palette="cream"\]\[data-theme="dark"\] \{[^}]*--bg: #15130f;[^}]*--accent: #/);
});

it('keeps every dropdown field one size, whatever is picked', () => {
  expect(rule('.pick-field')).toMatch(/height: max\(var\(--tap\), 3rem\)/);
  expect(rule('.pick-chips')).toMatch(/position: absolute/); // out of the layout, so chips can't stretch the field
  expect(css).toMatch(/\.log-lined:has\(> \.pick\), \.log-lined > \.pick \{ grid-template-columns: 7\.625rem minmax\(0, 1fr\)/);
});

const slider = css.slice(css.indexOf('/* Strength slider:'), css.indexOf('/* End strength slider */'));

it('sizes the strength slider in rem, with a 48px hit area that still scrolls the page', () => {
  const block = slider;
  expect(block.length).toBeGreaterThan(30);
  expect(rule('.strength-track')).toMatch(/height: var\(--tap\)/);
  expect(rule('.strength-track')).toMatch(/touch-action: pan-y pinch-zoom/);
  expect(rule('.strength-track input')).not.toMatch(/pointer-events/); // a finger, or a screen reader, finds the slider
  expect(rule('.strength-rail')).toMatch(/pointer-events: none/); // and not the drawing over it
  for (const m of block.matchAll(/font-size: ([\d.]+)(\w+)/g)) expect(m[2]).toBe('rem');
  // Measured at 3:1 or better in every palette: --muted for the outline and dots, --accent for the handle.
  expect(rule('.strength-rail')).toMatch(/border: 1px solid var\(--muted\)/);
  expect(rule('.strength-dot')).toMatch(/background: var\(--muted\)/);
  // At 320px four labels overprint (measured): a narrow slider drops the extra ones.
  expect(block).toMatch(/@container strength \(max-width: 17rem\) \{\s*\.strength-stop\[data-extra\] \{ display: none; \}/);
});

it('glides from dose to dose without ever swinging past one, and stretches only when motion is welcome', () => {
  const glide = css.match(/--spring-glide: linear\(([^)]*)\)/)[1].split(',').map(Number);
  expect([glide[0], glide.at(-1)]).toEqual([0, 1]);
  expect(glide).toEqual([...glide].sort((a, b) => a - b)); // always forward: no bounce past the dose
  expect(slider).toMatch(/\.strength-carry \{ transition-timing-function: var\(--spring-glide\); \}/);
  expect(slider).not.toMatch(/\d+ms/); // timed with the motion tokens
  const held = slider.match(/@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/)[1];
  expect(held.match(/transform: scale/g)).toHaveLength(2);
  expect(slider.match(/transform: scale/g)).toHaveLength(2); // nowhere else
});

it('sizes the medicine picker in rem, with 48px suggestion rows', () => {
  const block = css.slice(css.indexOf('/* Medicine picker:'), css.indexOf('/* End medicine picker */'));
  expect(block.length).toBeGreaterThan(30);
  expect(block).toMatch(/\[role="option"\] \{[^}]*min-height: var\(--tap\)/);
  for (const m of block.matchAll(/font-size: ([\d.]+)(\w+)/g)) {
    expect(m[2]).toBe('rem');
    expect(Number(m[1])).toBeGreaterThanOrEqual(0.875);
  }
});

it('keeps the small line under list rows at the 0.875rem label minimum', () => {
  expect(rule('.list-sub')).toMatch(/font-size: 0\.875rem/);
});

it('gives skeleton tiles their height over the later .tile rule', () => {
  expect(css).toMatch(/\.skeleton\.sk-tile-card\s*\{[^}]*min-height:\s*156px/);
});

// The same dark colors are written twice: for a dark phone, and for Dark chosen in EVIE.
it('gives Dark chosen in EVIE exactly the colors a dark phone gets', () => {
  const tokens = (start) => [...css.split(start)[1].split('}')[0].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => `${m[1]}: ${m[2]}`);
  const phone = tokens('@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {');
  expect(phone).toContain('--shadow-ink: #000000');
  expect(tokens('\n:root[data-theme="dark"] {')).toEqual(phone);
});

const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const value = (block, name) => block.match(new RegExp(`${name}: (#[0-9a-f]{6})`))?.[1];

it('gives the Seizure button its own color in every palette, easy to read and easy to find', () => {
  const root = css.split(':root {')[1].split('}')[0];
  const darkRoot = css.split(':root[data-theme="dark"] {')[1].split('}')[0];
  const sets = [[value(root, '--cta'), value(root, '--on-cta'), value(root, '--cta'), value(root, '--bg'), value(darkRoot, '--bg')]];
  for (const p of ['cream', 'blue', 'green', 'pink']) {
    const day = css.split(`:root[data-palette="${p}"] {`)[1].split('}')[0];
    const night = css.split(`:root[data-palette="${p}"][data-theme="dark"] {`)[1].split('}')[0];
    expect(value(night, '--cta')).toBeUndefined(); // one color, light and dark
    const cta = value(day, '--cta');
    sets.push([cta, value(day, '--on-cta') ?? value(root, '--on-cta'), value(day, '--cta-line') ?? cta, value(day, '--bg'), value(night, '--bg')]);
  }
  expect(new Set(sets.map(([cta]) => cta)).size).toBe(5);
  for (const [cta, text, edge, page, darkPage] of sets) {
    expect(contrast(cta, text)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(edge, page)).toBeGreaterThanOrEqual(3);
    expect(contrast(cta, darkPage)).toBeGreaterThanOrEqual(3);
  }
  expect(root).toMatch(/--seizure-fill: var\(--cta\)/); // Stop and the opening screen follow it
  expect(css).toMatch(/\.stop-btn \{[^}]*border-color: var\(--cta-line, var\(--seizure-fill\)\); color: var\(--on-cta\)/);
});

it('matches the timer and its questions to the palette, easy to read in light and dark', () => {
  const scope = css.split(':root[data-palette] :is(.seizure-run, .seizure-form, .info-btn) {')[1].split('}')[0];
  expect(scope).toMatch(/--seizure: var\(--accent\); --brand: var\(--accent\);/);
  const share = Number(scope.match(/--seizure-card: color-mix\(in srgb, var\(--cta\) (\d+)%, var\(--surface\)\)/)[1]) / 100;
  const mix = (a, b) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
  const ink = { day: value(css.split(':root {')[1].split('}')[0], '--text'), night: value(css.split(':root[data-theme="dark"] {')[1].split('}')[0], '--text') };
  for (const p of ['cream', 'blue', 'green', 'pink']) {
    const day = css.split(`:root[data-palette="${p}"] {`)[1].split('}')[0];
    const night = css.split(`:root[data-palette="${p}"][data-theme="dark"] {`)[1].split('}')[0];
    for (const [name, set] of Object.entries({ day, night })) {
      const card = mix(value(day, '--cta'), value(set, '--surface'));
      for (const color of [ink[name], value(set, '--muted'), value(set, '--accent')]) expect(contrast(color, card), `${p} ${name} ${color} on ${card}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(value(set, '--accent'), value(set, '--bg')), `${p} ${name} steps`).toBeGreaterThanOrEqual(3);
    }
  }
});

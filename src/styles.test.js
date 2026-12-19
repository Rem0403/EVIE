import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

it('lets the wide-screen two-column week override the base day list', () => {
  const base = css.indexOf('.day-list { display: flex');
  const wide = css.indexOf('.day-list { display: grid');
  expect(base).toBeGreaterThan(-1);
  expect(wide).toBeGreaterThan(base); // same specificity: the later rule wins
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
  expect(css).toMatch(/\.heat-all \{[^}]*--heat: var\(--palette-heat\)/);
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

it('shades the unfiltered calendar in every palette’s own accent, purple on Lavender', () => {
  expect(css).toMatch(/:root \{ --palette-heat: var\(--accent\); \}/);
  expect(css).not.toMatch(/--palette-heat: var\(--text\)/);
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

it('lets the Log sheet’s cards wrap their descriptions so the sheet fits an iPhone', () => {
  expect(rule('.sheet .log-type')).toMatch(/white-space: normal/); // buttons are nowrap; these cards hold a sentence
  expect(rule('.sheet .log-type')).toMatch(/min-width: 0/);
  expect(rule('.log-type-about')).toMatch(/font-size: 0\.875rem/);
});

it('sizes the strength slider in rem, with a 48px hit area and only quick press motion', () => {
  const block = css.slice(css.indexOf('/* Strength slider:'), css.indexOf('/* End strength slider */'));
  expect(block.length).toBeGreaterThan(30);
  expect(rule('.strength-slider input[type="range"]')).toMatch(/min-height: var\(--tap\)/);
  for (const m of block.matchAll(/font-size: ([\d.]+)(\w+)/g)) expect(m[2]).toBe('rem');
  for (const m of block.matchAll(/transition:([^;]*);/g)) expect(m[1]).not.toMatch(/var\(--dur\)|var\(--dur-slide\)|\d+ms/);
  // The rail must read at 3:1 on the card and on the dose panel (--fill): accent up to the thumb, --muted after.
  expect(rule('.strength-rail')).toMatch(/linear-gradient\(to right, var\(--accent\) var\(--at\), var\(--muted\) var\(--at\)\)/);
  expect(rule('.strength-dot')).toMatch(/background: var\(--surface\)/);
  // At 320px four labels overprint (measured): a narrow slider drops the extra ones.
  expect(block).toMatch(/@container strength \(max-width: 17rem\) \{\s*\.strength-stop\[data-extra\] \{ display: none; \}/);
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

it('keeps the Seizure tip still, in rem, with a 48px close button', () => {
  const block = css.slice(css.indexOf('/* Seizure tip:'), css.indexOf('/* End seizure tip */'));
  expect(block.length).toBeGreaterThan(30);
  expect(block).not.toMatch(/animation|transition/);
  for (const m of block.matchAll(/font-size: ([\d.]+)(\w+)/g)) {
    expect(m[2]).toBe('rem');
    expect(Number(m[1])).toBeGreaterThanOrEqual(0.875);
  }
  expect(rule('.seizure-tip-close')).toMatch(/min-width: var\(--tap\)/);
  expect(rule('.seizure-tip-close')).toMatch(/min-height: var\(--tap\)/);
  // Never over a sheet or photo, including ones Home opens itself (Take over).
  expect(block).toMatch(/body:has\(\.sheet-backdrop, \.preview-backdrop\) \.seizure-tip \{ display: none; \}/);
});

it('keeps the small line under list rows at the 0.875rem label minimum', () => {
  expect(rule('.list-sub')).toMatch(/font-size: 0\.875rem/);
});

it('gives skeleton tiles their height over the later .tile rule', () => {
  expect(css).toMatch(/\.skeleton\.sk-tile-card\s*\{[^}]*min-height:\s*156px/);
});

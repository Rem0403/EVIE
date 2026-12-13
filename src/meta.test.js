import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const meta = (attr, key) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]+)"`))?.[1];

it('describes the app for search and link previews', () => {
  expect(meta('name', 'description')).toMatch(/seizure/i);
  expect(meta('name', 'description')).toMatch(/an autistic person with epilepsy/); // the brand's wording
  expect(html).not.toMatch(/epilepsy and autism/);
  expect(meta('property', 'og:title')).toBeTruthy();
  expect(meta('property', 'og:description')).toBeTruthy();
  expect(meta('property', 'og:url')).toBe('https://evie-1011.web.app/');
  expect(meta('name', 'twitter:card')).toBe('summary_large_image');
});

it('points link previews at a 1200x630 image that exists', () => {
  const url = meta('property', 'og:image');
  expect(url).toBe('https://evie-1011.web.app/og.png'); // previews need an absolute address
  expect(meta('property', 'og:image:alt')).toBeTruthy();
  const png = readFileSync(new URL('../public/og.png', import.meta.url));
  expect(png.readUInt32BE(16)).toBe(1200); // PNG width
  expect(png.readUInt32BE(20)).toBe(630); // PNG height
});

it('keeps button labels on one line', () => {
  const btn = css.match(/\n\.btn \{([^}]*)\}/)[1];
  expect(btn).toMatch(/white-space: nowrap/);
});

it('sizes screens and sheets to the small viewport, so the address bar never covers them', () => {
  expect(css).not.toMatch(/\d(d?vh)\b/);
});

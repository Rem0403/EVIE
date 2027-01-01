import { createHash } from 'node:crypto';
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

it('has every app icon it lists, at the size it says, including the PNG iPhones need', () => {
  const file = (path) => readFileSync(new URL(`../public${path}`, import.meta.url));
  const { icons } = JSON.parse(file('/manifest.webmanifest'));
  const pngs = icons.filter((i) => i.type === 'image/png').map((i) => [i.src, Number(i.sizes.split('x')[0])]);
  expect(pngs.map(([, size]) => size)).toEqual(expect.arrayContaining([192, 512]));
  const apple = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)[1];
  for (const [src, size] of [...pngs, [apple, 180]]) expect(file(src).readUInt32BE(16)).toBe(size);
  for (const src of ['/icon.svg', html.match(/<link rel="icon" href="([^"]+)"/)[1]]) expect(file(src).toString()).toMatch(/^<svg/);
});

it('sets the saved colors before the first paint, with a script the security policy allows', () => {
  const [, script] = html.match(/<script>(.*)<\/script>/); // one line, so line endings can't change its hash
  const policy = readFileSync(new URL('../firebase.json', import.meta.url), 'utf8');
  expect(policy).toContain(`'sha256-${createHash('sha256').update(script).digest('base64')}'`);
  const root = { dataset: {} };
  const saved = { 'evie.theme': 'light', 'evie.palette': 'blue' };
  new Function('document', 'localStorage', script)({ documentElement: root }, { getItem: (k) => saved[k] ?? null });
  expect(root.dataset).toEqual({ theme: 'light', palette: 'blue' });
});

it('keeps button labels on one line', () => {
  const btn = css.match(/\n\.btn \{([^}]*)\}/)[1];
  expect(btn).toMatch(/white-space: nowrap/);
});

it('sizes screens and sheets to the small viewport, so the address bar never covers them', () => {
  expect(css).not.toMatch(/\d(d?vh)\b/);
});

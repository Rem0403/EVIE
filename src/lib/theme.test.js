// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { applyTheme, loadTheme, saveTheme } from './theme.js';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.palette;
});

it('follows the phone by default', () => {
  expect(loadTheme()).toBe('system');
  applyTheme('system');
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

it('remembers light or dark and marks the page for the CSS', () => {
  saveTheme('light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(loadTheme()).toBe('light');
  saveTheme('system');
  expect(document.documentElement.dataset.theme).toBeUndefined();
  expect(loadTheme()).toBe('system');
});

it('ignores unknown stored values', () => {
  localStorage.setItem('evie.theme', 'purple');
  expect(loadTheme()).toBe('system');
});

it('switches soothing palettes and remembers them; lavender is the default', async () => {
  const { loadPalette, savePalette } = await import('./theme.js');
  document.head.innerHTML = '<meta name="theme-color" content="#ebe5f6" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0f0c16" media="(prefers-color-scheme: dark)">';
  expect(loadPalette()).toBe('lavender');
  savePalette('green');
  expect(document.documentElement.dataset.palette).toBe('green');
  expect(loadPalette()).toBe('green');
  expect(document.querySelector('meta[media*="light"]').getAttribute('content')).toBe('#e4ede5');
  savePalette('lavender');
  expect(document.documentElement.dataset.palette).toBeUndefined();
  localStorage.setItem('evie.palette', 'neon');
  expect(loadPalette()).toBe('lavender');
});

it('offers Cream right after the default Lavender, with a cream browser bar', async () => {
  const { PALETTES, loadPalette, savePalette } = await import('./theme.js');
  expect(PALETTES.slice(0, 2)).toEqual([['lavender', 'Lavender'], ['cream', 'Cream']]);
  document.head.innerHTML = '<meta name="theme-color" content="#ebe5f6" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0f0c16" media="(prefers-color-scheme: dark)">';
  savePalette('cream');
  expect(document.documentElement.dataset.palette).toBe('cream');
  expect(loadPalette()).toBe('cream');
  expect(document.querySelector('meta[media*="light"]').getAttribute('content')).toBe('#f7f1e3');
  expect(document.querySelector('meta[media*="dark"]').getAttribute('content')).toBe('#15130f');
});

it('no longer offers Earth, and a phone that had it falls back to Lavender', async () => {
  const { PALETTES, loadPalette } = await import('./theme.js');
  expect(PALETTES.map(([k]) => k)).toEqual(['lavender', 'cream', 'blue', 'green', 'pink']);
  localStorage.setItem('evie.palette', 'earth');
  expect(loadPalette()).toBe('lavender');
});

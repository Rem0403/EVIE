// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import Icon from '../components/Icon.jsx';
import { finishSplash } from './splash.js';

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('src/styles.css', 'utf8');
const block = css.slice(css.indexOf('/* The opening screen'), css.indexOf('/* End opening screen */'));
const splash = () => document.getElementById('splash');
let moves;
let reduce;

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  moves = [];
  reduce = false;
  Element.prototype.animate = function animate(frames, { duration }) {
    moves.push(Object.keys(frames)[0]);
    const animation = {};
    setTimeout(() => animation.onfinish?.(), duration);
    return animation;
  };
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
  vi.stubGlobal('DOMMatrix', class { m42 = 0; });
});
afterEach(() => {
  vi.runAllTimers(); // so the next test starts with nothing leaving
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete Element.prototype.animate;
});

it('shows the Seizure button’s symbol, empty and filling, and says it is loading', () => {
  const { container } = render(<Icon name="seizure" />);
  const symbol = container.querySelector('path').getAttribute('d');
  expect([...splash().querySelectorAll('path')].map((p) => p.getAttribute('d'))).toEqual([symbol, symbol]);
  expect(splash().querySelector('[role="status"]').textContent).toBe('Loading EVIE…');
});

it('fills up, then fades once and is gone, however often it is told', () => {
  finishSplash();
  finishSplash();
  expect(moves).toEqual(['transform', 'transform']);
  expect(splash().style.pointerEvents).toBe('');
  // Full underneath from the start, so an animation that ends can't show it half full again.
  for (const layer of splash().querySelectorAll('.splash-level, .splash-level svg')) {
    expect([layer.style.animation, layer.style.transform]).toEqual(['none', 'translateY(0)']);
  }
  vi.advanceTimersByTime(600);
  expect(moves).toEqual(['transform', 'transform', 'opacity']);
  expect(splash().style.pointerEvents).toBe('none'); // taps reach the app while it fades
  vi.advanceTimersByTime(500);
  expect(splash()).toBeNull();
  finishSplash(); // nothing left to do
});

it('goes straight in on a tap, or when a seizure is being timed', () => {
  finishSplash();
  splash().dispatchEvent(new Event('pointerdown'));
  expect(moves.at(-1)).toBe('opacity');
  vi.advanceTimersByTime(500);
  expect(splash()).toBeNull();

  document.body.innerHTML = '<div id="splash"></div>';
  moves = [];
  finishSplash({ skip: true });
  expect(moves).toEqual(['opacity']);
});

it('simply goes under reduce motion', () => {
  reduce = true;
  finishSplash();
  expect(moves).toEqual([]);
  expect(splash()).toBeNull();
  expect(block).toMatch(/prefers-reduced-motion: reduce\)[^{]*\{[^{]*\.splash-level, \.splash-level svg \{ animation: none !important; \}/);
});

it('rises once, with no loop, pulse or change of brightness', () => {
  expect(block).not.toMatch(/infinite|alternate|opacity|filter/);
  const [rise, hold] = ['rise', 'hold'].map((n) => css.match(new RegExp(`@keyframes splash-${n} \\{([^\\n]*)\\}`))[1]);
  expect(hold.replaceAll('(-', '(')).toBe(rise); // the two layers cancel out, so the symbol stays put
});

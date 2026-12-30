// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useFitScreen } from './useFitScreen.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

// heights: how tall the content is at each level, on a 500px screen.
function levelFor(heights) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    return { height: heights[Number(this.dataset.fit)] };
  });
  function Screen() {
    return <section ref={useFitScreen()} style={{ minHeight: '500px' }} />;
  }
  return render(<Screen />).container.firstChild.dataset.fit;
}

it('stays roomy when everything fits', () => expect(levelFor([500, 450, 400, 380, 350])).toBe('0'));
it('tightens only as far as needed', () => expect(levelFor([700, 560, 490, 450, 400])).toBe('2'));
it('uses the tightest level when only that fits', () => expect(levelFor([900, 700, 600, 540, 480])).toBe('4'));
it('scrolls, without hiding answers, when nothing fits', () => expect(levelFor([1500, 1300, 1100, 1000, 900])).toBe('2'));

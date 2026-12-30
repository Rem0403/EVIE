import { useLayoutEffect, useRef } from 'react';

const MAX = 4;

// Tightens a screen until it fits this phone without scrolling: sets data-fit="0" (roomy) to "4"
// (tightest) on the element, the first that fits its min-height (one screen). Measured rather than
// guessed from screen sizes, so it also holds with larger text, display zoom or browser zoom. If
// nothing fits (very large text) it scrolls at level 2, as 3 and 4 cut or hide answers for no gain.
// Runs after every render, before the browser paints, so nothing is seen moving.
export function useFitScreen() {
  const ref = useRef(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    for (let level = 0; level <= MAX; level += 1) {
      el.dataset.fit = level;
      const room = parseFloat(getComputedStyle(el).minHeight);
      if (!(el.getBoundingClientRect().height > room + 1)) return;
    }
    el.dataset.fit = 2;
  };
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    window.addEventListener('resize', fit);
    document.fonts?.ready.then(fit); // the first measure may be with the fallback font
    return () => window.removeEventListener('resize', fit);
  }, []);
  return ref;
}

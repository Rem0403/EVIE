import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

it('lets the wide-screen two-column week override the base day list', () => {
  const base = css.indexOf('.day-list { display: flex');
  const wide = css.indexOf('.day-list { display: grid');
  expect(base).toBeGreaterThan(-1);
  expect(wide).toBeGreaterThan(base); // same specificity: the later rule wins
});

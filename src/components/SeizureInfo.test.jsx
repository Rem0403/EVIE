// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import SeizureInfo from './SeizureInfo.jsx';
import { SEIZURE_TYPES } from '../lib/format.js';
import { SEIZURE_INFO } from '../lib/seizureInfo.js';

afterEach(cleanup);

it('collapses each seizure type to its name and one-line description', () => {
  const { container } = render(<SeizureInfo onClose={vi.fn()} />);
  const types = [...container.querySelectorAll('details')];
  expect(types).toHaveLength(SEIZURE_TYPES.length);
  expect(types.every((d) => !d.open)).toBe(true);
  const [key, label] = SEIZURE_TYPES[0];
  expect(types[0].querySelector('summary').textContent).toBe(`${label}${SEIZURE_INFO[key].short}`);
});

it('always shows the safety sections', () => {
  const { container } = render(<SeizureInfo onClose={vi.fn()} />);
  for (const name of ['After a seizure', 'First aid']) {
    expect(screen.getByRole('heading', { name }).closest('details')).toBeNull();
  }
  expect(container.querySelector('.callout').closest('details')).toBeNull();
});

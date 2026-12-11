// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Privacy from './Privacy.jsx';

afterEach(cleanup);

it('says what Google Calendar send and import do with the schedule', () => {
  render(<Privacy onBack={vi.fn()} />);
  const text = screen.getByRole('heading', { name: 'Privacy' }).closest('section').textContent;
  expect(text).toMatch(/copies their name, caregiver names and notes into your own Google account/);
  expect(text).toMatch(/reads event titles and times from the calendar you pick/);
  expect(text).toMatch(/doesn’t keep the Google access token/);
});

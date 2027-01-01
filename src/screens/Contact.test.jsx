// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../data/circles.js', () => ({ createCircle: vi.fn(), joinCircleByCode: vi.fn() }));
vi.mock('../data/medPhotos.js', () => ({ saveMedPhotos: vi.fn() }));
vi.mock('../data/demo.js', () => ({ seedDemo: vi.fn() }));
vi.mock('../lib/feedback.js', () => ({ feedbackOn: vi.fn(() => true), feedbackForm: vi.fn(() => ''), FEEDBACK_MAX: 2000, sendFeedback: vi.fn() }));

import Privacy from './Privacy.jsx';
import Welcome from './Welcome.jsx';
import { feedbackForm, feedbackOn } from '../lib/feedback.js';

afterEach(() => {
  cleanup();
  feedbackOn.mockReturnValue(true);
  feedbackForm.mockReturnValue('');
});

it('gives a private way to reach whoever runs EVIE, before and after joining', () => {
  for (const page of [<Welcome uid="u1" onJoined={vi.fn()} />, <Privacy onBack={vi.fn()} />]) {
    render(page);
    fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
    expect(screen.getByRole('dialog', { name: 'Contact' })).toBeTruthy();
    expect(screen.getByText('Found EVIE on Reddit? DM me from the post.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
    cleanup();
  }
});

it('links to the Google Form when there is one, and Privacy says so', () => {
  feedbackForm.mockReturnValue('https://docs.google.com/forms/d/e/x/viewform');
  render(<Privacy onBack={vi.fn()} />);
  expect(screen.getByText(/links to a Google Form/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
  const link = screen.getByRole('link', { name: 'Report a problem or idea' });
  expect(link.getAttribute('href')).toBe('https://docs.google.com/forms/d/e/x/viewform');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(screen.getByText('Found EVIE on Reddit? DM me from the post.')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('before feedback by email is set up, only says to send a DM', () => {
  feedbackOn.mockReturnValue(false);
  render(<Welcome uid="u1" onJoined={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
  expect(screen.getByText('Found EVIE on Reddit? DM me from the post.')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
});

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { Profiler } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';

vi.mock('../lib/attachments.js', async (orig) => ({ ...(await orig()), loadAttachment: vi.fn() }));
vi.mock('../lib/export.js', () => ({ shareOrDownload: vi.fn(() => Promise.resolve()) }));

import AttachmentList from './AttachmentList.jsx';
import { loadAttachment } from '../lib/attachments.js';

URL.createObjectURL = vi.fn(() => 'blob:x');
URL.revokeObjectURL = vi.fn();
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const items = [{ id: 'd1', name: 'Seizure plan.pdf', type: 'application/pdf', size: 2048, on: 'Mom' }];

it('opens and shares a file saved on this phone', async () => {
  loadAttachment.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }));
  render(<AttachmentList items={items} />);
  expect((await screen.findByRole('link', { name: 'Open Seizure plan.pdf' })).getAttribute('href')).toBe('blob:x');
  expect(screen.getByRole('button', { name: 'Share Seizure plan.pdf' })).toBeTruthy();
});

it("doesn't open a file of any other kind, even one saved before kinds were checked", async () => {
  loadAttachment.mockResolvedValue(new Blob(['<script></script>'], { type: 'text/html' }));
  render(<AttachmentList items={items} />);
  expect(await screen.findByRole('button', { name: 'Share Seizure plan.pdf' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Open/ })).toBeNull();
});

it("says whose phone has a file that isn't on this one", async () => {
  loadAttachment.mockResolvedValue(undefined);
  render(<AttachmentList items={items} />);
  expect(await screen.findByText('Saved on Mom’s phone')).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Open/ })).toBeNull();
});

// Regression: a default `items = []` made a new array every render, so the load effect ran, set
// state and re-rendered forever. A real tap opening an entry without attachments froze the page.
it('settles instead of re-rendering forever when there are no attachments', async () => {
  const onRender = vi.fn();
  render(<Profiler id="list" onRender={onRender}><AttachmentList /></Profiler>);
  await act(async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)); });
  expect(onRender.mock.calls.length).toBeLessThanOrEqual(2);
});

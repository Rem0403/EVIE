// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import UpdateBar from './UpdateBar.jsx';
import { hasUpdate } from '../lib/version.js';

vi.mock('../lib/version.js', () => ({ hasUpdate: vi.fn() }));
afterEach(cleanup);

it('shows Update once a newer version is out, checking again when someone comes back', async () => {
  hasUpdate.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await act(async () => { render(<UpdateBar />); });
  expect(screen.queryByText('New version')).toBeNull();
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(screen.getByRole('button', { name: 'Update EVIE' })).toBeTruthy();
  expect(hasUpdate).toHaveBeenCalledTimes(2);
});

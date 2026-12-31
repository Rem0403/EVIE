// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.stubEnv('VITE_FEEDBACK_URL', 'https://script.example/exec');
const { default: Feedback } = await import('./Feedback.jsx');

beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ json: () => Promise.resolve({ ok: true }) }))));
afterEach(cleanup);
const box = () => screen.getByRole('textbox', { name: 'Send feedback' });
const send = (text) => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
};

it('sends only the message and the version, then says thanks', async () => {
  render(<Feedback onClose={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Send' }).disabled).toBe(true);
  send(' Love the timer ');
  expect(await screen.findByText('Thanks!')).toBeTruthy();
  const [url, { body }] = fetch.mock.calls[0];
  expect(url).toBe('https://script.example/exec');
  expect(Object.keys(JSON.parse(body))).toEqual(['message', 'version']);
  expect(JSON.parse(body).message).toBe('Love the timer');
});

it('keeps the words when it can’t be sent, and refuses an ID number', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  fetch.mockResolvedValueOnce({ json: () => Promise.reject(new Error('html')) });
  render(<Feedback onClose={vi.fn()} />);
  send('It froze');
  expect((await screen.findByRole('alert')).textContent).toBe('Couldn’t send it. Try again.');
  expect(box().value).toBe('It froze');
  send('SSN 123-45-6789');
  expect(screen.getByRole('alert').textContent).toMatch(/Social Security/);
  expect(fetch).toHaveBeenCalledTimes(1);
  quiet.mockRestore();
});

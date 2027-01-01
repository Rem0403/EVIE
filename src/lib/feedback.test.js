import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

it('only links to a Google Form', async () => {
  const links = {
    'https://docs.google.com/forms/d/e/abc/viewform': true, 'https://forms.gle/abc': true,
    '': false, 'https://docs.google.com.evil.example/forms/': false, 'javascript:alert(1)': false, 'http://forms.gle/abc': false,
  };
  for (const [url, ok] of Object.entries(links)) {
    vi.resetModules();
    vi.stubEnv('VITE_FEEDBACK_FORM_URL', url);
    const { feedbackForm } = await import('./feedback.js');
    expect(feedbackForm(), url).toBe(ok ? url : '');
  }
});

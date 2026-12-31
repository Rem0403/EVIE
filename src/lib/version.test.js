// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { BUILD_TIME, hasUpdate, versionText } from './version.js';

afterEach(() => { vi.unstubAllGlobals(); document.head.innerHTML = ''; });

it('says when this copy of the app was built, in the phone’s local time', () => {
  expect(versionText(new Date(2026, 11, 12, 16, 10).toISOString())).toBe('Version: built Dec 12, 4:10 PM');
  expect(versionText(new Date(2027, 0, 3, 9, 5).toISOString())).toBe('Version: built Jan 3, 9:05 AM');
});

it('gets the build time stamped in by the build', () => {
  expect(Number.isNaN(Date.parse(BUILD_TIME))).toBe(false);
});

it('sees a newer version by the name of the page’s main script', async () => {
  const site = (html, ok = true) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, text: async () => html }));
  const page = (name) => `<script type="module" crossorigin src="/assets/index-${name}.js"></script>`;
  site(page('New_2'));
  expect(await hasUpdate()).toBe(false); // the dev server has no built script
  const script = document.createElement('script');
  script.type = 'text/plain'; // so jsdom leaves it alone
  script.setAttribute('src', '/assets/index-Old-1.js');
  document.head.append(script);
  expect(await hasUpdate()).toBe(true);
  expect(fetch).toHaveBeenCalledWith('/', { cache: 'no-store' });
  site(page('Old-1'));
  expect(await hasUpdate()).toBe(false);
  site(page('New_2'), false);
  expect(await hasUpdate()).toBe(false);
  site('<h1>Sign in to the Wi-Fi</h1>');
  expect(await hasUpdate()).toBe(false);
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  expect(await hasUpdate()).toBe(false);
});

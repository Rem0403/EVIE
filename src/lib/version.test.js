import { expect, it } from 'vitest';
import { BUILD_TIME, versionText } from './version.js';

it('says when this copy of the app was built, in the phone’s local time', () => {
  expect(versionText(new Date(2026, 11, 12, 16, 10).toISOString())).toBe('Version: built Dec 12, 4:10 PM');
  expect(versionText(new Date(2027, 0, 3, 9, 5).toISOString())).toBe('Version: built Jan 3, 9:05 AM');
});

it('gets the build time stamped in by the build', () => {
  expect(Number.isNaN(Date.parse(BUILD_TIME))).toBe(false);
});

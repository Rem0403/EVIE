// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { PAGE_SWITCH_MS, usePageSwitch } from './usePageSwitch.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); });

const start = (screen) => renderHook(({ s }) => usePageSwitch(s), { initialProps: { s: screen } });
const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); });

it('shows the page straight away when the app opens', () => {
  expect(start({ name: 'timeline' }).result.current).toBe(false);
});

it('is switching briefly after a page change, then settles', () => {
  const { result, rerender } = start({ name: 'timeline' });
  rerender({ s: { name: 'goals' } });
  expect(result.current).toBe(true);
  wait(PAGE_SWITCH_MS - 1);
  expect(result.current).toBe(true);
  wait(1);
  expect(result.current).toBe(false);
});

it.each(['seizure', 'emergency'])('never holds back %s, then switches normally afterwards', (name) => {
  const { result, rerender } = start({ name: 'timeline' });
  rerender({ s: { name } });
  expect(result.current).toBe(false);
  rerender({ s: { name: 'timeline' } });
  expect(result.current).toBe(true);
});

it('opens the seizure timer at once even in the middle of another switch', () => {
  const { result, rerender } = start({ name: 'timeline' });
  rerender({ s: { name: 'goals' } });
  rerender({ s: { name: 'seizure' } });
  expect(result.current).toBe(false);
  wait(PAGE_SWITCH_MS);
  expect(result.current).toBe(false);
});

it('skips an instant screen, and changes within a page', () => {
  const { result, rerender } = start({ name: 'help' });
  rerender({ s: { name: 'timeline', instant: true } });
  expect(result.current).toBe(false);
  rerender({ s: { name: 'summary', days: 30 } });
  wait(PAGE_SWITCH_MS);
  rerender({ s: { name: 'summary', days: 90 } });
  expect(result.current).toBe(false);
});

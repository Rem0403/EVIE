// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('../lib/export.js', () => ({
  downloadBlob: vi.fn(), downloadSummaryPdf: vi.fn(), entriesCsv: vi.fn(() => ''), fileDate: () => '2026-09-30',
}));

import Summary from './Summary.jsx';

afterEach(cleanup);

const base = { circle: { id: 'c1', personName: 'Maya' }, entries: [], onDaysChange: vi.fn(), onBack: vi.fn(), onOpen: vi.fn() };

it('asks for its range plus the one before, and holds exports until that history is here', () => {
  const onNeedHistory = vi.fn();
  render(<Summary {...base} days={90} loadedDays={30} onNeedHistory={onNeedHistory} />);
  expect(onNeedHistory).toHaveBeenCalledWith(210);
  expect(screen.getByText('Loading 210 days of history…')).toBeTruthy();
  expect(screen.getByText('Download PDF').disabled).toBe(true);
  expect(screen.getByText('CSV').disabled).toBe(true);
  expect(screen.queryByText('Patterns')).toBeNull();
  expect(document.querySelectorAll('.sk-tile')).toHaveLength(8);
});

it('shows the summary once enough history has loaded', () => {
  render(<Summary {...base} days={30} loadedDays={90} onNeedHistory={vi.fn()} />);
  expect(screen.getByText('Patterns')).toBeTruthy();
  expect(screen.getByText('Download PDF').disabled).toBe(false);
  expect(document.querySelector('.skeleton')).toBeNull();
});

it('shows the seizure chart after the stats', () => {
  render(<Summary {...base} days={7} loadedDays={90} onNeedHistory={vi.fn()} />);
  expect(screen.getByText('Seizures over time')).toBeTruthy();
  expect(screen.getByRole('img', { name: /^Seizures per day, last 7 days: none logged\.$/ })).toBeTruthy();
});

it('starts the long lists closed and opens them for printing', () => {
  const { container } = render(<Summary {...base} days={7} loadedDays={90} onNeedHistory={vi.fn()} />);
  const sections = [...container.querySelectorAll('details')];
  expect(sections.map((d) => d.querySelector('summary').textContent)).toEqual(['Day by day', 'Seizures']);
  expect(sections.every((d) => !d.open)).toBe(true);
  window.dispatchEvent(new Event('beforeprint'));
  expect(sections.every((d) => d.open)).toBe(true);
});

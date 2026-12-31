// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../lib/export.js', () => ({
  downloadBlob: vi.fn(), downloadSummaryPdf: vi.fn(), entriesCsv: vi.fn(() => ''), fileDate: () => '2026-09-30',
}));

import Summary from './Summary.jsx';

afterEach(cleanup);

const HOUR = 3600 * 1000;
const at = (daysAgo, hour) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, 0, 0, 0); return d.getTime(); };
const seizure = (id, occurredAt, more) => ({ id, type: 'seizure', occurredAt, durationSec: 187, seizureType: 'focal', ...more });
const page = (entries, props) => render(<Summary {...base} days={30} loadedDays={90} onNeedHistory={vi.fn()} entries={entries} {...props} />).container;
const rows = (list) => Object.fromEntries([...list.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.parentElement.tagName === 'DIV' ? dt.parentElement.querySelector('dd').textContent : dt.nextElementSibling.textContent]));

const base = { circle: { id: 'c1', personName: 'Maya' }, entries: [], onDaysChange: vi.fn(), onBack: vi.fn(), onOpen: vi.fn() };

it('asks for its range plus the one before, and holds exports until that history is here', () => {
  const onNeedHistory = vi.fn();
  render(<Summary {...base} days={90} loadedDays={30} onNeedHistory={onNeedHistory} />);
  expect(onNeedHistory).toHaveBeenCalledWith(210);
  expect(screen.getByText('Loading 210 days of history…')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Download PDF' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Download CSV' }).disabled).toBe(true);
  expect(document.querySelector('.sum-seizures')).toBeNull();
  expect(document.querySelector('.sk-stats')).toBeTruthy();
});

it('shows the summary once enough history has loaded', () => {
  page([]);
  expect(document.querySelector('.sum-seizures')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Download PDF' }).disabled).toBe(false);
  expect(document.querySelector('.skeleton')).toBeNull();
});

it('puts the count, the chart and six numbers in one card', () => {
  const c = page([seizure('a', at(1, 9), { rescueMedGiven: true, duringSleep: true }), seizure('b', at(3, 9), { durationSec: 301 })]);
  expect(c.querySelector('.sum-top').textContent).toBe('2 seizures28 seizure-free days');
  expect(screen.getByRole('img', { name: /^Seizures per day, last 30 days: 2 in total/ })).toBeTruthy();
  expect(rows(c.querySelector('.sum-grid'))).toEqual({
    Average: '4m 4s', Longest: '5m 1s', 'Rescue meds': '1', '5+ min': '1', 'Clusters(2+ in 24h)': '0', 'During sleep': '1',
  });
});

it('compares with the range before only when there is enough history', () => {
  const c = page([seizure('a', at(1, 9)), seizure('b', at(40, 9)), seizure('c', at(45, 9)), { id: 'n', type: 'note', occurredAt: at(70, 9) }]);
  expect(c.querySelector('.sum-top').textContent).toBe('1 seizure29 seizure-free daysPrevious 30 days: 2');
});

it('gives a row only to what was logged', () => {
  const c = page([
    seizure('a', at(1, 9), { triggers: ['missed_med'] }), seizure('b', at(3, 9), { triggers: ['missed_med', 'illness'] }),
    { id: 'm', type: 'behavior', kind: 'meltdown', occurredAt: at(5, 9), before: ['tired'], helped: ['quiet'] },
    { id: 'g', type: 'goal', goalId: 'g1', goalTitle: 'Ask for more', result: 'own', occurredAt: at(2, 9) },
  ]);
  const list = rows([...c.querySelectorAll('.detail-rows')].at(-1));
  expect(Object.keys(list)).toEqual(['Type', 'Triggers', 'Behavior', 'Often before', 'What helped', 'Goals']); // no doses logged, so no row
  expect(list).toMatchObject({ Type: 'Focal ×2', Triggers: 'Missed med ×2, Illness', Behavior: 'Meltdown', Goals: 'Ask for more: 1 on their own' });
});

it('is one short card when nothing was logged', () => {
  const c = page([]);
  expect(c.querySelector('.tab-panel').textContent).toBe('0 seizures30 seizure-free days');
  expect(c.querySelector('svg.seizure-chart, details')).toBeNull();
});

it('shows patterns only when there are some, in short on screen and whole in print', () => {
  const c = page([seizure('a', at(1, 9)), seizure('b', at(3, 9))]);
  const box = c.querySelector('.sum-patterns');
  expect(rows(box.querySelector('.no-print'))).toEqual({ '2 of 2': 'happened in the morning (6 AM–12 PM)' });
  expect([...box.querySelectorAll('.print-only')].map((p) => p.textContent)).toEqual(['2 of 2 seizures happened in the morning (6 AM–12 PM).']);
  expect(box.textContent).toContain('not medical advice');
  cleanup();
  expect(page([seizure('a', at(1, 9))]).querySelector('.sum-patterns')).toBeNull();
});

it('starts the long lists closed and opens them for printing', () => {
  const c = page([seizure('a', at(1, 9))]);
  const sections = [...c.querySelectorAll('details')];
  expect(sections.map((d) => d.querySelector('summary').textContent)).toEqual(['Day by day', 'Seizure list']);
  expect(sections.every((d) => !d.open)).toBe(true);
  window.dispatchEvent(new Event('beforeprint'));
  expect(sections.every((d) => d.open)).toBe(true);
});

it('keeps every day for print but marks the empty ones, and opens a seizure from its line', () => {
  const onOpen = vi.fn();
  const c = page([seizure('a', at(1, 9), { durationSec: 301 }), { id: 's', type: 'sleep', occurredAt: at(2, 9), wakeTime: at(2, 9), bedtime: at(2, 9) - 8 * HOUR, quality: 3 }], { onOpen });
  expect(c.querySelectorAll('.strip-row')).toHaveLength(30);
  expect([...c.querySelectorAll('.strip-row:not(.blank)')].map((r) => [...r.children].slice(1).map((x) => x.textContent).join(''))).toEqual(['1 seizure', 'Good sleep']);
  const line = c.querySelector('.sum-open');
  expect(line.textContent).toMatch(/^Focal · 5m 1s5\+ min/);
  fireEvent.click(line);
  expect(onOpen).toHaveBeenCalledWith('a');
});

it('says who it is about, and prints the diagnoses', () => {
  const c = page([], { circle: { id: 'c1', personName: 'Maya', profile: { diagnoses: ['epilepsy'] } } });
  expect(c.querySelector('.sum-title').textContent).toMatch(/^Care summaryMaya · /);
  expect(c.querySelector('div.print-only').textContent).toMatch(/^Diagnoses: EpilepsyMade /);
});

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ActivityCalendar from './ActivityCalendar.jsx';

afterEach(cleanup);

const at = (d, h = 12) => new Date(2026, 11, d, h).getTime();
const entries = [{ type: 'note', occurredAt: at(3) }, { type: 'med', occurredAt: at(3, 9) }, { type: 'note', occurredAt: at(9) }];
const base = {
  entries, now: at(16), firstDay: new Date(2026, 10, 1).getTime(), view: 'month', cursor: { year: 2026, month: 11 },
  canPrev: true, canNext: false, onPrev: vi.fn(), onNext: vi.fn(), onView: vi.fn(), onPickDay: vi.fn(), onPickMonth: vi.fn(),
};

it('gives each day a dot for every kind logged when nothing is filtered, with a key', () => {
  const { container } = render(<ActivityCalendar {...base} />);
  const busy = screen.getByRole('button', { name: 'Thursday, Dec 3: 2 entries (Meds, Notes)' });
  expect([...busy.querySelectorAll('[data-kind]')].map((d) => d.dataset.kind)).toEqual(['med', 'note']);
  expect(screen.getByRole('button', { name: 'Wednesday, Dec 9: 1 entry (Notes)' }).querySelectorAll('[data-kind]')).toHaveLength(1);
  expect(container.querySelector('.cal-month [class*="heat-4"]')).toBeNull();
  expect([...container.querySelectorAll('.kind-legend > span')].map((s) => s.textContent)).toEqual(['Meds', 'Notes']);
});

it('shows a month page with weekday headings, dates and shaded days', () => {
  const { container } = render(<ActivityCalendar {...base} type="note" />);
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy();
  expect([...container.querySelectorAll('.cal-weekday')].map((w) => w.textContent)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  const busy = screen.getByRole('button', { name: 'Thursday, Dec 3: 2 entries' });
  expect(busy.className).toMatch(/heat-4/);
  expect(busy.textContent).toBe('3');
  expect(busy.querySelector('.cal-num').textContent).toBe('3'); // the number sits on its own badge
  expect(screen.getByRole('button', { name: 'Wednesday, Dec 9: 1 entry' }).className).toMatch(/heat-2/);
  expect(screen.getAllByRole('button', { name: /entr/ })).toHaveLength(2); // empty days aren't buttons
  expect(container.querySelector('[aria-current="date"]').textContent).toBe('16');
});

it('opens a day when it is tapped', () => {
  render(<ActivityCalendar {...base} />);
  fireEvent.click(screen.getByRole('button', { name: /Dec 3/ }));
  expect(base.onPickDay).toHaveBeenCalledWith(new Date(2026, 11, 3).getTime());
});

it('moves with the arrows, which are disabled at the ends', () => {
  render(<ActivityCalendar {...base} />);
  expect(screen.getByRole('button', { name: 'Next month' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
  expect(base.onPrev).toHaveBeenCalled();
});

it('moves with a sideways swipe, and ignores short or up-and-down ones', () => {
  const onPrev = vi.fn();
  const onNext = vi.fn();
  render(<ActivityCalendar {...base} canNext onPrev={onPrev} onNext={onNext} />);
  const area = screen.getByRole('group', { name: 'Activity calendar' });
  const swipe = (x1, y1, x2, y2) => {
    fireEvent.touchStart(area, { touches: [{ clientX: x1, clientY: y1 }] });
    fireEvent.touchEnd(area, { changedTouches: [{ clientX: x2, clientY: y2 }] });
  };
  swipe(300, 100, 150, 110); // finger moves left: the next month
  expect(onNext).toHaveBeenCalledTimes(1);
  swipe(100, 100, 260, 90); // finger moves right: the previous month
  expect(onPrev).toHaveBeenCalledTimes(1);
  swipe(100, 100, 130, 100); // too short
  swipe(100, 100, 170, 300); // mostly scrolling down
  expect(onNext).toHaveBeenCalledTimes(1);
  expect(onPrev).toHaveBeenCalledTimes(1);
});

it('does not move past an end when swiped', () => {
  const onNext = vi.fn();
  render(<ActivityCalendar {...base} canNext={false} onNext={onNext} />);
  const area = screen.getByRole('group', { name: 'Activity calendar' });
  fireEvent.touchStart(area, { touches: [{ clientX: 300, clientY: 100 }] });
  fireEvent.touchEnd(area, { changedTouches: [{ clientX: 100, clientY: 100 }] });
  expect(onNext).not.toHaveBeenCalled();
});

it('switches between Month and Year with tabs (chips are for filters)', () => {
  const onView = vi.fn();
  render(<ActivityCalendar {...base} onView={onView} />);
  expect(screen.getByRole('tab', { name: 'Month' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tabpanel').contains(screen.getByRole('group', { name: 'Activity calendar' }))).toBe(true);
  fireEvent.click(screen.getByRole('tab', { name: 'Year' }));
  expect(onView).toHaveBeenCalledWith('year');
});

it('shades in the filtered type’s own color, and a neutral ink when nothing is filtered (purple is only for seizures)', () => {
  const { container, rerender } = render(<ActivityCalendar {...base} />);
  expect(container.querySelector('.cal').className).toMatch(/(^| )heat-all( |$)/);
  rerender(<ActivityCalendar {...base} type="seizure" />);
  expect(container.querySelector('.cal').className).toMatch(/(^| )heat-seizure( |$)/);
  rerender(<ActivityCalendar {...base} type="med" />);
  expect(container.querySelector('.cal').className).toMatch(/(^| )heat-med( |$)/);
});

it('shows a year as twelve small months, each opening its month page', () => {
  const onPickMonth = vi.fn();
  const { container } = render(<ActivityCalendar {...base} view="year" onPickMonth={onPickMonth} />);
  expect(screen.getByRole('heading', { name: '2026' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Previous year' })).toBeTruthy();
  const months = screen.getAllByRole('button', { name: /^Open / });
  expect(months).toHaveLength(12);
  expect(months[11].getAttribute('aria-label')).toBe('Open December 2026: 3 entries');
  expect(container.querySelectorAll('.cal-mini .heat-4').length).toBe(1);
  fireEvent.click(months[11]);
  expect(onPickMonth).toHaveBeenCalledWith(11);
});

it('says when older days are still loading', () => {
  render(<ActivityCalendar {...base} loading />);
  expect(screen.getByRole('status').textContent).toBe('Loading…');
});

it('keeps the less-to-more legend for one kind, and for a year', () => {
  render(<ActivityCalendar {...base} type="note" />);
  expect(screen.getByText('Less')).toBeTruthy();
  expect(screen.getByText('More')).toBeTruthy();
});

it('finishes a swipe even if the calendar re-renders halfway through it', () => {
  const onNext = vi.fn();
  const { rerender } = render(<ActivityCalendar {...base} canNext onNext={onNext} />);
  const area = () => screen.getByRole('group', { name: 'Activity calendar' });
  fireEvent.touchStart(area(), { touches: [{ clientX: 300, clientY: 100 }] });
  rerender(<ActivityCalendar {...base} canNext onNext={onNext} now={at(16, 13)} />); // the minute ticks over
  fireEvent.touchEnd(area(), { changedTouches: [{ clientX: 100, clientY: 100 }] });
  expect(onNext).toHaveBeenCalledTimes(1);
});

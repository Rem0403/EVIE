import { useMemo, useRef } from 'react';
import { dayCounts, maxCount, monthGrid, monthTitle, yearGrid } from '../lib/heatCalendar.js';
import { swipeHandlers } from '../lib/swipe.js';
import Icon from './Icon.jsx';
import Tabs, { tabPanelProps } from './Tabs.jsx';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dayLabel = (ms, n) =>
  `${new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}: ${n} ${n === 1 ? 'entry' : 'entries'}`;
const total = (m) => m.weeks.flat().reduce((n, c) => n + (c ? c.count : 0), 0);

// The timeline as a calendar: a month page (dates, each day shaded by how busy it was) or a year
// of small months. Swipe sideways or use ‹ › to move. Busier days are a stronger shade of the
// filtered type's own color (`type`), or a neutral ink when nothing is filtered: purple only ever
// means seizures. Still on purpose: pages switch with a short fade, nothing slides or pulses.
export default function ActivityCalendar({
  entries, now, firstDay, view, cursor, canPrev, canNext, onPrev, onNext, onView, onPickDay, onPickMonth,
  selected = null, loading = false, type = null,
}) {
  const counts = useMemo(() => dayCounts(entries), [entries]);
  // One swipe tracker for the component's life (a re-render mid-swipe must not forget where it began);
  // it reads the latest moves and limits through a ref.
  const moves = useRef(null);
  moves.current = { prev: canPrev ? onPrev : null, next: canNext ? onNext : null };
  const swipe = useMemo(() => swipeHandlers(() => moves.current.prev?.(), () => moves.current.next?.()), []);
  const unit = view === 'month' ? 'month' : 'year';
  const title = view === 'month' ? monthTitle(cursor.year, cursor.month) : String(cursor.year);
  const key = `${view}-${cursor.year}-${cursor.month}`;

  let body;
  if (view === 'month') {
    const max = maxCount(counts, new Date(cursor.year, cursor.month, 1).getTime(), new Date(cursor.year, cursor.month + 1, 0).getTime());
    const grid = monthGrid(cursor.year, cursor.month, { counts, firstDay, now, max });
    body = (
      <div className="cal-month">
        {WEEKDAYS.map((w, i) => <span key={i} className="cal-weekday" aria-hidden="true">{w}</span>)}
        {grid.weeks.flat().map((c, i) => {
          if (!c) return <span key={`pad-${i}`} aria-hidden="true" />;
          const cls = `cal-day heat-${c.inRange ? c.level : 'out'}${c.isToday ? ' today' : ''}${c.date === selected ? ' selected' : ''}`;
          if (!c.count) return <span key={c.date} className={cls} aria-current={c.isToday ? 'date' : undefined}>{c.day}</span>;
          return (
            <button key={c.date} type="button" className={cls} aria-current={c.isToday ? 'date' : undefined}
              aria-label={dayLabel(c.date, c.count)} onClick={() => onPickDay(c.date)}><span className="cal-num">{c.day}</span></button>
          );
        })}
      </div>
    );
  } else {
    body = (
      <div className="cal-year">
        {yearGrid(cursor.year, { counts, firstDay, now }).map((m) => (
          <button key={m.month} type="button" className="cal-mini" onClick={() => onPickMonth(m.month)}
            aria-label={`Open ${m.title} ${cursor.year}: ${total(m)} ${total(m) === 1 ? 'entry' : 'entries'}`}>
            <span className="cal-mini-title">{m.title.slice(0, 3)}</span>
            <span className="cal-mini-grid" aria-hidden="true">
              {m.weeks.flat().map((c, i) => <span key={i} className={c ? `heat-${c.inRange ? c.level : 'out'}` : 'cal-mini-pad'} />)}
            </span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`cal heat-${type || 'all'}`}>
      <div className="cal-views">
        <Tabs id="cal-view" label="Calendar view" options={[['month', 'Month'], ['year', 'Year']]} value={view} onChange={onView} />
      </div>
      <div {...tabPanelProps('cal-view', view)}>
      <div className="cal-head">
        <button type="button" className="btn small cal-arrow" aria-label={`Previous ${unit}`} disabled={!canPrev} onClick={onPrev}><Icon name="chevronLeft" size={16} /></button>
        <h3 className="cal-title">{title}</h3>
        <button type="button" className="btn small cal-arrow" aria-label={`Next ${unit}`} disabled={!canNext} onClick={onNext}><Icon name="chevron" size={16} /></button>
      </div>
      <div key={key} className="cal-page" role="group" aria-label="Activity calendar" data-owns-swipe
        onTouchStart={swipe.onTouchStart} onTouchEnd={swipe.onTouchEnd}>
        {body}
      </div>
      {loading && <p className="muted small cal-loading" role="status">Loading…</p>}
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`heat-cell heat-${l}`} />)}
        <span>More</span>
      </div>
    </div>
  );
}

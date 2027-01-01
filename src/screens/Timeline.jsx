import { useEffect, useMemo, useState } from 'react';
import { missingEmergencyInfo } from '../lib/careplan.js';
import Skeleton from '../components/Skeleton.jsx';
import PickMenu from '../components/PickMenu.jsx';
import ActivityCalendar from '../components/ActivityCalendar.jsx';
import DayModal from '../components/DayModal.jsx';
import TodayMeds from '../components/TodayMeds.jsx';
import Handoff from '../components/Handoff.jsx';
import FollowUps from '../components/FollowUps.jsx';
import Tour from '../components/Tour.jsx';
import Icon from '../components/Icon.jsx';
import Avatar from '../components/Avatar.jsx';
import { CircleIcon } from '../components/CircleIconPicker.jsx';
import { circleIconOf } from '../lib/circleIcon.js';
import { dayLabel, formatTime, groupByDay, labelOf, SLEEP_QUALITY, startOfDay } from '../lib/format.js';
import { lastSleep, recentSeizures } from '../lib/home.js';
import SinceCard from '../components/SinceCard.jsx';
import { sinceLastLooked } from '../lib/sinceLastLooked.js';
import { scrollToId } from '../lib/scroll.js';
import { HISTORY_STEPS, nextHistoryStep } from '../lib/summary.js';
import { ENTRY_KINDS, firstLoadedDay, historyFor, kindOf, neighborDays } from '../lib/heatCalendar.js';

const hoursAndMinutes = (min) => `${Math.floor(min / 60)}h ${min % 60}m`;
// Breaks between the day and the time, never inside either.
const whenShort = (ms, now) => [dayLabel(ms, now), formatTime(ms)].map((part) => part.replaceAll(' ', '\u00a0')).join(', ');

// A number at a glance. Tapping it shows those entries in the timeline; its + logs one.
function Tile({ kind, label, value, sub, onOpen, addLabel, onAdd }) {
  return (
    <div className="tile-box">
      <button className={`tile tint-${kind}`} onClick={onOpen}>
        <span className="tile-label">{label}</span>
        <span className="tile-value">{value}</span>
        <span className="tile-sub">{sub}</span>
      </button>
      {onAdd && <button className="tile-add" data-kind={kind} aria-label={addLabel} onClick={onAdd}><Icon name="plus" size={14} /></button>}
    </div>
  );
}

// Home: two stat tiles, then cards sized by what needs doing now, then the shared timeline.
// Navigation (Seizure, Log, More…) is the floating AppNav, shown on every screen.
export default function Timeline({
  circle, me, entries, resources = [], loading = false, historyDays, onShowOlder,
  medPhotos, onOpen, onCarePlan, onMeds, onOpenResource, onEmergency, onSchedule, onReminders, onSupport, visit, onVisitDone, onInvite, photo = '', onProfile, onCircleIcon,
  onLogSleep, onPastSeizure, askTour = false, onTourAsked,
}) {
  const [kinds, setKinds] = useState([]); // which kinds to show; none picked shows everything
  // Re-render each minute so doses turn "Due", and handoffs end, while the app sits open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const missing = missingEmergencyInfo(circle);
  const empty = !loading && entries.length === 0;
  const hasHandoff = !loading && (!empty || circle.schedule?.length > 0);

  const seizures = recentSeizures(entries, now);
  const sleep = lastSleep(entries, now);
  const shown = useMemo(() => (kinds.length ? entries.filter((e) => kinds.includes(kindOf(e.type))) : entries), [entries, kinds]);
  const groups = useMemo(() => groupByDay(shown), [shown]);
  // Only the last `historyDays` days are loaded. Offer older ones when the circle is older than that.
  const createdAt = circle.createdAt?.toMillis ? circle.createdAt.toMillis() : circle.createdAt;
  const next = historyDays ? nextHistoryStep(historyDays) : null;
  const olderExists = !!historyDays && (!createdAt || createdAt < now - historyDays * 24 * 3600 * 1000);

  // The timeline is the activity calendar (a month page, or a year of small months); tapping a day
  // opens its entries in a modal. Browsing back loads older history as needed, up to two years.
  const [openDay, setOpenDay] = useState(null);
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => ({ year: new Date(now).getFullYear(), month: new Date(now).getMonth() }));
  const dayOpen = groups.find((g) => g.key === openDay);
  const firstDay = historyDays ? firstLoadedDay(now, historyDays, createdAt, entries) : startOfDay(Math.min(...entries.map((e) => e.occurredAt)));

  const today = new Date(now);
  const maxBack = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (HISTORY_STEPS[HISTORY_STEPS.length - 1] - 1)).getTime();
  const oldestKnown = createdAt ? Math.min(createdAt, ...entries.map((e) => e.occurredAt)) : maxBack;
  const earliest = Math.max(startOfDay(oldestKnown), maxBack); // the circle's first day, within the two years EVIE loads
  const periodStart = view === 'month' ? new Date(cursor.year, cursor.month, 1).getTime() : new Date(cursor.year, 0, 1).getTime();
  const canPrev = periodStart > maxBack; // even past the circle's first day: an arrow that does nothing looks broken
  const canNext = view === 'month'
    ? cursor.year < today.getFullYear() || (cursor.year === today.getFullYear() && cursor.month < today.getMonth())
    : cursor.year < today.getFullYear();
  const needed = historyFor(now, Math.max(periodStart, earliest));
  const loadingOlder = !!historyDays && olderExists && needed > historyDays;
  useEffect(() => {
    if (loadingOlder) onShowOlder(needed);
  }, [loadingOlder, needed]);

  const step = (by) => setCursor(({ year, month }) => (view === 'year'
    ? { year: year + by, month }
    : { year: year + Math.floor((month + by) / 12), month: (month + by + 12) % 12 }));
  function openOn(key) {
    setOpenDay(key);
    const d = new Date(key);
    if (view === 'month') setCursor({ year: d.getFullYear(), month: d.getMonth() }); // the page behind follows the modal
  }
  const { older, newer } = dayOpen ? neighborDays(groups.map((g) => g.key), dayOpen.key) : {};

  // What others logged since your last visit on this phone; App forgets it on Got it.
  const sinceLines = !loading && visit ? sinceLastLooked(entries, resources, visit.since, me.uid, visit.until) : null;

  // Tapping a stat tile shows those entries in the timeline below.
  function showType(type) {
    setKinds([type]);
    scrollToId('timeline');
  }

  return (
    <>
      <header className="brand-row">
        {/* The circle's icon; tapping it changes it. Circles from before icons show the EVIE mark until one is chosen. */}
        {onCircleIcon ? (
          <button className="circle-icon-btn" onClick={onCircleIcon}
            aria-label={circleIconOf(circle) ? 'Change circle icon' : 'Choose a circle icon'}>
            {circleIconOf(circle)
              ? <CircleIcon icon={circleIconOf(circle)} size={40} />
              : <span className="logo-mark"><Icon name="seizure" size={22} /></span>}
          </button>
        ) : (
          <span className="logo-mark" aria-hidden="true"><Icon name="seizure" size={22} /></span>
        )}
        <button className="btn small schedule-btn" onClick={onSchedule} aria-label="Schedule"><Icon name="calendar" size={18} /><span className="hide-narrow">Schedule</span></button>
        {onProfile && (
          <button className="avatar-btn" onClick={onProfile} aria-label="Your profile"><Avatar name={me.name} photo={photo} size={40} /></button>
        )}
        <Tour ask={askTour} onAsked={onTourAsked} />
      </header>
      <div className="title-row">
        <h1 className="page-title">{circle.personName}’s day</h1>
        <button className="btn small" onClick={onInvite}><Icon name="users" size={18} />Add a caregiver</button>
      </div>

      <div className="bento">
        {sinceLines && (
          <SinceCard lines={sinceLines} onFilter={showType} onSupport={onSupport} onDone={onVisitDone} />
        )}
        {/* Where the stat tiles, Medications and Who's with will be, so Emergency info doesn't jump
            down when they arrive. The timeline's placeholder below announces the wait. */}
        {loading && (
          <>
            <Skeleton kind="tile" count={2} />
            <Skeleton kind="card" count={2} />
          </>
        )}
        {!loading && (
          <>
            <Tile kind="seizure" label="Seizures this week" value={seizures.count} onOpen={() => showType('seizure')}
              sub={seizures.last ? `Last: ${whenShort(seizures.last.occurredAt, now)}` : 'None logged'}
              addLabel="Log a past seizure" onAdd={onPastSeizure} />
            <Tile kind="sleep" label="Sleep last night" value={sleep ? hoursAndMinutes(sleep.minutes) : '—'} onOpen={() => showType('sleep')}
              sub={sleep?.entry.quality ? labelOf(SLEEP_QUALITY, sleep.entry.quality) : 'Not logged'}
              addLabel="Log sleep" onAdd={onLogSleep} />
          </>
        )}
        {!loading && (
          <TodayMeds circle={circle} me={me} entries={entries} now={now} photos={medPhotos} onSetUp={onMeds} resources={resources} onReminders={onReminders} />
        )}
        {hasHandoff && (
          <Handoff circle={circle} me={me} entries={entries} now={now} />
        )}

        <button className="summary-card feature block-danger emergency-row" onClick={onEmergency}>
          <Icon name="phone" size={22} />
          <span className="emergency-text">
            <span className="feature-title">Emergency info</span>
            {missing.length > 0 && <span className="card-sub">Still to add: {missing.join(' and ')}</span>}
          </span>
          <Icon name="chevron" size={20} />
        </button>

        {!loading && <FollowUps resources={resources} now={now} onOpen={onOpenResource} />}
      </div>

      <section className="timeline-section" aria-labelledby="timeline">
        <div className="timeline-head">
          <h2 className="section-title" id="timeline" tabIndex={-1}>Timeline</h2>
          <div className="filters">
            <PickMenu title="Filter" titleHidden icon="filter" placeholder="All entries" options={ENTRY_KINDS} value={kinds} onChange={setKinds} />
          </div>
        </div>

        {loading && (
          <Skeleton kind="entry" count={3} label="Loading the timeline…" />
        )}

        {!loading && groups.length === 0 && (
          <div className="empty">
            {olderExists
              ? `Nothing ${kinds.length ? 'like that ' : ''}logged in the last ${historyDays} days.`
              : kinds.length
                ? 'Nothing like that yet.'
                : 'Nothing logged yet.'}
          </div>
        )}

        {!loading && groups.length > 0 && (
          <>
            <ActivityCalendar entries={shown} now={now} firstDay={firstDay} view={view} cursor={cursor}
              selected={dayOpen ? dayOpen.key : null} loading={loadingOlder} type={kinds.length === 1 ? kinds[0] : null}
              canPrev={canPrev} canNext={canNext} onPrev={() => step(-1)} onNext={() => step(1)}
              onView={setView} onPickDay={openOn} onPickMonth={(month) => { setCursor({ year: cursor.year, month }); setView('month'); }} />
          </>
        )}
        {dayOpen && (
          <DayModal day={dayOpen.key} entries={dayOpen.entries} onClose={() => setOpenDay(null)} onOpen={onOpen}
            onOlder={older ? () => openOn(older) : null} onNewer={newer ? () => openOn(newer) : null} />
        )}

        {!loading && olderExists && groups.length === 0 && (
          <div className="older no-print">
            <p className="muted small">Showing the last {historyDays} days.</p>
            {next && <button className="btn" onClick={() => onShowOlder(next)}>Show older entries</button>}
          </div>
        )}
      </section>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import Skeleton from '../components/Skeleton.jsx';
import ChipGroup from '../components/ChipGroup.jsx';
import ActivityCalendar from '../components/ActivityCalendar.jsx';
import DayModal from '../components/DayModal.jsx';
import TodayMeds from '../components/TodayMeds.jsx';
import Handoff from '../components/Handoff.jsx';
import FollowUps from '../components/FollowUps.jsx';
import GettingStarted from '../components/GettingStarted.jsx';
import Icon from '../components/Icon.jsx';
import Avatar from '../components/Avatar.jsx';
import { CircleIcon } from '../components/CircleIconPicker.jsx';
import { circleIconOf } from '../lib/circleIcon.js';
import { dayLabel, formatTime, groupByDay, labelOf, SLEEP_QUALITY, startOfDay } from '../lib/format.js';
import {
  gettingStarted, hideGettingStarted, isGettingStartedHidden, lastSleep, recentSeizures,
} from '../lib/home.js';
import WelcomeCard from '../components/WelcomeCard.jsx';
import SinceCard from '../components/SinceCard.jsx';
import { sinceLastLooked } from '../lib/sinceLastLooked.js';
import { remindersStale } from '../lib/googleCalendar.js';
import { hideWelcome, isWelcomeHidden, welcomeRows } from '../lib/involvement.js';
import { jumpTo, scrollToId } from '../lib/scroll.js';
import { HISTORY_STEPS, nextHistoryStep } from '../lib/summary.js';
import { firstLoadedDay, historyFor, neighborDays } from '../lib/heatCalendar.js';

// No "All" chip: nothing selected shows everything, and tapping the selected chip again clears it.
const FILTERS = [
  ['seizure', 'Seizures'],
  ['med', 'Meds'],
  ['sleep', 'Sleep'],
  ['behavior', 'Behavior'],
  ['goal', 'Goals'],
  ['note', 'Notes'],
];

const hoursAndMinutes = (min) => `${Math.floor(min / 60)}h ${min % 60}m`;
const whenShort = (ms, now) => `${dayLabel(ms, now)}, ${formatTime(ms)}`;

// Home: two stat tiles, then cards sized by what needs doing now, then the shared timeline.
// Navigation (Seizure, Log, More…) is the floating AppNav, shown on every screen.
export default function Timeline({
  circle, me, entries, resources = [], loading = false, historyDays, onShowOlder,
  onOpen, onCarePlan, onOpenResource, onEmergency, onSchedule, onReminders, onSupport, visit, onVisitDone, onInvite, photo = '', onProfile, onCircleIcon,
  involvement, onLog, onWelcomeDone,
}) {
  const [filter, setFilter] = useState(null);
  // Re-render each minute so doses turn "Due", and handoffs end, while the app sits open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const [setupHidden, setSetupHidden] = useState(() => isGettingStartedHidden(circle.id));
  const [welcomeHidden, setWelcomeHidden] = useState(() => isWelcomeHidden(circle.id));
  // Someone who joined (not whoever started the circle) is welcomed once their record has loaded
  // (involvement undefined until then, '' with no answer). One card at a time: welcome, then the checklist.
  const joined = !!circle.memberIds?.includes(me.uid) && circle.memberIds[0] !== me.uid;
  const showWelcome = !loading && joined && involvement !== undefined && !welcomeHidden;
  const steps = gettingStarted(circle, entries);
  const showSetup = !loading && !showWelcome && !setupHidden && steps.some((s) => !s.done);
  // A new circle shows the checklist instead of cards that would only say "nothing yet".
  const empty = !loading && entries.length === 0;
  const hasHandoff = !loading && (!empty || circle.schedule?.length > 0);
  const welcomeAction = (action) => {
    if (action === 'emergency') onEmergency();
    else if (action === 'log') onLog();
    else jumpTo(action === 'handoff' ? 'handoff-card' : 'timeline');
  };

  const seizures = recentSeizures(entries, now);
  const sleep = lastSleep(entries, now);
  const shown = useMemo(() => (filter ? entries.filter((e) => e.type === filter) : entries), [entries, filter]);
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
  const canPrev = periodStart > earliest;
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
    setFilter(type);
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
        <button className="btn small" onClick={onInvite} aria-label="Invite family"><Icon name="users" size={18} /><span className="hide-narrow">Invite</span></button>
        {onProfile && (
          <button className="avatar-btn" onClick={onProfile} aria-label="Your profile"><Avatar name={me.name} photo={photo} size={40} /></button>
        )}
      </header>
      <h1 className="page-title">{circle.personName}’s day</h1>

      <div className="bento">
        {sinceLines && (
          <SinceCard lines={sinceLines} onFilter={showType} onSupport={onSupport} onDone={onVisitDone} />
        )}
        {showWelcome && (
          <WelcomeCard person={circle.personName} rows={welcomeRows(involvement, circle.personName)} onAction={welcomeAction}
            canDo={(action) => action !== 'handoff' || hasHandoff}
            onDone={() => { hideWelcome(circle.id); setWelcomeHidden(true); onWelcomeDone?.(); }} />
        )}
        {showSetup && (
          <GettingStarted
            steps={steps}
            onCarePlan={onCarePlan}
            onInvite={onInvite}
            onHide={() => { hideGettingStarted(circle.id); setSetupHidden(true); }}
          />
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
            <button className="tile tint-seizure" onClick={() => showType('seizure')}>
              <span className="tile-label">Seizures this week</span>
              <span className="tile-value">{seizures.count}</span>
              <span className="tile-sub">{seizures.last ? `Last: ${whenShort(seizures.last.occurredAt, now)}` : 'None logged'}</span>
            </button>
            <button className="tile tint-sleep" onClick={() => showType('sleep')}>
              <span className="tile-label">Sleep last night</span>
              <span className="tile-value">{sleep ? hoursAndMinutes(sleep.minutes) : '—'}</span>
              <span className="tile-sub">{sleep?.entry.quality ? labelOf(SLEEP_QUALITY, sleep.entry.quality) : 'Not logged'}</span>
            </button>
          </>
        )}
        {/* Out-of-date reminders keep it on Home even with no medicines, as their alerts still come. */}
        {!loading && (circle.meds?.length > 0 || !showSetup || remindersStale(circle, resources, now)) && (
          <TodayMeds circle={circle} me={me} entries={entries} now={now} onSetUp={onCarePlan} resources={resources} onReminders={onReminders} />
        )}
        {hasHandoff && (
          <Handoff circle={circle} me={me} entries={entries} now={now} />
        )}

        <button className="summary-card feature block-danger emergency-row" onClick={onEmergency}>
          <Icon name="phone" size={22} />
          <span className="emergency-text">
            <span className="feature-title">Emergency info</span>
            <span className="card-sub">Contacts, seizure plan, allergies</span>
          </span>
          <Icon name="chevron" size={20} />
        </button>

        {!loading && <FollowUps resources={resources} now={now} onOpen={onOpenResource} />}
      </div>

      <section className="timeline-section" aria-labelledby="timeline">
        <h2 className="section-title" id="timeline" tabIndex={-1}>Timeline</h2>
        <div className="filters">
          <ChipGroup options={FILTERS} value={filter} onChange={(type) => setFilter(type === filter ? null : type)} />
        </div>

        {loading && (
          <Skeleton kind="entry" count={3} label="Loading the timeline…" />
        )}

        {!loading && groups.length === 0 && (
          <div className="empty">
            {olderExists
              ? `Nothing ${filter ? 'of this type ' : ''}logged in the last ${historyDays} days.`
              : filter
                ? 'No entries of this type yet.'
                : 'Nothing logged yet. Tap Seizure or + in the bar below to add the first entry.'}
          </div>
        )}

        {!loading && groups.length > 0 && (
          <>
            <ActivityCalendar entries={shown} now={now} firstDay={firstDay} view={view} cursor={cursor}
              selected={dayOpen ? dayOpen.key : null} loading={loadingOlder} type={filter}
              canPrev={canPrev} canNext={canNext} onPrev={() => step(-1)} onNext={() => step(1)}
              onView={setView} onPickDay={openOn} onPickMonth={(month) => { setCursor({ year: cursor.year, month }); setView('month'); }} />
            <p className="muted small heat-hint">{view === 'year' ? 'Tap a month to open it' : 'Tap a day to see its entries'}</p>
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

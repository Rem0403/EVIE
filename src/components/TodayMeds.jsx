import { useState } from 'react';
import { formatSlot, todaysDoses } from '../lib/meds.js';
import { formatTime } from '../lib/format.js';
import { deleteLogged, logDose } from '../data/planMeds.js';
import { supplyText } from '../lib/supply.js';
import { showToast } from '../lib/toast.js';
import Icon from './Icon.jsx';
import MedPhoto from './MedPhoto.jsx';
import { remindersStale } from '../lib/googleCalendar.js';

// Today's scheduled doses. Once someone logs a dose, everyone sees who gave it, which stops
// double doses and "did anyone give it?" between caregivers. The next dose's buttons stay on
// the card, so logging it is still one tap; the full list is one more tap.
const doseKey = ({ med, slot }) => `${med.name}@${slot}`;

// Reminders sent from this phone no longer match the schedule (they're a copy in Google Calendar).
// A stale dose reminder is a safety problem, so it shows here, where doses are, as well as on Reminders.
function StaleReminders({ onReminders, card = false }) {
  return (
    <div className={card ? 'summary-card feature stale-reminders' : 'stale-reminders card-sub'} role="status">
      <span>Your reminders are out of date</span>
      <button className="link-btn" onClick={onReminders} aria-label="Update reminders">Update</button>
    </div>
  );
}

export default function TodayMeds({ circle, me, entries, now = Date.now(), onSetUp, resources = [], onReminders, photos = {} }) {
  const [showAll, setShowAll] = useState(false);
  const stale = !!onReminders && remindersStale(circle, resources, now);

  if (!circle.meds?.length) {
    return (
      <>
      <button className="summary-card feature compact tint-med" onClick={onSetUp}>
        <span className="card-head">
          <span className="card-label"><Icon name="med" size={18} />Medications</span>
          <Icon name="chevron" size={18} />
        </span>
        <span className="card-value sm">Add the daily medication schedule</span>
      </button>
      {stale && <StaleReminders onReminders={onReminders} card />}
      </>
    );
  }

  const rows = todaysDoses(circle.meds, entries, now);
  const given = rows.filter((r) => r.state === 'given').length;
  const next = rows.find((r) => !r.entry);
  const shown = showAll ? rows : next ? [next] : [];

  function log(row, status) {
    const { med, slot, at } = row;
    const logged = logDose(circle, {
      type: 'med',
      // A missed dose is placed at its scheduled time, so patterns line up with when it was due.
      occurredAt: status === 'missed' ? Math.min(at, Date.now()) : Date.now(),
      medName: med.name,
      dose: med.dose || undefined,
      status,
      slot,
      createdBy: me.uid,
      createdByName: me.name,
    }, med);
    showToast(`${med.name} ${formatSlot(slot)} marked ${status}`, () => deleteLogged(circle, logged));
  }

  const low = circle.meds.map((med) => ({ med, text: supplyText(circle, med, now) })).filter(({ text }) => text?.low);
  const missed = rows.filter((r) => r.state === 'missed').length;
  const due = next?.state === 'due';
  // While the next dose isn't due yet, its own row says when it is; the count sits in the corner.
  const waiting = next && !due;
  const headline = !next
    ? <span className="with-icon"><Icon name="check" size={16} />{rows.length === 1 ? 'Today’s dose is logged' : `All ${rows.length} doses logged today`}</span>
    : `${formatSlot(next.slot)} ${next.med.name} is due`;

  // In the medication color. Size follows what needs doing: big with a strong outline while a dose
  // is due, one calm line otherwise.
  return (
    <section className={`summary-card feature tint-med ${due ? 'due' : 'compact'}`} aria-labelledby="today-meds-title">
      <span className="card-head">
        <span className="card-label" id="today-meds-title"><Icon name="med" size={18} />Medications</span>
        <span className="card-time">{waiting ? `${given} of ${rows.length} given` : 'Today'}</span>
      </span>
      {!waiting && <span className={due ? 'card-value' : 'card-value sm'}>{headline}</span>}
      {due && [next.med.dose, next.med.notes].some(Boolean) && (
        <span className="dose-detail">{[next.med.dose, next.med.notes].filter(Boolean).join(' · ')}</span>
      )}
      {missed > 0 && <span className="card-sub">{missed} missed today</span>}
      {low.map(({ med, text }) => (
        <span key={`${med.name} ${med.times}`} className="card-sub refill-low">{med.name}: {[text.left, text.refill].filter(Boolean).join(' · ')}</span>
      ))}
      {stale && <StaleReminders onReminders={onReminders} />}
      {shown.map((row) => {
        const { med, slot, entry, state } = row;
        return (
          <div key={doseKey(row)} className={`dose dose-${state}`}>
            <MedPhoto photo={photos[med.photoId]} name={med.name} />
            {/* When only the due dose is shown, the headline already names it. */}
            {(showAll || !due) && (
              <div className="dose-what">
                <span className="dose-time">{showAll ? '' : 'Next: '}{formatSlot(slot)}</span>
                <span>{[med.name, med.dose].filter(Boolean).join(' · ')}</span>
              </div>
            )}
            {entry ? (
              <span className="dose-status">
                {state === 'given' && <Icon name="check" size={14} />}
                {state === 'given' ? 'Given' : 'Missed'} · {entry.createdByName || 'someone'}
                {state === 'given' && ` · ${formatTime(entry.occurredAt)}`}
              </span>
            ) : (
              <div className="dose-actions">
                {state === 'due' && <span className="due-badge">Due</span>}
                <button className="btn small primary" onClick={() => log(row, 'given')}
                  aria-label={`${med.name} ${formatSlot(slot)} given`}>Given</button>
                <button className="btn small" onClick={() => log(row, 'missed')}
                  aria-label={`${med.name} ${formatSlot(slot)} missed`}>Missed</button>
              </div>
            )}
          </div>
        );
      })}
      {rows.length > 1 && (
        <button className="card-action link-btn" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
          {showAll ? 'Show less' : `All of today’s doses (${rows.length})`}<Icon name="chevron" size={16} />
        </button>
      )}
    </section>
  );
}

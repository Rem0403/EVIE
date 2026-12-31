import { useState } from 'react';
import Availability from '../components/Availability.jsx';
import ChipGroup from '../components/ChipGroup.jsx';
import { availableOn } from '../lib/availability.js';
import { formatSlot } from '../lib/meds.js';
import { cleanSchedule, EVV_NOTE, nextToday, onNow, peopleOn, shiftsOn, WEEKDAYS } from '../lib/schedule.js';
import { monthGrid } from '../lib/heatCalendar.js';
import { formatTime, startOfDay } from '../lib/format.js';
import { showToast } from '../lib/toast.js';
import { updateCircle } from '../data/circles.js';
import Icon from '../components/Icon.jsx';
import { googleAccessToken } from '../firebase.js';
import {
  calendarErrorMessage, eventsToShifts, IMPORT_SCOPES, isShiftEvent, listCalendars, listWeekEvents, SEND_SCOPES, sendSchedule,
} from '../lib/googleCalendar.js';

const blankShift = (days = []) => ({ name: '', days, start: '08:00', end: '15:00', note: '' });
const longDay = (ms) => new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
const sameShift = (a) => (b) => ['name', 'start', 'end', 'note'].every((k) => (a[k] || '') === (b[k] || '')) && a.days.join() === b.days.join();
const eventLabel = (e) => {
  const from = new Date(e.start.dateTime);
  return `${from.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(from)}–${formatTime(new Date(e.end.dateTime))} · ${e.summary || 'Untitled'}`;
};
const span = (s) => `${formatSlot(s.start)}–${formatSlot(s.end)}${s.end <= s.start ? ' (next day)' : ''}`;

// Who is scheduled to be with them: a month to look at, with each person's own color, and the shifts of the day
// you tap. Shifts repeat every week, so a change shows on every such day.
export default function Schedule({ circle, me, onBack, onReminders, now = Date.now() }) {
  const schedule = circle.schedule || [];
  const current = onNow(schedule, now);
  const next = nextToday(schedule, now);
  const [day, setDay] = useState(() => startOfDay(now));
  const [cursor, setCursor] = useState(() => new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1));
  const [rows, setRows] = useState(null); // the shifts in the form, or null when it's closed
  const [original, setOriginal] = useState(null); // the saved shift being edited; null when adding
  const [setting, setSetting] = useState(false); // on My availability
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null); // 'send' | 'import' while Google is working
  const [notice, setNotice] = useState(null); // { text, error, link }
  // Import from Google: null, then { token, calendars }, then { events, picked }. The token lives only here.
  const [importing, setImporting] = useState(null);
  const setRow = (i, patch) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const people = peopleOn(schedule);
  const who = (shift) => `who-${people.indexOf(shift.name) % 6}`;
  const month = monthGrid(cursor.getFullYear(), cursor.getMonth(), { counts: new Map(), firstDay: 0, now, max: 1 });
  function turn(by) {
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + by, 1);
    const today = new Date(now);
    setCursor(to);
    setDay(to.getFullYear() === today.getFullYear() && to.getMonth() === today.getMonth() ? startOfDay(now) : to.getTime());
  }

  function openForm(shifts, saved = null) {
    setRows(shifts.map((s) => ({ ...s, note: s.note || '', days: [...s.days] })));
    setOriginal(saved);
    setError('');
  }

  // ponytail: last save wins; add the care plan's "someone else changed it" check if two people edit schedules at once.
  const store = (shifts) => updateCircle(circle.id, { schedule: shifts }).catch((err) => console.error('schedule save failed', err));

  function save(e) {
    e.preventDefault();
    const [cleaned, err] = cleanSchedule(rows);
    if (err || !cleaned.length) {
      setError(err || 'Give each shift a name.');
      return;
    }
    const at = original ? schedule.findIndex(sameShift(original)) : -1;
    store(at < 0 ? [...schedule, ...cleaned] : schedule.flatMap((s, i) => (i === at ? cleaned : [s])));
    setRows(null);
  }

  function remove() {
    const at = schedule.findIndex(sameShift(original));
    setRows(null);
    if (at < 0) return;
    store(schedule.filter((_, i) => i !== at));
    showToast('Shift removed', () => store(schedule));
  }

  // Runs one Google step: asks for the token if needed, shows progress, and turns failures into a message.
  async function google(action, scopes, step) {
    setBusy(action);
    setNotice(null);
    try {
      const token = importing?.token || await googleAccessToken(scopes);
      if (token) await step(token);
    } catch (err) {
      console.error(`google calendar ${action}`, err?.status ?? err?.code);
      setNotice({ text: calendarErrorMessage(err, action), error: true });
    } finally {
      setBusy(null);
    }
  }

  const send = () => google('send', SEND_SCOPES, async (token) => {
    const n = await sendSchedule(token, circle);
    setNotice({ text: `Sent ${n} ${n === 1 ? 'shift' : 'shifts'} to Google Calendar.`, link: true });
  });

  const startImport = () => google('import', IMPORT_SCOPES, async (token) => {
    setImporting({ token, calendars: await listCalendars(token) });
  });

  const pickCalendar = (id) => google('import', IMPORT_SCOPES, async (token) => {
    const events = (await listWeekEvents(token, id)).filter(isShiftEvent);
    setImporting({ token, events, picked: [] });
  });

  function addImported() {
    const added = eventsToShifts(importing.events.filter((_, i) => importing.picked.includes(i)));
    setImporting(null);
    openForm(added);
  }

  if (rows) {
    return (
      <form className="stack" onSubmit={save}>
        <h1>{original ? 'Edit shift' : rows.length > 1 ? 'Add shifts' : 'Add shift'}</h1>
        {rows.map((r, i) => (
          <fieldset key={i} className="card med-edit">
            <legend className="sr-only">Shift {i + 1}</legend>
            <label>
              Who
              <input value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} maxLength={60} placeholder="e.g. Ms. Lee (caregiver)" />
            </label>
            <span className="field-label">Every</span>
            <ChipGroup className="days" options={WEEKDAYS} value={r.days} onChange={(days) => setRow(i, { days })} multi />
            <div className="shift-times">
              <label>
                From
                <input type="time" value={r.start} onChange={(e) => setRow(i, { start: e.target.value })} />
              </label>
              <label>
                To
                <input type="time" value={r.end} onChange={(e) => setRow(i, { end: e.target.value })} />
              </label>
            </div>
            <label>
              Note (optional)
              <input value={r.note} onChange={(e) => setRow(i, { note: e.target.value })} maxLength={140} placeholder="e.g. does school pickup" />
            </label>
            {rows.length > 1 && (
              <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} aria-label={`Remove ${r.name || `shift ${i + 1}`}`}
                onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>Remove shift</button>
            )}
          </fieldset>
        ))}
        {error && <p className="error">{error}</p>}
        <button className="btn primary big">Save</button>
        {original && <button type="button" className="btn danger" onClick={remove}>Remove shift</button>}
        <button type="button" className="btn ghost" onClick={() => setRows(null)}>Cancel</button>
      </form>
    );
  }

  if (setting) return <Availability circle={circle} me={me} onDone={() => setSetting(false)} />;

  const shifts = shiftsOn(schedule, day);
  const free = availableOn(circle, day);
  return (
    <section className="stack">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Caregiver schedule</h1>

      {schedule.length > 0 && (
        <section className="card on-now" aria-label="On now">
          <span className="card-label">On now</span>
          {current.map(({ shift, until }, i) => <p key={i} className="on-now-who">{shift.name}, until {formatTime(until)}</p>)}
          {next && <p className="muted">Next: {next.shift.name}, {span(next.shift)}</p>}
          {!current.length && !next && <p className="muted">No one scheduled right now.</p>}
        </section>
      )}

      <div className="cal">
        <div className="cal-head">
          <button type="button" className="btn small cal-arrow" aria-label="Previous month" onClick={() => turn(-1)}><Icon name="chevronLeft" size={16} /></button>
          <h2 className="cal-title">{month.title}</h2>
          <button type="button" className="btn small cal-arrow" aria-label="Next month" onClick={() => turn(1)}><Icon name="chevron" size={16} /></button>
        </div>
        <div className="cal-month sched-month" role="group" aria-label="Schedule calendar">
          {WEEKDAYS.map(([key, label]) => <span key={key} className="cal-weekday" aria-hidden="true">{label[0]}</span>)}
          {month.weeks.flat().map((c, i) => {
            if (!c) return <span key={`pad-${i}`} aria-hidden="true" />;
            const names = [...new Set(shiftsOn(schedule, c.date).filter((s) => !s.early).map((s) => s.shift.name))];
            return (
              <button key={c.date} type="button" className={`cal-day${c.isToday ? ' today' : ''}${c.date === day ? ' selected' : ''}`}
                aria-current={c.isToday ? 'date' : undefined} aria-pressed={c.date === day}
                aria-label={`${longDay(c.date)}: ${names.join(', ') || 'no one scheduled'}`} onClick={() => setDay(c.date)}>
                {c.day}
                <span className="sched-dots">{names.slice(0, 4).map((name) => <span key={name} className={who({ name })} />)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="stack tight sched-day" aria-labelledby="sched-day">
        <div className="spread">
          <h2 id="sched-day" aria-live="polite">{day === startOfDay(now) ? 'Today' : longDay(day)}</h2>
          <button className="btn small" onClick={() => openForm([blankShift([new Date(day).getDay()])])}>+ Add shift</button>
        </div>
        {shifts.length === 0 && <p className="muted">No one scheduled</p>}
        {shifts.map(({ shift, to, early }, i) => (
          <button key={i} type="button" className={`card sched-shift ${who(shift)}`} onClick={() => openForm([shift], shift)}>
            <span className="sched-text">
              <strong>{shift.name}</strong>
              <span>{early ? `Until ${formatTime(to)}` : span(shift)}</span>
              {shift.note && <span className="muted small">{shift.note}</span>}
            </span>
            <Icon name="chevron" size={16} />
          </button>
        ))}
        {free.length > 0 && <h3 className="avail-title">Available</h3>}
        {free.map((f) => (
          <button key={`${f.uid} ${f.start}`} type="button" className="card sched-shift sched-free" aria-label={`Add a shift for ${f.name}, ${span(f)}`}
            onClick={() => openForm([{ ...blankShift([new Date(day).getDay()]), name: f.name, start: f.start, end: f.end }])}>
            <span className="sched-text"><strong>{f.name}</strong><span>{span(f)}</span></span>
            <Icon name="plus" size={16} />
          </button>
        ))}
      </section>

      <button type="button" className="btn" onClick={() => setSetting(true)}>My availability</button>

      {!importing && (
        <div className="stack google-calendar">
          {schedule.length > 0 && (
            <button className="btn" onClick={send} disabled={!!busy}><Icon name="calendar" size={18} />{busy === 'send' ? 'Sending…' : 'Send to Google Calendar'}</button>
          )}
          <button className="btn" onClick={startImport} disabled={!!busy}>{busy === 'import' ? 'Importing…' : 'Import from Google Calendar'}</button>
          {onReminders && <button className="btn" onClick={onReminders}>Set up reminders</button>}
        </div>
      )}

      {importing?.calendars && (
        <div className="card stack">
          <span className="card-label">Import from which calendar?</span>
          {importing.calendars.map((c) => (
            <button key={c.id} className="btn" onClick={() => pickCalendar(c.id)} disabled={!!busy}>{c.summary}</button>
          ))}
          <button className="btn ghost" onClick={() => setImporting(null)}>Cancel</button>
        </div>
      )}

      {importing?.events && (
        <div className="card stack">
          <span className="card-label">Tick the care shifts from the next 7 days</span>
          {importing.events.length === 0 && <p className="muted">No timed events in the next 7 days.</p>}
          {importing.events.map((e, i) => (
            <label key={i} className="check-row">
              <input type="checkbox" checked={importing.picked.includes(i)}
                onChange={(ev) => setImporting((cur) => ({
                  ...cur, picked: ev.target.checked ? [...cur.picked, i] : cur.picked.filter((j) => j !== i),
                }))} />
              {eventLabel(e)}
            </label>
          ))}
          {importing.events.length > 0 && (
            <button className="btn primary" onClick={addImported} disabled={!importing.picked.length}>Add to schedule</button>
          )}
          <button className="btn ghost" onClick={() => setImporting(null)}>Cancel</button>
        </div>
      )}

      <div role="status">
        {notice && (
          <p className={notice.error ? 'error' : 'callout small'}>
            {notice.text}
            {notice.link && (
              <>
                {' '}
                <a href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Open Google Calendar</a>
              </>
            )}
          </p>
        )}
      </div>

      <p className="muted small" role="note">{EVV_NOTE}</p>
    </section>
  );
}

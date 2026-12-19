import { useState } from 'react';
import ChipGroup from '../components/ChipGroup.jsx';
import { formatSlot } from '../lib/meds.js';
import { cleanSchedule, EVV_NOTE, nextToday, onNow, WEEKDAYS, weekRows } from '../lib/schedule.js';
import { formatTime } from '../lib/format.js';
import { updateCircle } from '../data/circles.js';
import Icon from '../components/Icon.jsx';
import { googleAccessToken } from '../firebase.js';
import {
  calendarErrorMessage, eventsToShifts, IMPORT_SCOPES, isShiftEvent, listCalendars, listWeekEvents, SEND_SCOPES, sendSchedule,
} from '../lib/googleCalendar.js';

const blankShift = () => ({ name: '', days: [], start: '08:00', end: '15:00', note: '' });
const dayName = (day) => new Date(2026, 8, 27 + day).toLocaleDateString('en-US', { weekday: 'long' }); // Sep 27 2026 is a Sunday
const eventLabel = (e) => {
  const from = new Date(e.start.dateTime);
  return `${from.toLocaleDateString('en-US', { weekday: 'short' })} ${formatTime(from)}–${formatTime(new Date(e.end.dateTime))} · ${e.summary || 'Untitled'}`;
};
const span = (s) => `${formatSlot(s.start)}–${formatSlot(s.end)}${s.end <= s.start ? ' (next day)' : ''}`;

// Who is scheduled to be with them each week: paid caregivers, family, respite.
export default function Schedule({ circle, onBack, onReminders, now = Date.now() }) {
  const schedule = circle.schedule || [];
  const current = onNow(schedule, now);
  const next = nextToday(schedule, now);
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null); // 'send' | 'import' while Google is working
  const [notice, setNotice] = useState(null); // { text, error, link }
  // Import from Google: null, then { token, calendars }, then { events, picked }. The token lives only here.
  const [importing, setImporting] = useState(null);
  const setRow = (i, patch) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function startEditing() {
    setRows(schedule.length ? schedule.map((s) => ({ ...s, days: [...s.days] })) : [blankShift()]);
    setError('');
    setEditing(true);
  }

  function save(e) {
    e.preventDefault();
    const [cleaned, err] = cleanSchedule(rows);
    if (err) {
      setError(err);
      return;
    }
    // ponytail: last save wins; add the care plan's "someone else changed it" check if two people edit schedules at once.
    updateCircle(circle.id, { schedule: cleaned }).catch((err2) => console.error('schedule save failed', err2));
    setEditing(false);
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
    setRows([...schedule.map((s) => ({ ...s, days: [...s.days] })), ...added]);
    setImporting(null);
    setError('');
    setEditing(true);
  }

  return (
    <section className="stack">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Caregiver schedule</h1>
      <p className="callout small" role="note">{EVV_NOTE}</p>

      {!editing && (
        <>
          {schedule.length === 0 && <p className="muted">No shifts yet. Add who is with {circle.personName} and when.</p>}
          {schedule.length > 0 && (
            <>
              <section className="card on-now" aria-label="On now">
                <span className="card-label">On now</span>
                {current.map(({ shift, until }, i) => <p key={i} className="on-now-who">{shift.name}, until {formatTime(until)}</p>)}
                {next && <p className="muted">Next: {next.shift.name}, {span(next.shift)}</p>}
                {!current.length && !next && <p className="muted">No one scheduled right now.</p>}
              </section>
              <div className="day-list">
                {weekRows(schedule, new Date(now).getDay()).map((row, i) => (
                  <div key={row.day} className={`card day-card${i === 0 ? ' today' : ''}`}>
                    <h2>{i === 0 ? `Today · ${dayName(row.day)}` : dayName(row.day)}</h2>
                    {row.shifts.length === 0 && <p className="muted">No one scheduled</p>}
                    {row.shifts.map((s, j) => (
                      <div key={j} className="shift-row">
                        <strong>{span(s)}</strong>
                        <span><span className="shift-name">{s.name}</span>{s.note && <span className="muted shift-note">{s.note}</span>}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
          <button className="btn primary" onClick={startEditing}>{schedule.length ? 'Edit schedule' : 'Add shifts'}</button>

          {!importing && (
            <div className="stack google-calendar">
              {schedule.length > 0 && (
                <>
                  <button className="btn" onClick={send} disabled={!!busy}><Icon name="calendar" size={18} />{busy === 'send' ? 'Sending…' : 'Send to Google Calendar'}</button>
                  <p className="muted small">Send again after changing the schedule.</p>
                </>
              )}
              <button className="btn" onClick={startImport} disabled={!!busy}>{busy === 'import' ? 'Importing…' : 'Import from Google Calendar'}</button>
              {onReminders && (
                <p className="small muted">
                  Want alerts before shifts or doses?{' '}
                  <button className="link-btn inline" onClick={onReminders}>Set up reminders</button>
                </p>
              )}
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
        </>
      )}

      {editing && (
        <form className="stack" onSubmit={save}>
          {rows.map((r, i) => (
            <fieldset key={i} className="card med-edit">
              <legend className="sr-only">Shift {i + 1}</legend>
              <label>
                Who
                <input value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} maxLength={60} placeholder="e.g. Ms. Lee (caregiver)" />
              </label>
              <span className="field-label">Days</span>
              <ChipGroup options={WEEKDAYS} value={r.days} onChange={(days) => setRow(i, { days })} multi />
              <div className="row">
                <label style={{ flex: 1 }}>
                  From
                  <input type="time" value={r.start} onChange={(e) => setRow(i, { start: e.target.value })} />
                </label>
                <label style={{ flex: 1 }}>
                  To
                  <input type="time" value={r.end} onChange={(e) => setRow(i, { end: e.target.value })} />
                </label>
              </div>
              <label>
                Note (optional)
                <input value={r.note} onChange={(e) => setRow(i, { note: e.target.value })} maxLength={140} placeholder="e.g. does school pickup" />
              </label>
              <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }}
                aria-label={`Remove ${r.name || `shift ${i + 1}`}`}
                onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>Remove shift</button>
            </fieldset>
          ))}
          <button type="button" className="btn" onClick={() => setRows((all) => [...all, blankShift()])}>+ Add shift</button>
          {error && <p className="error">{error}</p>}
          <button className="btn primary big">Save</button>
          <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      )}
    </section>
  );
}

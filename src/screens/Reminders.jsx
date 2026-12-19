import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { googleAccessToken } from '../firebase.js';
import {
  calendarErrorMessage, removeReminders, remindersStale, savedReminders, SEND_SCOPES, sendReminders,
} from '../lib/googleCalendar.js';
import { carryPicks, defaultChoices, shiftKey } from '../lib/reminders.js';
import { formatSlot } from '../lib/meds.js';
import { WEEKDAYS } from '../lib/schedule.js';

// "Mon–Fri" for a run of three or more days in a row (Monday first), otherwise "Mon, Wed, Fri".
function daysLabel(days) {
  const order = WEEKDAYS.filter(([d]) => days.includes(d));
  const idx = order.map(([d]) => WEEKDAYS.findIndex(([w]) => w === d));
  const run = idx.length >= 3 && idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  return run ? `${order[0][1]}–${order[order.length - 1][1]}` : order.map(([, label]) => label).join(', ');
}

const anyChosen = (c) => c.meds || c.followUps || c.shifts.length > 0;

// The send messages, worded for removing.
function removeMessage(err) {
  const text = calendarErrorMessage(err, 'send');
  if (text === "Couldn't send to Google Calendar. Try again.") return 'Couldn’t remove the reminders. Try again.';
  return text.replace('Sending needs', 'Removing needs');
}

// More → Reminders: medicine times, follow-ups and picked shifts sent to a calendar in the
// person's own Google account, whose app then notifies them. No server: each send is a copy,
// so the screen (and Today's medications) says when it's out of date.
export default function Reminders({ circle, resources = [], me, involvement, onBack, onOpenSchedule }) {
  const [saved, setSaved] = useState(() => savedReminders(circle.id));
  const sent = !!saved?.fingerprint;
  // Opens on what was sent, with picked shifts carried over to the schedule as it is now.
  const carried = (c) => ({ ...c, shifts: carryPicks(c.shifts, circle.schedule) });
  const [choices, setChoices] = useState(() => (saved?.choices ? carried(saved.choices) : defaultChoices(involvement, circle.schedule, me.name)));
  const [busy, setBusy] = useState(null); // 'send' | 'remove' while Google is working
  const [notice, setNotice] = useState(null); // { text, error, link }
  const hasMeds = circle.meds?.some((m) => m.times?.some(Boolean));
  const schedule = circle.schedule || [];
  const stale = sent && remindersStale(circle, resources);

  const set = (patch) => setChoices((c) => ({ ...c, ...patch }));
  const toggleShift = (key, on) => set({ shifts: on ? [...choices.shifts, key] : choices.shifts.filter((k) => k !== key) });

  // One Google step: the token from the popup (never stored), progress, and a message either way.
  async function google(action, step) {
    setBusy(action);
    setNotice(null);
    try {
      const token = await googleAccessToken(SEND_SCOPES);
      if (token) await step(token);
    } catch (err) {
      console.error(`reminders ${action}`, err?.status ?? err?.code);
      setNotice({ text: action === 'remove' ? removeMessage(err) : calendarErrorMessage(err, 'send'), error: true });
    } finally {
      setSaved(savedReminders(circle.id));
      setBusy(null);
    }
  }

  const send = (picked = choices) => google('send', async (token) => {
    // Medicine times shown as off (no schedule yet) are never sent, whatever was saved.
    const what = { ...picked, meds: picked.meds && hasMeds, check: picked.check && picked.meds && hasMeds };
    const n = await sendReminders(token, circle, resources, what);
    setChoices(what);
    setNotice({ text: `Added ${n} ${n === 1 ? 'reminder' : 'reminders'} to Google Calendar.`, link: true });
  });

  const remove = () => google('remove', async (token) => {
    await removeReminders(token, circle.id);
    setNotice({ text: 'Reminders removed.' });
  });

  return (
    <section className="stack reminders">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <div>
        <h1>Reminders</h1>
        <p className="muted">EVIE adds reminders to a calendar in your own Google account. Your phone’s Google Calendar notifies you.</p>
      </div>

      {stale && (
        <div className="callout stale-reminders">
          <strong>Your reminders are out of date</strong>
          <button className="btn small" onClick={() => send(carried(saved.choices))} disabled={!!busy}>Update</button>
        </div>
      )}

      <fieldset className="stack reminder-choices" disabled={!!busy}>
        <legend className="sr-only">What to remind you about</legend>
        <label className="check-row">
          <input type="checkbox" checked={choices.meds && hasMeds} disabled={!hasMeds}
            onChange={(e) => set({ meds: e.target.checked, check: e.target.checked && choices.check })} />
          <span>Medicine times<span className="list-sub">{hasMeds ? 'An alert at each time in the medication schedule.' : 'No medication schedule yet'}</span></span>
        </label>
        <label className="check-row indent">
          <input type="checkbox" checked={choices.meds && choices.check} disabled={!choices.meds || !hasMeds}
            onChange={(e) => set({ check: e.target.checked })} />
          <span>Also check 30 minutes later<span className="list-sub">A second alert asking if the dose was logged. It comes every day, even when it was.</span></span>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={choices.followUps} onChange={(e) => set({ followUps: e.target.checked })} />
          <span>Support follow-ups<span className="list-sub">An alert at 9 AM on the day a next step is due.</span></span>
        </label>
        <div className="stack tight">
          <span className="check-head">Shifts<span className="list-sub">An alert 30 minutes before the shifts you pick.</span></span>
          {schedule.length === 0 && (
            <p className="small muted">
              No shifts in the schedule yet.{' '}
              <button className="link-btn inline" onClick={onOpenSchedule}>Add shifts to the schedule</button>
            </p>
          )}
          {schedule.map((s) => {
            const key = shiftKey(s);
            return (
              <label key={key} className="check-row indent shift-pick">
                <input type="checkbox" checked={choices.shifts.includes(key)} onChange={(e) => toggleShift(key, e.target.checked)} />
                <span>{s.name} · {daysLabel(s.days)} · {formatSlot(s.start)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <button className="btn primary" onClick={() => send()} disabled={!!busy || !anyChosen({ ...choices, meds: choices.meds && hasMeds })}>
        <Icon name="calendar" size={18} />
        {busy === 'send' ? 'Sending…' : sent ? 'Update reminders' : 'Send reminders'}
      </button>
      {saved?.calendarId && (
        <button className="btn" onClick={remove} disabled={!!busy}>{busy === 'remove' ? 'Removing…' : 'Remove reminders'}</button>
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

      <p className="small muted">On iPhone, add your Google account in Settings → Calendar, or install Google Calendar, to get the alerts.</p>
      <p className="small muted">Reminders are a copy. If the medication schedule, follow-ups or shifts change, EVIE tells you here and on Home so you can update them.</p>
    </section>
  );
}

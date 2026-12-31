import { useEffect, useRef, useState } from 'react';
import { deleteField } from 'firebase/firestore';
import ChipGroup from './ChipGroup.jsx';
import Icon from './Icon.jsx';
import { updateCircle } from '../data/circles.js';
import { cleanHours, DEFAULT_HOURS, hoursOf } from '../lib/availability.js';
import { formatSlot } from '../lib/meds.js';
import { WEEKDAYS } from '../lib/schedule.js';
import { showToast } from '../lib/toast.js';
import { useUnsaved } from '../lib/unsaved.js';

const FULL = { 0: 'Sunday', 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday' };

// Your weekly hours (after beui.dev's Availability Scheduler): turn a day on, set one or more times, copy them to
// other days. One day is open at a time so the week fits on a phone.
export default function Availability({ circle, me, onDone }) {
  const [hours, setHours] = useState(() => hoursOf(circle, me.uid));
  const [first] = useState(hours);
  const [open, setOpen] = useState(null);
  const [copying, setCopying] = useState(null); // the days to copy the open day to, or null
  const [error, setError] = useState('');
  const heading = useRef(null);
  useUnsaved(hours !== first);
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);

  const on = (day) => hours.filter((h) => h.day === day);
  const put = (day, list) => { setError(''); setHours([...hours.filter((h) => h.day !== day), ...list]); };
  const show = (day) => { setOpen(day); setCopying(null); };
  function toggle(day) {
    if (on(day).length) {
      put(day, []);
      if (open === day) show(null);
    } else {
      put(day, [{ day, ...DEFAULT_HOURS }]);
      show(day);
    }
  }
  function copy() {
    setHours([...hours.filter((h) => !copying.includes(h.day)), ...copying.flatMap((day) => on(open).map((h) => ({ ...h, day })))]);
    setCopying(null);
  }

  function save(e) {
    e.preventDefault();
    const [cleaned, err] = cleanHours(hours);
    if (err) {
      setError(err);
      return;
    }
    const gone = Object.keys(circle.availability || {}).filter((uid) => !circle.memberIds.includes(uid)); // left the circle
    updateCircle(circle.id, {
      ...Object.fromEntries(gone.map((uid) => [`availability.${uid}`, deleteField()])),
      [`availability.${me.uid}`]: cleaned.length ? { name: me.name, hours: cleaned } : deleteField(),
    }).catch((err2) => {
      console.error('availability', err2);
      showToast('Couldn’t save your hours. Try again.');
    });
    onDone();
  }

  return (
    <form className="stack" onSubmit={save}>
      <h1 ref={heading} tabIndex={-1} className="page-title">My availability</h1>
      <ul className="card avail">
        {WEEKDAYS.map(([day]) => {
          const list = on(day);
          const name = FULL[day];
          return (
            <li key={day}>
              <div className="avail-day">
                <button type="button" role="switch" aria-checked={list.length > 0} aria-label={name} className="avail-switch" onClick={() => toggle(day)}>
                  <span className="switch" aria-hidden="true" /><span>{name}</span>
                </button>
                {list.length > 0 ? (
                  <button type="button" className="avail-hours" aria-expanded={open === day} aria-label={`Change ${name}’s hours`} onClick={() => show(open === day ? null : day)}>
                    <span>{list.map((h, i) => <span key={i}>{h.start && h.end ? `${formatSlot(h.start)}–${formatSlot(h.end)}` : 'Set times'}</span>)}</span>
                    <Icon name="chevron" size={16} />
                  </button>
                ) : <span className="muted avail-off">Unavailable</span>}
              </div>
              {open === day && (
                <div className="avail-edit">
                  {list.map((h, i) => (
                    <div key={i} className="avail-range">
                      <input type="time" aria-label={`${name} from${list.length > 1 ? ` ${i + 1}` : ''}`} value={h.start}
                        onChange={(e) => put(day, list.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} />
                      <span aria-hidden="true">–</span>
                      <input type="time" aria-label={`${name} to${list.length > 1 ? ` ${i + 1}` : ''}`} value={h.end}
                        onChange={(e) => put(day, list.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} />
                      {list.length > 1 && (
                        <button type="button" className="btn ghost small" aria-label={`Remove ${name} hours ${i + 1}`} onClick={() => put(day, list.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
                      )}
                    </div>
                  ))}
                  {copying ? (
                    <>
                      <ChipGroup className="days" multi options={WEEKDAYS.filter(([d]) => d !== day)} value={copying} onChange={setCopying} />
                      <div className="modal-actions">
                        <button type="button" className="btn small" onClick={() => setCopying(WEEKDAYS.map(([d]) => d).filter((d) => d !== day))}>Every day</button>
                        <button type="button" className="btn small primary" disabled={!copying.length} onClick={copy}>Copy</button>
                      </div>
                    </>
                  ) : (
                    <div className="modal-actions">
                      <button type="button" className="btn small" onClick={() => put(day, [...list, { day, start: '', end: '' }])}>+ Hours</button>
                      <button type="button" className="btn small" onClick={() => setCopying([])}>Copy to…</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big">Save</button>
      <button type="button" className="btn ghost" onClick={onDone}>Cancel</button>
    </form>
  );
}

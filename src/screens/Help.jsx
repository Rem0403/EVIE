import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import SeizureInfo from '../components/SeizureInfo.jsx';
import { SEIZURE_TIP, welcomeRows } from '../lib/involvement.js';

// More → Help: starts the tour, then lists the main things to know, the Seizure tip and the
// seizure-type guide. onAction opens the real place for a row.
// hasHandoff: Home has the card about who's with them, so Starting a shift can take you there.
export default function Help({ person, hasHandoff = false, onAction, onTour, onBack, onReminders }) {
  const [guide, setGuide] = useState(false);
  const rows = (list) => <Rows rows={list} onAction={onAction} canDo={(action) => action !== 'handoff' || hasHandoff} />;
  return (
    <section className="stack help">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Help</h1>
      {onTour && <button className="btn primary" onClick={onTour}>Take the tour</button>}
      <h2>If you help care for {person}</h2>
      {rows(welcomeRows('care', person))}
      <h2>For family and friends</h2>
      {rows(welcomeRows('family', person))}
      <h2>The Seizure button</h2>
      <p>{SEIZURE_TIP}</p>
      <button className="btn" onClick={() => setGuide(true)}>Seizure types</button>
      {onReminders && (
        <>
          <h2>Reminders</h2>
          <p>Get an alert from Google Calendar at each medicine time, before your shifts, and when a follow-up is due.</p>
          <button className="btn" onClick={onReminders}>Set up reminders</button>
        </>
      )}
      {guide && <SeizureInfo onClose={() => setGuide(false)} />}
    </section>
  );
}

// Things to know, each opening the real screen when it can.
function Rows({ rows, onAction, canDo }) {
  return (
    <ul className="setup-list">
      {rows.map((r) => {
        const body = (
          <span className="setup-text">
            <strong>{r.title}</strong>
            <span className="card-sub">{r.text}</span>
          </span>
        );
        return (
          <li key={r.id}>
            {canDo(r.action)
              ? <button className="setup-row" onClick={() => onAction(r.action)}>{body}<Icon name="chevron" size={18} /></button>
              : <div className="setup-row">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

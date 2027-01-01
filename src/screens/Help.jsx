import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import SeizureInfo from '../components/SeizureInfo.jsx';
import { welcomeRows } from '../lib/involvement.js';

// More → Help: lists the main things to do, each opening the real place
// (onAction), and the seizure-type guide.
// hasHandoff: Home has the card about who's with them; without it there's no shift to start.
// forSelf: whoever is reading is who the circle is for.
export default function Help({ person, forSelf = false, hasHandoff = false, onAction, onBack, onReminders }) {
  const [guide, setGuide] = useState(false);
  const rows = (involvement) => (
    <ul className="setup-list">
      {welcomeRows(involvement, person).filter((r) => r.action !== 'handoff' || hasHandoff).map((r) => (
        <li key={r.id}>
          <button className="setup-row" onClick={() => onAction(r.action)}><strong>{r.title}</strong><Icon name="chevron" size={18} /></button>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="stack help">
      <button className="btn ghost small" onClick={onBack} style={{ alignSelf: 'flex-start' }}><Icon name="back" size={16} />Back</button>
      <h1>Help</h1>
      <h2>{forSelf ? 'For you' : `If you help care for ${person}`}</h2>
      {rows(forSelf ? 'self' : 'care')}
      <h2>For family and friends</h2>
      {rows('family')}
      <button className="btn" onClick={() => setGuide(true)}>Seizure types</button>
      {onReminders && <button className="btn" onClick={onReminders}>Set up reminders</button>}
      {guide && <SeizureInfo onClose={() => setGuide(false)} />}
    </section>
  );
}

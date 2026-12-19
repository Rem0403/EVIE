import Icon from './Icon.jsx';

// "Since you last looked" on Home: what others logged since your last visit on this phone.
// Seizures and missed doses filter the timeline (like the stat tiles); follow-ups open Support;
// the handoff line is only information. Got it hides it until the next visit.
export default function SinceCard({ lines, onFilter, onSupport, onDone }) {
  const action = { seizure: () => onFilter('seizure'), med: () => onFilter('med'), followUp: onSupport };
  return (
    <section className="summary-card feature since-card" aria-labelledby="since-title">
      <span className="card-label" id="since-title" role="heading" aria-level="2">Since you last looked</span>
      <ul className="setup-list">
        {lines.map((l) => (
          <li key={l.type}>
            {action[l.type]
              ? <button className="setup-row" onClick={action[l.type]}><span className="setup-text">{l.text}</span><Icon name="chevron" size={18} /></button>
              : <div className="setup-row"><span className="setup-text">{l.text}</span></div>}
          </li>
        ))}
      </ul>
      <button className="card-action link-btn" onClick={onDone}>Got it</button>
    </section>
  );
}

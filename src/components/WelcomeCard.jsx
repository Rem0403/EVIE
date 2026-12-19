import Icon from './Icon.jsx';

// "Welcome to Maya's circle": a few rows for someone who joined, each opening the real screen,
// in place of a tour. It stays until Got it; More → Help lists the same rows later.
// canDo(action) says whether a row can act here (no handoff card yet means that row only explains).
export default function WelcomeCard({ person, rows, onAction, canDo, onDone }) {
  return (
    <section className="summary-card feature getting-started welcome-card" aria-labelledby="welcome-title">
      <span className="card-label" id="welcome-title" role="heading" aria-level="2">Welcome to {person}’s circle</span>
      <WelcomeRows rows={rows} onAction={onAction} canDo={canDo} />
      <button className="card-action link-btn" onClick={onDone}>Got it</button>
    </section>
  );
}

// The rows themselves, also listed on More → Help.
export function WelcomeRows({ rows, onAction, canDo = () => true }) {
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

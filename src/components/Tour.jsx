import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { saveTour, tourState } from '../lib/tour.js';

// The optional tour, as a card at the top of Home rather than a bubble or popup, so it never covers
// anything (Emergency info above all). It asks first; No thanks or End tour puts it away for good,
// and More → Help starts it again.
export default function Tour({ steps, onAction }) {
  const [state, setState] = useState(tourState);
  const title = useRef(null);
  const moved = useRef(false);
  const to = (next) => { moved.current = true; setState(saveTour(next)); };
  useEffect(() => {
    if (moved.current) title.current?.focus(); // so screen readers read each step
  }, [state]);

  if (state === 'done') return null;
  if (state === 'ask') {
    return (
      <section className="summary-card feature tour" aria-labelledby="tour-title">
        <h2 className="tour-title" id="tour-title">New to EVIE?</h2>
        <p className="card-sub">Take a quick tour? It’s also in More → Help.</p>
        <div className="tour-actions">
          <button className="btn small ghost" onClick={() => to('done')}>No thanks</button>
          <button className="btn small primary" onClick={() => to(0)}>Start tour</button>
        </div>
      </section>
    );
  }
  const n = Math.min(state, steps.length - 1); // a setup step drops off once it's done
  const step = steps[n];
  const last = n === steps.length - 1;
  return (
    <section className="summary-card feature tour" aria-labelledby="tour-title">
      <div className="spread">
        <h2 className="tour-title" id="tour-title" ref={title} tabIndex={-1}>{step.title}</h2>
        {!last && <button className="link-btn tour-end" onClick={() => to('done')}>End tour</button>}
      </div>
      <p className="card-sub tour-text">{step.text}</p>
      <div className="tour-actions">
        <span className="muted small tour-count"><span className="sr-only">Step </span>{n + 1} of {steps.length}</span>
        {n > 0 && <button className="btn small ghost" onClick={() => to(n - 1)}><Icon name="back" size={16} />Back</button>}
        {step.action && <button className="btn small" onClick={() => onAction(step.action)}>{step.button}</button>}
        <button className="btn small primary" onClick={() => to(last ? 'done' : n + 1)}>{last ? 'Done' : 'Next'}</button>
      </div>
    </section>
  );
}

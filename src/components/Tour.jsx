import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import { swipeHandlers } from '../lib/swipe.js';
import { TOUR } from '../lib/tour.js';

// The i button at the top right of Home: it asks first, then shows one card for each feature. Swipe or tap
// Next and Back.
export default function Tour() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="info-btn" aria-label="About EVIE" onClick={() => setOpen(true)}>i</button>
      {open && <TourModal onClose={() => setOpen(false)} />}
    </>
  );
}

function TourModal({ onClose }) {
  const [at, setAt] = useState(-1); // -1 asks
  const id = useId();
  const title = useRef(null);
  const moved = useRef(false);
  const go = (n) => { moved.current = true; setAt(Math.max(0, Math.min(TOUR.length - 1, n))); };
  const latest = useRef(null);
  latest.current = (by) => at >= 0 && go(at + by);
  const swipe = useMemo(() => swipeHandlers(() => latest.current(-1), () => latest.current(1)), []);
  useEffect(() => { if (moved.current) title.current?.focus(); }, [at]); // so screen readers read each card

  return (
    <Modal labelledBy={id} onClose={onClose} onTouchStart={swipe.onTouchStart} onTouchEnd={swipe.onTouchEnd}>
      {(close) => {
        if (at < 0) {
          return (
            <>
              <h2 id={id}>Would you like a small tour of the app and what each feature does?</h2>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={close}>No thanks</button>
                <button type="button" className="btn primary" data-first onClick={() => go(0)}>Start tour</button>
              </div>
            </>
          );
        }
        const step = TOUR[at];
        const last = at === TOUR.length - 1;
        return (
          <>
            <div key={at} className="tour-card">
              <span className={`tour-icon type-${step.icon}`}><Icon name={step.icon} size={32} /></span>
              <h2 id={id} ref={title} tabIndex={-1}>{step.title}</h2>
              <p>{step.text}</p>
            </div>
            <p className="tour-dots">
              <span className="sr-only">{at + 1} of {TOUR.length}</span>
              {TOUR.map((s, i) => <span key={s.title} className={i === at ? 'on' : undefined} aria-hidden="true" />)}
            </p>
            <div className="modal-actions">
              {at > 0
                ? <button type="button" className="btn" onClick={() => go(at - 1)}>Back</button>
                : <button type="button" className="btn" onClick={close}>End tour</button>}
              <button type="button" className="btn primary" onClick={last ? close : () => go(at + 1)}>{last ? 'Done' : 'Next'}</button>
            </div>
          </>
        );
      }}
    </Modal>
  );
}

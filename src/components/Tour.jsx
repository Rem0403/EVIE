import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import { swipeHandlers } from '../lib/swipe.js';
import { spotAround, TOUR } from '../lib/tour.js';

// The i button at the top right of Home: it asks first, then goes around Home. ask: opens by itself, once, right
// after starting or joining a circle; onAsked() says it has.
export default function Tour({ ask = false, onAsked }) {
  const [state, setState] = useState('closed'); // closed | asking | touring
  const id = useId();
  useEffect(() => {
    if (!ask) return undefined;
    let timer;
    const open = () => { // not over the opening screen
      if (document.getElementById('splash')) timer = setTimeout(open, 200);
      else setState('asking');
    };
    open();
    return () => clearTimeout(timer);
  }, [ask]);
  const answer = (next) => {
    setState(next);
    if (ask) onAsked?.();
  };
  return (
    <>
      <button type="button" className="info-btn" aria-label="About EVIE" onClick={() => setState('asking')}>i</button>
      {state === 'asking' && (
        <Modal labelledBy={id} onClose={() => answer('closed')}>
          {(close) => (
            <>
              <h2 id={id}>Would you like a small tour of the app and what each feature does?</h2>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={close}>No thanks</button>
                <button type="button" className="btn primary" data-first onClick={() => answer('touring')}>Start tour</button>
              </div>
            </>
          )}
        </Modal>
      )}
      {state === 'touring' && <Spotlight onClose={() => setState('closed')} />}
    </>
  );
}

// Dims Home except for the part it's talking about, with a card beside it. Swipe or tap Next and Back. The light
// slides from one part to the next (at once under reduce motion), and nothing pulses.
function Spotlight({ onClose }) {
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState(null); // null: that part isn't on the page, so the card sits in the middle
  const id = useId();
  const dialog = useRef(null);
  const card = useRef(null);
  const title = useRef(null);
  const step = TOUR[at];
  const last = at === TOUR.length - 1;
  const go = (n) => setAt(Math.max(0, Math.min(TOUR.length - 1, n)));
  const latest = useRef(null);
  latest.current = (by) => go(at + by);
  const swipe = useMemo(() => swipeHandlers(() => latest.current(-1), () => latest.current(1)), []);

  useLayoutEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    if (el.showModal) el.showModal();
    else el.setAttribute('open', ''); // browsers without showModal (and the test DOM)
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      if (el.open && el.close) el.close();
      opener?.focus?.();
    };
  }, []);

  useLayoutEffect(() => {
    const light = () => {
      const part = document.querySelector(step.at);
      if (!part?.getBoundingClientRect().width) {
        setSpot(null);
        return;
      }
      const screen = { width: window.innerWidth, height: window.innerHeight };
      const height = card.current.offsetHeight;
      const r = part.getBoundingClientRect();
      // Brought into view between the sticky header and the bar, unless it's there already.
      const header = document.querySelector('.brand-row')?.getBoundingClientRect().bottom || 0;
      const bar = document.querySelector('.bottom-nav')?.getBoundingClientRect().top || screen.height;
      if (!part.closest('.bottom-nav, .brand-row') && (r.top < header || r.bottom > bar)) window.scrollBy?.(0, r.top - header - 16);
      setSpot(spotAround(part.getBoundingClientRect(), height, screen));
    };
    light();
    title.current.focus({ preventScroll: true }); // so screen readers read each card
    window.addEventListener('resize', light);
    return () => window.removeEventListener('resize', light);
  }, [step]);

  return (
    <dialog ref={dialog} className="tour" aria-modal="true" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {spot ? <div className="tour-light" style={spot.hole} /> : <div className="tour-dim" />}
      <div ref={card} className={`tour-card${spot ? '' : ' middle'}`} style={spot?.card} data-owns-swipe onTouchStart={swipe.onTouchStart} onTouchEnd={swipe.onTouchEnd}>
        <div className="spread">
          <h2 id={id} ref={title} tabIndex={-1}>{step.title}</h2>
          <button type="button" className="tour-end" aria-label="End tour" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <p>{step.text}</p>
        <div className="spread">
          <p className="tour-dots">
            <span className="sr-only">{at + 1} of {TOUR.length}</span>
            {TOUR.map((s, i) => <span key={s.title} className={i === at ? 'on' : undefined} aria-hidden="true" />)}
          </p>
          <div className="tour-steps">
            {at > 0 && <button type="button" className="btn small" onClick={() => go(at - 1)}>Back</button>}
            <button type="button" className="btn small primary" onClick={last ? onClose : () => go(at + 1)}>{last ? 'Done' : 'Next'}</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

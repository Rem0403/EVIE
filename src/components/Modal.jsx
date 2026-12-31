import { useEffect, useRef, useState } from 'react';

const FOLD_MS = 320; // --dur, the fold in styles.css

// A small centered card that unfolds over the page, as DayModal does (after beui.dev's Center Morph Modal). Closes
// with Escape, the back gesture or a tap on the dimmed background, unless locked; then focus goes back to what
// opened it. children: what's in it, or a function given close(). onClose runs once it has folded away.
export default function Modal({ labelledBy, role = 'dialog', className = '', locked = false, onClose, children, ...panel }) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', ''); // browsers without showModal (and the test DOM)
    (dialog.querySelector('[data-first]') || dialog).focus();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      if (dialog.open && dialog.close) dialog.close();
      opener?.focus?.();
    };
  }, []);
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => latest.current(), FOLD_MS);
    return () => clearTimeout(timer);
  }, [closing]);
  const close = () => { if (!locked) setClosing(true); };
  return (
    <dialog ref={ref} role={role} className={`day-modal small-modal ${className}${closing ? ' closing' : ''}`} aria-modal="true" aria-labelledby={labelledBy}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="day-modal-panel" data-owns-swipe {...panel}>{typeof children === 'function' ? children(close) : children}</div>
    </dialog>
  );
}

// A check that draws itself, and what was done.
export const DrawnCheck = ({ children }) => (
  <p className="drawn-check" role="status">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7" pathLength="1" /></svg>{children}
  </p>
);

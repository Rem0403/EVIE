import { useEffect, useMemo, useRef, useState } from 'react';
import EntryCard from './EntryCard.jsx';
import Icon from './Icon.jsx';
import { swipeHandlers } from '../lib/swipe.js';

const FOLD_MS = 320; // --dur, the fold in styles.css
const title = (day, n) =>
  `${new Date(day).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} · ${n} ${n === 1 ? 'entry' : 'entries'}`;

// One day's entries in a centered card that unfolds from the middle of the screen (an idea from
// beui.dev's Center Morph Modal, rebuilt with the browser's <dialog> and plain CSS). Calm motion:
// a 0.43s unfold, a 0.3s fold, no bounce; a plain fade under reduce motion.
// Closes with ×, a tap on the dimmed background, Escape or the back gesture, then focus goes back
// to the day that opened it. ‹ › or a sideways swipe move to the nearest day with entries
// (onOlder / onNewer; null at either end), updating the card in place.
export default function DayModal({ day, entries, onClose, onOpen, onOlder = null, onNewer = null }) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  const moves = useRef(null);
  moves.current = { older: onOlder, newer: onNewer };
  const swipe = useMemo(() => swipeHandlers(() => moves.current.older?.(), () => moves.current.newer?.()), []);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', ''); // browsers without showModal (and the test DOM)
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      if (dialog.open && dialog.close) dialog.close();
      opener?.focus?.();
    };
  }, []);

  function close() {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, FOLD_MS);
  }

  const id = 'day-modal-title';
  return (
    <dialog ref={ref} className={`day-modal${closing ? ' closing' : ''}`} aria-modal="true" aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="day-modal-panel" data-owns-swipe onTouchStart={swipe.onTouchStart} onTouchEnd={swipe.onTouchEnd}>
        <div className="day-modal-head">
          <button type="button" className="btn small day-modal-step" aria-label="Previous day" disabled={!onOlder} onClick={() => onOlder?.()}><Icon name="chevronLeft" size={16} /></button>
          <h2 id={id}>{title(day, entries.length)}</h2>
          <button type="button" className="btn small day-modal-step" aria-label="Next day" disabled={!onNewer} onClick={() => onNewer?.()}><Icon name="chevron" size={16} /></button>
          <button type="button" className="btn small day-modal-close" onClick={close} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        <div className="day-modal-cards">
          {entries.map((entry) => <EntryCard key={entry.id} entry={entry} onClick={() => onOpen(entry.id)} />)}
        </div>
      </div>
    </dialog>
  );
}

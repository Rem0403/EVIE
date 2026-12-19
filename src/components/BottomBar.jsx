import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { useIndicator } from './Tabs.jsx';
import { SEIZURE_TIP } from '../lib/involvement.js';

const OVERLAYS = '.sheet-backdrop, .preview-backdrop, dialog[open]';

// Floating dark nav (5 items at most). The seizure button is the raised circle in the middle:
// the biggest control on screen, always one thumb-tap away. The highlight circle slides between
// Home and Care summary like the tabs, and fades out on screens that aren't in the nav.
// tip: a one-time bubble pointing at the Seizure button; ×, Escape or tapping Seizure closes it (onTipClose).
export default function BottomBar({ active, onHome, onSeizure, onLog, onSummary, onMore, tip = false, onTipClose }) {
  const nav = useRef(null);
  useEffect(() => {
    if (!tip) return undefined;
    // Escape belongs to an open sheet or popup first; closing that mustn't dismiss the tip for good.
    const onKey = (e) => e.key === 'Escape' && !document.querySelector(OVERLAYS) && onTipClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [tip, onTipClose]);
  const spot = useIndicator(nav, '.nav-btn.active', [active]);
  const current = (name) => (active === name ? { 'aria-current': 'page' } : {});
  return (
    <nav ref={nav} className={`bottom-nav no-print${spot ? ' measured' : ''}`} aria-label="Main">
      {spot && (
        <span className={`nav-indicator${active === 'home' || active === 'summary' ? '' : ' hidden'}`} aria-hidden="true"
          style={{ transform: `translate(${spot.left}px, ${spot.top}px)`, width: spot.width, height: spot.height }} />
      )}
      <button className={`nav-btn${active === 'home' ? ' active' : ''}`} aria-label="Home" {...current('home')} onClick={onHome}>
        <Icon name="home" size={22} />
      </button>
      <button className={`nav-btn${active === 'summary' ? ' active' : ''}`} aria-label="Care summary" {...current('summary')} onClick={onSummary}>
        <Icon name="summary" size={22} />
      </button>
      {/* Always there, so screen readers announce the tip when it fills; the bubble's own text is for sight. */}
      <p className="sr-only" role="status">{tip ? SEIZURE_TIP : ''}</p>
      {tip && (
        <div className="seizure-tip">
          <p aria-hidden="true">{SEIZURE_TIP}</p>
          <button className="seizure-tip-close" aria-label="Close tip" onClick={onTipClose}><Icon name="x" size={18} /></button>
        </div>
      )}
      <button className="nav-seizure" aria-label="Start seizure timer" onClick={() => { if (tip) onTipClose(); onSeizure(); }}>
        <Icon name="seizure" size={26} />
        <span>Seizure</span>
      </button>
      <button className="nav-btn" aria-label="Log something" onClick={onLog}><Icon name="plus" size={24} /></button>
      <button className="nav-btn" aria-label="More" onClick={onMore}><Icon name="more" size={24} /></button>
    </nav>
  );
}

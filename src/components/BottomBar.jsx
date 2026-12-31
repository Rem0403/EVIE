import { useRef } from 'react';
import Icon from './Icon.jsx';
import { useIndicator } from './Tabs.jsx';

// Floating dark nav (5 items at most). The seizure button is the raised circle in the middle:
// the biggest control on screen, always one thumb-tap away. The highlight circle slides to Log or More
// while its sheet is open, and otherwise stays on the button the page was opened through (`tab`, see
// lib/navTab.js). `active` is 'home' or 'summary' when that's the page itself, and `open` is 'log',
// 'more' or nothing. While Log is open its + is a ×.
// (The × and the way the buttons sink are after beui.dev's Arc Dock, MIT, © 2026 Saurabh Chauhan.)
export default function BottomBar({ active, tab = active, open, onHome, onSeizure, onLog, onSummary, onMore }) {
  const nav = useRef(null);
  const on = open || tab || null;
  const spot = useIndicator(nav, '.nav-btn.active', [on]);
  // Coming back from hidden, the circle fades in where it's needed instead of sliding from where it last was.
  const last = useRef({ on, appears: false });
  if (last.current.on !== on) last.current = { on, appears: !last.current.on };
  const button = (name, label, icon, size, onClick, extra) => (
    <button className={`nav-btn nav-${name}${on === name ? ' active' : ''}`} aria-label={label} onClick={onClick} {...extra}>
      <Icon name={icon} size={size} />
    </button>
  );
  const current = (name) => (active === name ? { 'aria-current': 'page' } : tab === name ? { 'aria-current': 'true' } : {});
  const menu = (name) => ({ ...current(name), 'aria-haspopup': 'dialog', 'aria-expanded': open === name });
  return (
    <nav ref={nav} className={`bottom-nav no-print${spot ? ' measured' : ''}`} aria-label="Main">
      {spot && (
        <span className={`nav-indicator${on ? '' : ' hidden'}${last.current.appears ? ' appears' : ''}`} aria-hidden="true"
          style={{ transform: `translate(${spot.left}px, ${spot.top}px)`, width: spot.width, height: spot.height }} />
      )}
      {button('home', 'Home', 'home', 22, onHome, current('home'))}
      {button('summary', 'Care summary', 'summary', 22, onSummary, current('summary'))}
      <button className="nav-seizure" aria-label="Start seizure timer" onClick={onSeizure}>
        <Icon name="seizure" size={26} />
        <span>Seizure</span>
      </button>
      {button('log', 'Log something', 'plus', 24, onLog, menu('log'))}
      {button('more', 'More', 'more', 24, onMore, menu('more'))}
    </nav>
  );
}

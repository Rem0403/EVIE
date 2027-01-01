import Icon from './Icon.jsx';
import NavIcon from './NavIcon.jsx';

// Floating dark nav (5 items at most). The seizure button is the raised circle in the middle:
// the biggest control on screen, always one thumb-tap away, and it never moves. The button that's on widens and
// shows its name under its icon, and the highlight slides to it: Log or More while its sheet is open, and otherwise
// the button the page was opened through (`tab`, see lib/navTab.js). `active` is 'home' or 'summary' when that's
// the page itself, and `open` is 'log', 'more' or nothing. Each icon has its own animation as it lights up (NavIcon).
// (After beui.dev's Expandable Tabs and Arc Dock, MIT, © 2026 Saurabh Chauhan, redrawn in CSS: "Floating nav" in styles.css.)
export default function BottomBar({ active, tab = active, open, onHome, onSeizure, onLog, onSummary, onMore }) {
  const on = open || tab || null;
  const button = (name, label, word, onClick, extra) => (
    <button className={`nav-btn nav-${name}${on === name ? ' active' : ''}`} aria-label={label} onClick={onClick} {...extra}>
      <NavIcon name={name} />
      <span className="nav-name" aria-hidden="true">{word}</span>
    </button>
  );
  const current = (name) => (active === name ? { 'aria-current': 'page' } : tab === name ? { 'aria-current': 'true' } : {});
  const menu = (name) => ({ ...current(name), 'aria-haspopup': 'dialog', 'aria-expanded': open === name });
  return (
    <nav className="bottom-nav no-print" aria-label="Main" data-on={on || undefined}>
      <span className="nav-indicator" aria-hidden="true" />
      <div className="nav-side">
        {button('home', 'Home', 'Home', onHome, current('home'))}
        {button('summary', 'Care summary', 'Summary', onSummary, current('summary'))}
      </div>
      <button className="nav-seizure" aria-label="Start seizure timer" onClick={onSeizure}>
        <Icon name="seizure" size={26} />
        <span>Seizure</span>
      </button>
      <div className="nav-side">
        {button('log', 'Log something', 'Log', onLog, menu('log'))}
        {button('more', 'More', 'More', onMore, menu('more'))}
      </div>
    </nav>
  );
}

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

// One row that says what's picked; tapping it drops a menu of choices over the page, so nothing below moves.
// After beui.dev's Dropdown Menu (MIT License, © 2026 Saurabh Chauhan), redrawn in CSS under "Pick menu" in
// styles.css: it grows out of its row, and the check marks pop in. It stays open, to pick several.
export default function PickMenu({ title, options, value, onChange }) {
  const [state, setState] = useState('closed'); // closed | open | closing (still folding away)
  const [place, setPlace] = useState(null); // { up, maxHeight }
  const box = useRef(null);
  const row = useRef(null);
  const menu = useRef(null);
  const byKey = useRef(false); // keys want the first choice focused, and no waiting
  const id = useId();
  const open = state === 'open';
  const picked = options.filter(([key]) => value.includes(key)).map(([, label]) => label).join(', ');
  const items = () => [...menu.current.querySelectorAll('[role="menuitemcheckbox"]')];

  // Below the row if it fits there above the bottom bar (the Seizure button is never covered), or else on the
  // roomier side, scrolling if it has to.
  useLayoutEffect(() => {
    if (!open) return;
    const r = row.current.getBoundingClientRect();
    const floor = document.querySelector('.bottom-nav')?.getBoundingClientRect().top ?? window.innerHeight;
    const below = floor - r.bottom - 14;
    const above = r.top - 14;
    const up = menu.current.scrollHeight > below && above > below;
    setPlace({ up, maxHeight: Math.max(up ? above : below, 150) });
    (byKey.current ? items()[0] : menu.current).focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!box.current.contains(e.target)) setState('closing'); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const toggle = (e) => {
    byKey.current = e.detail === 0; // a click made by Enter, Space or a screen reader
    setState(open ? 'closing' : 'open');
  };
  const onKeyDown = (e) => {
    if (!open) {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      byKey.current = true;
      setState('open');
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      setState('closed');
      row.current.focus({ preventScroll: true }); // Tab goes on from here
      return;
    }
    const all = items();
    const at = all.indexOf(document.activeElement);
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: at <= 0 ? all.length - 1 : at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[to].focus();
  };

  return (
    <div ref={box} className="pick" data-state={state} onKeyDown={onKeyDown}>
      <button ref={row} type="button" id={`${id}-row`} className="pick-row" aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined} onClick={toggle}>
        <span>{title}</span><span className={`pick-value${picked ? '' : ' muted'}`}>{picked || 'Optional'}</span>
      </button>
      {state !== 'closed' && (
        <div ref={menu} id={`${id}-menu`} role="menu" aria-label={title} tabIndex={-1} className="pick-menu" data-up={place?.up || undefined}
          style={{ maxHeight: place?.maxHeight }} inert={open ? undefined : ''}
          onAnimationEnd={(e) => { if (e.target === menu.current && !open) setState('closed'); }}>
          {options.map(([key, label]) => (
            <button key={key} type="button" role="menuitemcheckbox" aria-checked={value.includes(key)} tabIndex={-1}
              onClick={() => onChange(value.includes(key) ? value.filter((v) => v !== key) : [...value, key])}>
              {label}<Icon name="check" size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

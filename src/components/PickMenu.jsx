import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

// A field that drops a menu of choices over the page. value: a list to pick several (the menu stays open, and
// each pick is a chip with its own ×), or one key (picking closes it; picking it again clears it, unless required).
// After beui.dev's Dropdown Menu and Multi Select (MIT License, © 2026 Saurabh Chauhan), redrawn in CSS under
// "Pick menu" in styles.css. No search box: it would open the phone's keyboard over a short list.
export default function PickMenu({ title, options, value, onChange, required = false }) {
  const [state, setState] = useState('closed'); // closed | open | closing (still folding away)
  const [place, setPlace] = useState(null); // where the menu goes, in the box
  const box = useRef(null);
  const row = useRef(null);
  const menu = useRef(null);
  const byKey = useRef(false); // keys want the first choice focused, and no waiting
  const id = useId();
  const open = state === 'open';
  const multi = Array.isArray(value);
  const isOn = (key) => (multi ? value.includes(key) : value === key);
  const labelFor = (key) => options.find(([k]) => k === key)?.[1] ?? key;
  const picked = (multi ? value : [value]).filter(Boolean).map(labelFor).join(', ');
  const items = () => [...menu.current.querySelectorAll('[role^="menuitem"]')];
  const focusRow = () => row.current.focus({ preventScroll: true });

  // Below the field if it fits there above the bottom bar (the Seizure button is never covered), or else on the
  // roomier side, scrolling if it has to. Set in pixels once, so a new line of chips never moves the choices
  // from under a finger.
  useLayoutEffect(() => {
    if (!open) return;
    const r = row.current.getBoundingClientRect();
    const top = box.current.getBoundingClientRect().top;
    const floor = document.querySelector('.bottom-nav')?.getBoundingClientRect().top ?? window.innerHeight;
    const below = floor - r.bottom - 14;
    const above = r.top - 14;
    const up = menu.current.scrollHeight > below && above > below;
    setPlace({
      up,
      maxHeight: Math.max(up ? above : below, 150),
      ...(up ? { bottom: `calc(100% - ${r.top - top - 6}px)` } : { top: r.bottom - top + 6 }),
    });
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
  const flip = (key) => onChange(value.includes(key) ? value.filter((v) => v !== key) : [...value, key]);
  const choose = (key) => {
    if (multi) { flip(key); return; }
    onChange(!required && value === key ? null : key);
    setState('closing');
    focusRow();
  };
  const onKeyDown = (e) => {
    if (!open) {
      if (e.key !== 'ArrowDown' || e.target !== row.current) return;
      e.preventDefault();
      byKey.current = true;
      setState('open');
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      setState('closed');
      focusRow(); // Tab goes on from here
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
      <span id={`${id}-title`} className="pick-title">{title}</span>
      <div className="pick-field">
        {/* The button lies under the chips and fills the field, so a tap anywhere but an × opens the menu. */}
        <button ref={row} type="button" id={`${id}-row`} className="pick-row" aria-haspopup="menu" aria-expanded={open}
          aria-labelledby={`${id}-title ${id}-value`} aria-controls={open ? `${id}-menu` : undefined} onClick={toggle}>
          <span id={`${id}-value`} className={multi && picked ? 'sr-only' : picked ? 'pick-value' : 'pick-value muted'}>{picked || 'Optional'}</span>
        </button>
        {multi && value.map((key) => (
          <span key={key} className="pick-chip">
            <span aria-hidden="true">{labelFor(key).replace(/ \(.*\)$/, '')}</span>
            <button type="button" aria-label={`Remove ${labelFor(key)}`} onClick={() => { flip(key); focusRow(); }}><Icon name="x" size={14} /></button>
          </span>
        ))}
      </div>
      {state !== 'closed' && (
        <div ref={menu} id={`${id}-menu`} role="menu" aria-label={title} tabIndex={-1} className="pick-menu" data-up={place?.up || undefined}
          style={place ? { top: place.top, bottom: place.bottom, maxHeight: place.maxHeight } : undefined} inert={open ? undefined : ''}
          onAnimationEnd={(e) => { if (e.target === menu.current && !open) setState('closed'); }}>
          {options.map(([key, label]) => (
            <button key={key} type="button" role={multi ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={isOn(key)} tabIndex={-1}
              onClick={() => choose(key)}>
              {label}<Icon name="check" size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

// A field that drops a menu of choices over the page. value: a list to pick several (the menu stays open, and
// each pick is a chip with its own ×), or one key (picking closes it; picking it again clears it, unless required).
// After beui.dev's Dropdown Menu and Multi Select (MIT License, © 2026 Saurabh Chauhan), redrawn in CSS under
// "Pick menu" in styles.css. No search box: it would open the phone's keyboard over a short list.
// The family can add choices of their own after "Other:". own lists them, onAdd(text) and onForget(text) change them. titleHidden: the title is only for screen readers, when a heading above asks already. closeOn: choices that
// close the menu, because what the page then says can't wait. mark: a red * after the title. icon: one at the start of the field.
export default function PickMenu({ title, options, value, onChange, required = false, placeholder = 'Optional', own = [], onAdd, onForget, titleHidden = false, mark = false, icon, closeOn = [] }) {
  const [text, setText] = useState('');
  const [state, setState] = useState('closed'); // closed | open | closing (still folding away)
  const [place, setPlace] = useState(null); // where the menu goes, in the box
  const box = useRef(null);
  const row = useRef(null);
  const menu = useRef(null); // the panel
  const list = useRef(null); // the choices in it
  const chips = useRef(null);
  const count = useRef(0);
  const finish = useRef(null); // adds what's typed after "Other:", so closing the menu or tapping Save doesn't lose it
  const byKey = useRef(false); // keys want the first choice focused, and no waiting
  const id = useId();
  const open = state === 'open';
  const multi = Array.isArray(value);
  const isOn = (key) => (multi ? value.includes(key) : value === key);
  const labelFor = (key) => options.find(([k]) => k === key)?.[1] ?? key;
  const picked = (multi ? value : [value]).filter(Boolean).map(labelFor).join(', ');
  const items = () => [...menu.current.querySelectorAll('[role^="menuitem"]')];
  const focusRow = () => row.current.focus({ preventScroll: true });

  // Below the field if it fits there above the bottom bar (the Seizure button is never covered; nor is Save on the seizure page), or else on the
  // roomier side, scrolling if it has to.
  useLayoutEffect(() => {
    if (!open) return;
    const r = row.current.getBoundingClientRect();
    const top = box.current.getBoundingClientRect().top;
    const floor = document.querySelector('.bottom-nav, .seizure-finish')?.getBoundingClientRect().top ?? window.innerHeight;
    const below = floor - r.bottom - 14;
    const above = r.top - 14;
    const rest = menu.current.offsetHeight - list.current.offsetHeight; // the panel around the list
    const height = list.current.scrollHeight + rest; // unclipped
    const up = height > below && above > below;
    let maxHeight = Math.max(up ? above : below, 150);
    // If it has to scroll, it ends halfway through a choice, so it's plain there are more.
    const one = items()[0].offsetHeight;
    if (one && height > maxHeight && maxHeight - rest > one * 1.5) maxHeight -= (maxHeight - rest - one / 2) % one;
    setPlace({
      up,
      maxHeight,
      ...(up ? { bottom: `calc(100% - ${r.top - top - 6}px)` } : { top: r.bottom - top + 6 }),
    });
    (byKey.current ? items()[0] : list.current).focus({ preventScroll: true });
  }, [open]);

  // The chips are one line that swipes sideways, so every field stays the same size: bring a new one into view.
  useEffect(() => {
    if (!multi) return;
    if (value.length > count.current) chips.current.scrollLeft = chips.current.scrollWidth;
    count.current = value.length;
  }, [multi, value]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (box.current.contains(e.target)) return; finish.current(); setState('closing'); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const toggle = (e) => {
    byKey.current = e.detail === 0; // a click made by Enter, Space or a screen reader
    if (open) finish.current();
    setState(open ? 'closing' : 'open');
  };
  const flip = (key) => {
    const adding = !value.includes(key);
    onChange(adding ? [...value, key] : value.filter((v) => v !== key));
    if (!adding || !closeOn.includes(key) || !open) return;
    setState('closing');
    focusRow();
  };
  const shown = onAdd ? options.filter(([key]) => key !== 'other' || isOn(key)) : options; // "Other:" takes its place
  const choose = (key) => {
    if (multi) { flip(key); return; }
    onChange(!required && value === key ? null : key);
    setState('closing');
    focusRow();
  };
  const add = () => {
    const word = text.trim().replace(/\s+/g, ' ');
    if (!word) return;
    const same = (s) => s.toLowerCase() === word.toLowerCase();
    const known = options.find(([key, label]) => same(key) || same(label))?.[0] ?? own.find(same);
    if (!known) onAdd(word);
    else if (!multi) onChange(known);
    else if (!value.includes(known)) flip(known);
    setText('');
    if (multi) return;
    setState('closing');
    focusRow();
  };
  finish.current = add;
  const choice = (key, label) => (
    <button key={key} type="button" role={multi ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={isOn(key)} tabIndex={-1}
      data-kind={key} onClick={() => choose(key)}>
      {label}<Icon name="check" size={16} />
    </button>
  );
  const onKeyDown = (e) => {
    if (!open) {
      if (e.key !== 'ArrowDown' || e.target !== row.current) return;
      e.preventDefault();
      byKey.current = true;
      setState('open');
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } // only the menu, not the sheet around it
      setState('closed');
      focusRow(); // Tab goes on from here
      return;
    }
    if (e.target.tagName === 'INPUT') {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // or it saves the whole form
      add();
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
      <span id={`${id}-title`} className={titleHidden ? 'sr-only' : `pick-title${mark ? ' req' : ''}`}>{title}</span>
      <div className="pick-field">
        {/* The button lies under the chips and fills the field; a tap on the chips, but not an ×, opens the menu too. */}
        <button ref={row} type="button" id={`${id}-row`} className="pick-row" aria-haspopup="menu" aria-expanded={open}
          aria-labelledby={`${id}-title ${id}-value`} aria-controls={open ? `${id}-menu` : undefined} onClick={toggle}>
          {icon && <Icon name={icon} size={16} />}
          <span id={`${id}-value`} className={multi && picked ? 'sr-only' : picked ? 'pick-value' : 'pick-value muted'}>{picked || placeholder}</span>
        </button>
        {multi && (
          <div ref={chips} className="pick-chips" hidden={!value.length} onClick={(e) => { if (!e.target.closest('button')) toggle(e); }}>
            {value.map((key) => (
              <span key={key} className="pick-chip" data-kind={key}>
                <span aria-hidden="true">{labelFor(key).replace(/ \(.*\)$/, '')}</span>
                <button type="button" aria-label={`Remove ${labelFor(key)}`} onClick={() => { flip(key); focusRow(); }}><Icon name="x" size={14} /></button>
              </span>
            ))}
          </div>
        )}
      </div>
      {state !== 'closed' && (
        <div ref={menu} className="pick-menu" data-up={place?.up || undefined}
          style={place ? { top: place.top, bottom: place.bottom, maxHeight: place.maxHeight } : undefined} inert={open ? undefined : ''}
          onAnimationEnd={(e) => { if (e.target === menu.current && !open) setState('closed'); }}>
          <div ref={list} id={`${id}-menu`} role="menu" aria-label={title} tabIndex={-1} className="pick-list">
            {shown.map(([key, label]) => choice(key, label))}
            {own.map((word) => (
              <div key={word} role="none" className="pick-own">
                {choice(word, word)}
                <button type="button" role="menuitem" tabIndex={-1} aria-label={`Take ${word} off the list`} onClick={() => onForget(word)}><Icon name="x" size={14} /></button>
              </div>
            ))}
          </div>
          {onAdd && (
            <div className="pick-add">
              <span aria-hidden="true">Other:</span>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="Type your own" aria-label={`Other: ${title}`} enterKeyHint="done" />
              <button type="button" className="btn small" onClick={add}>Add</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

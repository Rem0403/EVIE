import { useRef, useState } from 'react';
import { hexToHsv, hsvToHex, hueName, parseHex } from '../lib/color.js';

// Any color: a square for how strong and how bright, a rainbow bar for which color, and its code to type
// or paste. After beui.dev's Color Picker (the loupe that lifts off the thumb while you drag), in plain CSS.
// Unseen range inputs do the same for the keyboard and for screen readers, which can't use a square.
// value and onChange: "#rrggbb".
export default function ColorPicker({ value, onChange }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [draft, setDraft] = useState(null); // the code while it's being typed
  // The color was changed elsewhere (a swatch). A gray has no hue of its own, so the bar stays put.
  if (hsvToHex(hsv) !== value) {
    const next = hexToHsv(value);
    setHsv(next.s ? next : { ...next, h: hsv.h });
  }

  function set(part) {
    const next = { ...hsv, ...part };
    setHsv(next); // kept even when the hex is the same: black still remembers its hue
    setDraft(null);
    onChange(hsvToHex(next));
  }
  const square = useDrag((x, y) => set({ s: x, v: 1 - y }));
  const bar = useDrag((x) => set({ h: x * 360 }));

  function type(text) {
    setDraft(text);
    if (text.replace('#', '').trim().length === 6 && parseHex(text)) onChange(parseHex(text));
  }
  function settle() {
    const typed = draft !== null && parseHex(draft);
    if (typed) onChange(typed);
    setDraft(null); // anything else goes back to the color that's showing
  }

  const percent = (n) => `${Math.round(n * 100)}%`;
  return (
    // A drag in here must not also drag the sheet it may be in.
    <div className="color-picker" style={{ '--hue': `hsl(${hsv.h} 100% 50%)`, '--picked': value }} onTouchStart={(e) => e.stopPropagation()}>
      <div className="cp-square" {...square}>
        <input type="range" className="sr-only" aria-label="Color strength" min={0} max={100} value={Math.round(hsv.s * 100)}
          aria-valuetext={percent(hsv.s)} onChange={(e) => set({ s: e.target.value / 100 })} />
        <input type="range" className="sr-only" aria-label="Brightness" min={0} max={100} value={Math.round(hsv.v * 100)}
          aria-valuetext={percent(hsv.v)} onChange={(e) => set({ v: e.target.value / 100 })} />
        <span className="cp-thumb" aria-hidden="true" style={{ '--across': hsv.s, left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
      </div>
      <div className="cp-bar" {...bar}>
        <input type="range" className="sr-only" aria-label="Color" min={0} max={360} value={Math.round(hsv.h)}
          aria-valuetext={hueName(hsv.h)} onChange={(e) => set({ h: Number(e.target.value) })} />
        <div className="cp-rainbow" data-track><span className="cp-thumb" aria-hidden="true" style={{ '--across': hsv.h / 360, left: `${(hsv.h / 360) * 100}%` }} /></div>
      </div>
      <label className="cp-code">
        Color code
        <input value={draft ?? value} onChange={(e) => type(e.target.value)} onBlur={settle} maxLength={9}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); settle(); } }}
          autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} />
      </label>
    </div>
  );
}

// Pointer handlers for a surface you press or drag anywhere on. onMove gets the place as 0–1 across and
// down the surface, or its [data-track] when it has one, which is narrower than the area you can press.
function useDrag(onMove) {
  const id = useRef(null);
  const [held, setHeld] = useState(false);
  const at = (e) => {
    const r = (e.currentTarget.querySelector('[data-track]') || e.currentTarget).getBoundingClientRect();
    const part = (n, start, size) => Math.min(1, Math.max(0, (n - start) / (size || 1)));
    onMove(part(e.clientX, r.left, r.width), part(e.clientY, r.top, r.height));
  };
  const end = (e) => {
    if (id.current !== e.pointerId) return;
    id.current = null;
    setHeld(false);
  };
  return {
    'data-held': held || undefined,
    onPointerDown(e) {
      if (e.button || !e.isPrimary) return;
      id.current = e.pointerId;
      setHeld(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      e.currentTarget.querySelector('input').focus({ preventScroll: true, focusVisible: false }); // arrow keys work next
      at(e);
    },
    onMouseDown: (e) => e.preventDefault(), // or the browser takes the focus back
    onPointerMove(e) { if (id.current === e.pointerId) at(e); },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}

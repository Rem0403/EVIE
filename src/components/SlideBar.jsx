import { useEffect, useRef, useState } from 'react';

// The bar both dose sliders slide on, moving like beui.dev's Range Sliders (Stepped for strengths, Fluid
// for ml; MIT License, © 2026 Saurabh Chauhan), redrawn in CSS under "Strength slider" in styles.css.
//
// An invisible native range input covers it, for the keyboard and for screen readers, which ask what is
// under a finger. Fingers and the mouse are handled here, because an iPhone moves a native slider only by
// its thumb, and an Android phone moves it at the first touch, even when that touch is the start of a
// scroll. Here a tap or a sideways drag works anywhere on the bar, and a scroll that starts on it, or a
// touch that stops a moving page, never changes the dose.
const SIDEWAYS = 6; // px a finger moves across before it's sliding, not tapping or scrolling

// value: a number, or text that may be empty (nothing set yet). stops: the values that get a dot.
export default function SlideBar({ value, onChange, max, step = 1, stops, label, valueText }) {
  const input = useRef(null);
  const press = useRef(null); // { id, x, y, since, at, sliding, undo }; id is null once the finger is up
  const scrolled = useRef(-Infinity); // when anything on the page last scrolled
  const [held, setHeld] = useState(false);
  const shown = Math.min(max, Math.max(0, Number(value) || 0));

  const slideTo = (x) => {
    const p = press.current;
    const el = input.current;
    el.focus({ preventScroll: true, focusVisible: false }); // a phone's keyboard closes; the arrow keys work next
    const first = el.getBoundingClientRect().left + el.clientLeft; // the stops start and end at its borders
    const next = Math.round((Math.min(1, Math.max(0, (x - first) / el.clientWidth)) * max) / step) * step;
    if (next === p.at) return;
    p.at = next; // not value: a finger can move again before the last change has reached it
    p.undo ??= () => onChange(value); // everything as it was before the first change
    onChange(next);
  };
  const down = (e) => {
    if (e.button || !e.isPrimary) return;
    const mouse = e.pointerType === 'mouse';
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, since: performance.now(), at: Number(value), sliding: mouse };
    setHeld(true);
    if (!mouse) return; // a finger may be about to scroll, so wait and see
    e.currentTarget.setPointerCapture?.(e.pointerId);
    slideTo(e.clientX);
  };
  const move = (e) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    const across = Math.abs(e.clientX - p.x);
    p.sliding ||= across >= SIDEWAYS && across > Math.abs(e.clientY - p.y);
    if (p.sliding) slideTo(e.clientX);
  };
  const up = (e) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    // A tap: the finger stayed where it was, on a page that was standing still.
    if (!p.sliding && Math.abs(e.clientY - p.y) < 15 && p.since - scrolled.current > 150) slideTo(p.x);
    letGo();
  };
  // The phone took the touch over, to scroll for example: the dose goes back to what it was, along with
  // anything the slide filled in on the way (undo calls the onChange from before it).
  const cancel = (e) => {
    if (press.current?.id !== e.pointerId) return;
    press.current.undo?.();
    letGo();
  };
  const letGo = () => {
    const p = press.current;
    p.id = null;
    p.sliding = false;
    setHeld(false);
    setTimeout(() => { if (press.current === p) press.current = null; }); // a native slider may still answer this touch
  };

  useEffect(() => {
    const el = input.current;
    // Once a finger is sliding, drifting up or down must not scroll the page. Chrome sees to that itself;
    // this is for browsers that don't. Added by hand because React's own touchmove can't stop a scroll.
    const hold = (e) => { if (press.current?.sliding && e.cancelable) e.preventDefault(); };
    const onScroll = () => { scrolled.current = performance.now(); };
    el.addEventListener('touchmove', hold, { passive: false });
    window.addEventListener('scroll', onScroll, { capture: true, passive: true }); // capture: sheets scroll too
    window.visualViewport?.addEventListener('scroll', onScroll); // and a page that's zoomed in
    return () => {
      el.removeEventListener('touchmove', hold);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.visualViewport?.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className="strength-track" data-held={held || undefined} style={{ '--at': shown / max }}>
      <input ref={input} type="range" min={0} max={max} step={step} value={shown} aria-label={label} aria-valuetext={valueText}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
        onLostPointerCapture={(e) => { if (press.current?.id === e.pointerId) letGo(); }}
        onMouseDown={(e) => e.preventDefault()}
        onChange={(e) => { if (!press.current) onChange(Number(e.target.value)); }} />
      <div className="strength-rail" aria-hidden="true">
        {stops.map((s) => <span key={s} className="strength-dot" style={{ '--at': s / max }} />)}
        <div className="strength-carry"><span className="strength-fill" /><span className="strength-handle" /></div>
      </div>
    </div>
  );
}

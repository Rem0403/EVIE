// The opening screen: EVIE's brain and bolt fills up while the app loads. It's markup in index.html, over
// #root, so it's there before any script and keeps moving while the app starts underneath.
// Easy on the eyes on purpose: one slow rise, no loop, no pulse, and one fade into the app.
const FADE_MS = 500;

// Each layer is put where it will end up, and only then animated there. So once an animation is over, nothing
// but the finished picture can show: an iPhone went back to the slow rise underneath, half full, before the fade.
function moveTo(layer, style, from, duration, next) {
  Object.assign(layer.style, { animation: 'none', ...style });
  const [key] = Object.keys(style);
  layer.animate({ [key]: [from, style[key]] }, { duration, easing: 'ease-in-out' }).onfinish = next;
}

// The app is ready: fill up the rest, then fade away. skip: no waiting for the fill (a seizure is being timed).
export function finishSplash({ skip = false } = {}) {
  const el = document.getElementById('splash');
  if (!el || el.dataset.leaving) return;
  if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.remove();
    return;
  }
  el.dataset.leaving = 'yes';

  const fade = () => {
    if (el.dataset.leaving === 'fading') return;
    el.dataset.leaving = 'fading';
    el.style.pointerEvents = 'none'; // taps reach the app from here on
    moveTo(el, { opacity: '0' }, '1', FADE_MS, () => el.remove());
  };
  setTimeout(() => el.remove(), 4000); // whatever happens, it never stays in the way
  if (skip) {
    fade();
    return;
  }

  // From wherever the level is now. Two layers move by the same amount in opposite directions, so the level
  // rises while the symbol stays put.
  const level = el.querySelector('.splash-level');
  const mark = level.firstElementChild;
  const [levelAt, markAt] = [level, mark].map((layer) => getComputedStyle(layer).transform);
  const left = Math.min(1, Math.abs(new DOMMatrix(levelAt).m42) / (level.offsetHeight || 1));
  const duration = 400 + 500 * left;
  moveTo(mark, { transform: 'translateY(0)' }, markAt, duration);
  moveTo(level, { transform: 'translateY(0)' }, levelAt, duration, () => setTimeout(fade, 100)); // a moment to see it full
  el.addEventListener('pointerdown', fade); // in a hurry: a tap goes straight in
}

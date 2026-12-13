// A finished touch that's clearly sideways: 'left' or 'right', else null. Needs 60px of travel and
// twice as much sideways as up-down, so scrolling the page never counts as a swipe.
export function swipeDirection(dx, dy) {
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return null;
  return dx < 0 ? 'left' : 'right';
}

// True when a touch starts on something that scrolls or slides sideways itself (tab rows,
// inputs, anything marked data-owns-swipe like the activity calendar and a day's entries),
// which should keep the swipe rather than change screens.
export function ownsSideways(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.matches('input, textarea, select, video, [data-owns-swipe]')) return true;
    if (n.scrollWidth > n.clientWidth && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
}

// Touch handlers for something that pages sideways itself (the calendar, a day's entries): finger
// moving left = next, right = previous, by the same rule as swipeDirection. Mark the element
// data-owns-swipe so the screen-level swipe leaves it alone.
export function swipeHandlers(onPrev, onNext) {
  let start = null;
  return {
    onTouchStart(e) {
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd(e) {
      if (!start) return;
      const t = e.changedTouches[0];
      const dir = swipeDirection(t.clientX - start.x, t.clientY - start.y);
      start = null;
      if (dir === 'left') onNext?.();
      if (dir === 'right') onPrev?.();
    },
  };
}

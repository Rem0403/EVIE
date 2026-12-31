// Which button of the bottom bar a screen belongs to: 'home', 'summary', 'log' (+) or 'more' (⋯).
// Like tabs on a phone, a page belongs to the button it was reached through, and so does every page
// opened from it: a goal opened from More → Goals is still More, and the same page opened from a card
// on Home is Home's.
export function tabOf(screen) {
  if (screen.name === 'timeline') return 'home';
  if (screen.name === 'summary') return 'summary';
  return screen.tab || 'home';
}

// The screen to move to from `from`. tab: the button it was opened with, when it was the bar's own.
// visit is new each time, so a page that's opened from itself (+ → Medication, then + → Sleep) starts over.
export const openFrom = (from, next, tab) => ({ ...next, tab: tab || tabOf(from), visit: (from.visit || 0) + 1 });

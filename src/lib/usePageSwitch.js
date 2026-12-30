import { useEffect, useState } from 'react';

export const PAGE_SWITCH_MS = 350;

// Never held back, not even briefly: these are opened during a seizure.
const INSTANT = ['seizure', 'emergency'];

// True for a moment after moving to another page, while its skeleton shows. Goes by the page's name,
// so changing something within a page (the care summary's range) doesn't count as a switch.
// A screen with `instant` skips it, for jumps to a spot on the page that must already be there.
export function usePageSwitch(screen) {
  const [shown, setShown] = useState(screen.name);
  const skip = INSTANT.includes(screen.name) || !!screen.instant;
  const switching = shown !== screen.name && !skip;

  useEffect(() => {
    if (shown === screen.name) return undefined;
    if (skip) {
      setShown(screen.name);
      return undefined;
    }
    const t = setTimeout(() => setShown(screen.name), PAGE_SWITCH_MS);
    return () => clearTimeout(t);
  }, [screen.name, skip, shown]);

  return switching;
}

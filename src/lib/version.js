// When this copy of the app was built, so a phone showing an old copy is easy to spot.
// Vite stamps __BUILD_TIME__ in at build time (see vite.config.js); dev servers stamp their start time.
/* global __BUILD_TIME__ */
export const BUILD_TIME = __BUILD_TIME__;

export function versionText(iso = BUILD_TIME) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `Version: built ${date}, ${time}`;
}

// The page's main script has a new name in every build, so a different one on the server means a newer version.
const MAIN = /\/assets\/index-[\w-]+\.js/;

// Is the site's version newer than the one open? No, if there's no signal or it can't tell.
export async function hasUpdate() {
  const open = document.querySelector('script[src*="/assets/index-"]')?.src.match(MAIN)?.[0];
  if (!open) return false; // the dev server
  try {
    const res = await fetch('/', { cache: 'no-store' });
    const latest = res.ok && (await res.text()).match(MAIN)?.[0];
    return Boolean(latest) && latest !== open;
  } catch {
    return false;
  }
}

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

// Demo circles that have ended but may not be deleted from the server yet: { id, joinCode } each. Kept on this phone,
// through clearing it too (lib/wipe.js), so a deletion cut off by closing EVIE or losing signal is finished next time.
export const ENDED_DEMOS_KEY = 'evie.endedDemos';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(ENDED_DEMOS_KEY));
    return Array.isArray(saved) ? saved.filter((d) => typeof d?.id === 'string' && d.id) : [];
  } catch {
    return [];
  }
}

function save(demos) {
  try {
    if (demos.length) localStorage.setItem(ENDED_DEMOS_KEY, JSON.stringify(demos));
    else localStorage.removeItem(ENDED_DEMOS_KEY);
  } catch {
    /* storage unavailable: that demo's made-up data stays on the server */
  }
}

export const addEndedDemo = ({ id, joinCode }) => save([...load().filter((d) => d.id !== id), { id, joinCode }]);

// Deletes them in the background. remove(demo) deletes one; the server refusing means it's already gone, or it belongs
// to an account this phone has since left, so there's nothing more to do here. Any other failure is tried again next time.
export async function deleteEndedDemos(remove) {
  for (const demo of load()) {
    try {
      await remove(demo);
    } catch (err) {
      if (err.code !== 'permission-denied') {
        console.warn('demo not deleted yet', err);
        continue;
      }
    }
    save(load().filter((d) => d.id !== demo.id)); // read again: another demo may have ended meanwhile
  }
}

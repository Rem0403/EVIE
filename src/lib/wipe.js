import { ENDED_DEMOS_KEY } from './endedDemos.js';
import { MEDIA_DB } from './mediaStore.js';

// What stays on the phone after it's cleared: how the app looks, and which ended demos are still to be deleted.
const KEEP = ['evie.theme', 'evie.palette', ENDED_DEMOS_KEY];
const NOTICE = 'evie.notice';
const CLEAR_COPY = 'evie.clearCopy';

// EVIE's own saved settings (session, seizure draft, checklist state), except what's in KEEP.
export function clearEvieStorage(storage = localStorage) {
  try {
    const keys = [];
    for (let i = 0; i < storage.length; i++) keys.push(storage.key(i));
    for (const k of keys) if (k?.startsWith('evie.') && !KEEP.includes(k)) storage.removeItem(k);
  } catch {
    /* storage unavailable: nothing saved to clear */
  }
}

// The clips, photos and files kept only on this phone.
export function deleteMediaDatabase(idb = globalThis.indexedDB) {
  return new Promise((resolve) => {
    if (!idb) return resolve(false);
    const req = idb.deleteDatabase(MEDIA_DB);
    req.onsuccess = () => resolve(true);
    req.onerror = () => resolve(false);
    req.onblocked = () => resolve(false); // finishes once the page reloads and nothing holds it open
  });
}

// Asks for Firestore's offline copy to be cleared when EVIE next opens (clearUnopenedFirestore in firebase.js).
export function clearCopyNextOpen() {
  try { localStorage.setItem(CLEAR_COPY, '1'); } catch { /* the copy stays until this phone is next cleared */ }
}

export function takeClearCopy() {
  try {
    const asked = localStorage.getItem(CLEAR_COPY) === '1';
    localStorage.removeItem(CLEAR_COPY);
    return asked;
  } catch {
    return false;
  }
}

// A message for the welcome screen after the reload that follows clearing.
export function setNextNotice(text) {
  try { sessionStorage.setItem(NOTICE, text); } catch { /* shown nowhere; the phone is still cleared */ }
}

export function takeNotice() {
  try {
    const text = sessionStorage.getItem(NOTICE) || '';
    sessionStorage.removeItem(NOTICE);
    return text;
  } catch {
    return '';
  }
}

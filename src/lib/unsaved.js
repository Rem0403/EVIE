import { useEffect } from 'react';

// Leaving a long form by the bar at the bottom used to drop what was typed without a word.
// The form says when it has unsaved changes; the bar asks first. The seizure timer never asks.
let unsaved = false;

export function useUnsaved(dirty) {
  useEffect(() => {
    unsaved = dirty;
    return () => { unsaved = false; };
  }, [dirty]);
}

// True when it's fine to leave: nothing unsaved, or they said so.
export const okToLeave = () => !unsaved || window.confirm("Leave without saving? Your changes to this page will be lost.");

import { useEffect, useState } from 'react';
import { hasUpdate } from '../lib/version.js';

// An app on the Home Screen can stay open for days, so it looks for a newer EVIE when it opens and each time
// someone comes back to it. App shows this on Home only: it never interrupts a form or the seizure timer.
export default function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const look = () => {
      if (document.visibilityState === 'visible') hasUpdate().then((yes) => live && yes && setReady(true));
    };
    look();
    document.addEventListener('visibilitychange', look);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  if (!ready) return null;
  return (
    <p className="demo-banner no-print" role="status">
      <strong>New version</strong>
      <button className="btn small" aria-label="Update EVIE" onClick={() => location.reload()}>Update</button>
    </p>
  );
}

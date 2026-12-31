import { useState } from 'react';
import { noticeState, turnOffNotice, turnOnNotice } from '../lib/timerNotice.js';

// Only why it can't be turned on.
const WHY_NOT = {
  blocked: 'Notifications are blocked in your phone’s settings',
  unsupported: 'On iPhone, add EVIE to your home screen first',
};

// The row in More that turns it on, well before it's needed.
export default function TimerNotice() {
  const [state, setState] = useState(noticeState);
  const can = state === 'on' || state === 'off';
  return (
    <button className="list-row" role="switch" aria-checked={state === 'on'} disabled={!can}
      onClick={async () => setState(state === 'on' ? turnOffNotice() : await turnOnNotice())}>
      <span>Seizure timer on lock screen{WHY_NOT[state] && <span className="list-sub">{WHY_NOT[state]}</span>}</span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}

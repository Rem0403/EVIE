import { useEffect, useRef, useState } from 'react';
import { createCircle } from '../data/circles.js';
import { withTimeout } from '../lib/timeout.js';
import PhotoPicker from '../components/PhotoPicker.jsx';
import Icon from '../components/Icon.jsx';
import CircleIconPicker from '../components/CircleIconPicker.jsx';
import { DEFAULT_ICON } from '../lib/circleIcon.js';
import InvolvementPicker from '../components/InvolvementPicker.jsx';
import Tabs from '../components/Tabs.jsx';
import { cleanEmergencyNumber, guessEmergencyNumber } from '../lib/emergencyNumber.js';
import { cleanInvolvement, HELPER_OPTIONS } from '../lib/involvement.js';

const NETWORK_TIMEOUT_MS = 15000;
const STEPS = ['icon', 'names'];
const WHO = [['them', 'Someone else'], ['me', 'Me']];
const OFFLINE = "You're offline. Connect to the internet and try again.";

// The photo to save with a new member record. '' is saved only when a Google picture was offered
// and turned down, so it isn't added back automatically; with nothing chosen, nothing is saved.
export const photoToSave = (photo, googlePhoto) => photo || (googlePhoto ? '' : undefined);

// Starting a circle: its icon, then names. Nothing is saved until the end, so leaving halfway doesn't leave an
// empty circle behind. Everything else is asked once the circle exists (screens/Onboarding.jsx).
// googlePhoto: your Google picture, if signed in with Google; it's offered as your photo.
export default function Setup({ uid, googlePhoto = '', onCreated, onCancel }) {
  const [step, setStep] = useState('icon');
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [name, setName] = useState('');
  const [personName, setPersonName] = useState('');
  const [who, setWho] = useState('them');
  const [emergencyNumber, setEmergencyNumber] = useState(guessEmergencyNumber);
  const [photo, setPhoto] = useState(googlePhoto);
  // Whoever starts a circle is usually caring for the person, so that answer comes chosen.
  const [involved, setInvolved] = useState({ involvement: 'care', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = useRef(null);
  const forSelf = who === 'me';
  const person = (forSelf ? name : personName).trim();

  // Each step starts at the top, with its heading announced to screen readers.
  useEffect(() => {
    window.scrollTo?.(0, 0);
    title.current?.focus();
  }, [step]);

  function go(next) {
    setError('');
    setStep(next);
  }

  async function create(e) {
    e.preventDefault();
    const [involvement, problem] = forSelf ? [{ involvement: 'self' }, ''] : cleanInvolvement(involved.involvement, involved.note);
    const [number, numberProblem] = cleanEmergencyNumber(emergencyNumber);
    if (problem || numberProblem) {
      setError(problem || numberProblem);
      return;
    }
    if (!navigator.onLine) {
      setError(OFFLINE);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const circle = await withTimeout(createCircle({
        uid,
        displayName: name.trim(),
        personName: person,
        photo: photoToSave(photo, googlePhoto),
        icon: icon.icon,
        iconColor: icon.iconColor,
        iconPhoto: icon.iconPhoto || undefined,
        involvement,
        emergencyNumber: number,
      }), NETWORK_TIMEOUT_MS);
      onCreated(circle, name.trim(), involvement.involvement);
    } catch (err) {
      console.error(err);
      setError("Couldn't create the circle. Check your connection and try again.");
      setBusy(false);
    }
  }

  const top = (onBack) => (
    <div className="spread">
      <button type="button" className="btn ghost small" disabled={busy} onClick={onBack}><Icon name="back" size={16} />Back</button>
      <p className="muted small setup-step" aria-live="polite">Step {STEPS.indexOf(step) + 1} of {STEPS.length}</p>
    </div>
  );

  if (step === 'icon') {
    return (
      <form className="stack" onSubmit={(e) => { e.preventDefault(); go('names'); }}>
        {top(onCancel)}
        <h1 ref={title} tabIndex={-1}>Choose a circle icon</h1>
        <CircleIconPicker value={icon} onChange={setIcon} />
        <button className="btn primary big">Next</button>
      </form>
    );
  }

  return (
    <form className="stack log-lined setup-names" onSubmit={create}>
      {top(() => go('icon'))}
      <h1 ref={title} tabIndex={-1}>Start a care circle</h1>
      <div className="who-row">
        <span className="field-label" aria-hidden="true">Who it’s for</span>
        <Tabs id="who" label="Who it’s for" options={WHO} value={who} onChange={(next) => { setWho(next); setError(''); }} radio />
      </div>
      {!forSelf && (
        <label>
          <span className="req">Their name</span>
          <input value={personName} onChange={(e) => setPersonName(e.target.value)} placeholder="First name" required maxLength={30} />
        </label>
      )}
      <label>
        <span className="req">Your name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" required maxLength={30} />
      </label>
      <div className="lined-row" role="group" aria-label="Your photo">
        <span className="field-label">Your photo</span>
        <PhotoPicker name={name} photo={photo} googlePhoto={googlePhoto} onChange={setPhoto} compact />
      </div>
      {!forSelf && (
        <InvolvementPicker options={HELPER_OPTIONS} value={involved.involvement} note={involved.note}
          onChange={(next) => { setInvolved(next); setError(''); }} />
      )}
      <label>
        <span className="req">Emergency number</span>
        <input type="tel" value={emergencyNumber} onChange={(e) => { setEmergencyNumber(e.target.value); setError(''); }} placeholder="e.g. 911" required maxLength={10} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big" disabled={busy}>{busy ? 'Creating…' : 'Create circle'}</button>
    </form>
  );
}

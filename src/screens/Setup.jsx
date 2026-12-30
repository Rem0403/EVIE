import { useEffect, useRef, useState } from 'react';
import { createCircle } from '../data/circles.js';
import { cleanContacts, planIdError } from '../lib/careplan.js';
import { cleanMeds } from '../lib/meds.js';
import { photoChanges } from '../lib/medPhotos.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { withTimeout } from '../lib/timeout.js';
import ContactsEditor, { blankContact } from '../components/ContactsEditor.jsx';
import MedsEditor, { blankMed } from '../components/MedsEditor.jsx';
import PhotoPicker from '../components/PhotoPicker.jsx';
import Icon from '../components/Icon.jsx';
import CircleIconPicker from '../components/CircleIconPicker.jsx';
import { DEFAULT_ICON } from '../lib/circleIcon.js';
import InvolvementPicker from '../components/InvolvementPicker.jsx';
import { cleanInvolvement } from '../lib/involvement.js';

const NETWORK_TIMEOUT_MS = 15000;
const STEPS = ['icon', 'names', 'team', 'meds'];
const OFFLINE = "You're offline. Connect to the internet and try again.";

// The photo to save with a new member record. '' is saved only when a Google picture was offered
// and turned down, so it isn't added back automatically; with nothing chosen, nothing is saved.
export const photoToSave = (photo, googlePhoto) => photo || (googlePhoto ? '' : undefined);

// A medication row counts once something is typed in it (every new row starts with an 8 AM time).
const isFilled = (m) => [m.name, m.dose, m.purpose, m.notes, m.photoId].some((v) => v?.trim());

// Starting a circle, one short step at a time: its icon, names, who helps care, daily medications.
// Nothing is saved until the last step, so leaving halfway doesn't leave an empty circle behind.
// Everything after the names can be skipped and added later in the care plan.
// googlePhoto: your Google picture, if signed in with Google; it's offered as your photo.
export default function Setup({ uid, googlePhoto = '', onCreated, onCancel }) {
  const [step, setStep] = useState('icon');
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [name, setName] = useState('');
  const [personName, setPersonName] = useState('');
  const [photo, setPhoto] = useState(googlePhoto);
  // Whoever starts a circle is usually caring for the person, so that answer comes chosen.
  const [involved, setInvolved] = useState({ involvement: 'care', note: '' });
  const [contacts, setContacts] = useState(() => [blankContact()]);
  const [meds, setMeds] = useState(() => [blankMed()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = useRef(null);
  const person = personName.trim();

  // Each step starts at the top, with its heading announced to screen readers.
  useEffect(() => {
    window.scrollTo?.(0, 0);
    title.current?.focus();
  }, [step]);

  function go(next) {
    setError('');
    setStep(next);
  }

  function checkTeam(list) {
    const [cleaned, err] = cleanContacts(list);
    return err ? [null, err] : [cleaned, planIdError({}, [], cleaned)];
  }

  function nextFromTeam(e) {
    e.preventDefault();
    const [, err] = checkTeam(contacts);
    if (err) setError(err);
    else go('meds');
  }

  async function create(medRows) {
    const [cleanedContacts, contactErr] = checkTeam(contacts);
    const [cleanedMeds, medErr] = cleanMeds(medRows.filter(isFilled));
    const problem = contactErr || medErr || planIdError({}, cleanedMeds, []);
    if (problem) {
      setError(problem);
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
        profile: cleanedContacts.length ? { contacts: cleanedContacts } : undefined,
        meds: cleanedMeds.length ? cleanedMeds : undefined,
        photo: photoToSave(photo, googlePhoto),
        icon: icon.icon,
        iconColor: icon.iconColor,
        iconPhoto: icon.iconPhoto || undefined,
        involvement: cleanInvolvement(involved.involvement, involved.note)[0],
      }), NETWORK_TIMEOUT_MS);
      saveMedPhotos(circle.id, uid, photoChanges([], medRows)); // the circle has to exist first
      onCreated(circle, name.trim());
    } catch (err) {
      console.error(err);
      setError("Couldn't create the circle. Check your connection and try again.");
      setBusy(false);
    }
  }

  const progress = (
    <p className="muted small setup-step" aria-live="polite">Step {STEPS.indexOf(step) + 1} of {STEPS.length}</p>
  );

  if (step === 'icon') {
    return (
      <form className="stack" onSubmit={(e) => { e.preventDefault(); go('names'); }}>
        <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onCancel}><Icon name="back" size={16} />Back</button>
        {progress}
        <h1 ref={title} tabIndex={-1}>Choose an icon for the circle</h1>
        <p className="muted">Everyone in the circle sees it on the home screen.</p>
        <CircleIconPicker value={icon} onChange={setIcon} />
        <button className="btn primary big">Next</button>
      </form>
    );
  }

  if (step === 'names') {
    return (
      <form className="stack" onSubmit={(e) => {
        e.preventDefault();
        const [, err] = cleanInvolvement(involved.involvement, involved.note);
        if (err) setError(err);
        else go('team');
      }}>
        <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => go('icon')}><Icon name="back" size={16} />Back</button>
        {progress}
        <h1 ref={title} tabIndex={-1}>Start a care circle</h1>
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Remy" required maxLength={30} />
        </label>
        <fieldset className="photo-field">
          <legend>Your photo <span className="muted">(optional)</span></legend>
          <PhotoPicker name={name} photo={photo} googlePhoto={googlePhoto} onChange={setPhoto} size={80} />
        </fieldset>
        <label>
          Who is this circle for?
          <input value={personName} onChange={(e) => setPersonName(e.target.value)} placeholder="Their first name" required maxLength={30} />
        </label>
        <InvolvementPicker legend="How are you involved with them?" value={involved.involvement} note={involved.note} onChange={(next) => { setInvolved(next); setError(''); }} />
        {error && <p className="error">{error}</p>}
        <button className="btn primary big">Next</button>
      </form>
    );
  }

  if (step === 'team') {
    return (
      <form className="stack" onSubmit={nextFromTeam}>
        <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={() => go('names')}><Icon name="back" size={16} />Back</button>
        {progress}
        <h1 ref={title} tabIndex={-1}>Who helps care for {person}?</h1>
        <p className="muted">
          Family, caregivers, their doctor. Each shows on the emergency info with a call button. This doesn’t invite them.
        </p>
        <ContactsEditor contacts={contacts} onChange={setContacts} addLabel="+ Add someone" />
        {error && <p className="error">{error}</p>}
        <button className="btn primary big">Next</button>
        <button type="button" className="btn ghost" onClick={() => { setContacts([]); go('meds'); }}>Skip for now</button>
      </form>
    );
  }

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); create(meds); }}>
      <button type="button" className="btn ghost small" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => go('team')}><Icon name="back" size={16} />Back</button>
      {progress}
      <h1 ref={title} tabIndex={-1}>{person}’s daily medications</h1>
      <p className="muted">
        Everyone sees which doses were given and by whom. You can change these later in the care plan.
      </p>
      <MedsEditor meds={meds} onChange={setMeds} />
      {error && <p className="error">{error}</p>}
      <button className="btn primary big" disabled={busy}>{busy ? 'Creating…' : 'Create circle'}</button>
      <button type="button" className="btn ghost" disabled={busy} onClick={() => create([])}>Skip and create circle</button>
    </form>
  );
}

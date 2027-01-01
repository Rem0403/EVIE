import { useEffect, useRef, useState } from 'react';
import { updateCircle } from '../data/circles.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { cleanContacts, planIdError } from '../lib/careplan.js';
import { circleIconOf } from '../lib/circleIcon.js';
import { photoChanges } from '../lib/medPhotos.js';
import { cleanMeds } from '../lib/meds.js';
import { showToast } from '../lib/toast.js';
import { CircleIcon } from '../components/CircleIconPicker.jsx';
import ContactsEditor, { blankContact } from '../components/ContactsEditor.jsx';
import { InviteCode } from '../components/InviteCode.jsx';
import Icon from '../components/Icon.jsx';
import MedsEditor, { blankMed } from '../components/MedsEditor.jsx';

const STEPS = ['invite', 'team', 'meds'];

// A medication row counts once something is typed in it (every new row starts with an 8 AM time).
const isFilled = (m) => [m.name, m.dose, m.purpose, m.notes, m.photoId].some((v) => v?.trim());

// Right after starting a circle: invite people, then who else helps, then daily medications. The circle already
// exists, so each step is saved as it's finished and any of them can be skipped (the care plan has them all).
// at: { step, contacts, meds } from lib/onboarding.js. onChange(patch) keeps it, and onDone() goes to Home.
export default function Onboarding({ circle, me, forSelf = false, at, onChange, onDone }) {
  const { step } = at;
  const contacts = at.contacts || (circle.profile?.contacts?.length ? circle.profile.contacts : [blankContact()]);
  const meds = at.meds || (circle.meds?.length ? circle.meds : [blankMed()]);
  const [error, setError] = useState('');
  const title = useRef(null);
  const person = circle.personName;

  // Each step starts at the top, with its heading announced to screen readers.
  useEffect(() => {
    window.scrollTo?.(0, 0);
    title.current?.focus();
  }, [step]);

  const go = (next) => {
    setError('');
    if (next) onChange({ step: next });
    else onDone();
  };

  // Queued like entries, so it works offline too.
  const save = (patch) => updateCircle(circle.id, patch).catch((err) => {
    console.error('onboarding', err);
    showToast("Couldn't save that. Add it in the care plan.");
  });

  function saveTeam(e) {
    e.preventDefault();
    const [cleaned, err] = cleanContacts(contacts);
    const problem = err || planIdError({}, [], cleaned);
    if (problem) {
      setError(problem);
      return;
    }
    if (cleaned.length || circle.profile?.contacts?.length) save({ 'profile.contacts': cleaned });
    go('meds');
  }

  function saveMeds(e) {
    e.preventDefault();
    const rows = meds.filter(isFilled);
    const [cleaned, err] = cleanMeds(rows);
    const problem = err || planIdError({}, cleaned, []);
    if (problem) {
      setError(problem);
      return;
    }
    if (cleaned.length || circle.meds?.length) {
      save({ meds: cleaned });
      saveMedPhotos(circle.id, me.uid, photoChanges(circle.meds, rows));
    }
    go(null);
  }

  const top = (
    <div className="spread onboard-top">
      {step === 'invite'
        ? <span />
        : <button type="button" className="btn ghost small" onClick={() => go(STEPS[STEPS.indexOf(step) - 1])}><Icon name="back" size={16} />Back</button>}
      <p className="muted small setup-step" aria-live="polite">Step {STEPS.indexOf(step) + 1} of {STEPS.length}</p>
    </div>
  );
  const heading = (text) => <h1 ref={title} tabIndex={-1}>{text}</h1>;

  if (step === 'team') {
    return (
      <form className="stack" onSubmit={saveTeam}>
        {top}
        {heading(forSelf ? 'Who helps care for you?' : `Who else helps care for ${person}?`)}
        <ContactsEditor contacts={contacts} onChange={(rows) => onChange({ contacts: rows })} addLabel="+ Add someone" />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Save and continue</button>
        <button type="button" className="btn ghost" onClick={() => go('meds')}>Skip for now</button>
      </form>
    );
  }

  if (step === 'meds') {
    return (
      <form className="stack" onSubmit={saveMeds}>
        {top}
        {heading(forSelf ? 'Your daily medications' : `${person}’s daily medications`)}
        <MedsEditor meds={meds} onChange={(rows) => onChange({ meds: rows })} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big">Save and finish</button>
        <button type="button" className="btn ghost" onClick={() => go(null)}>Skip for now</button>
      </form>
    );
  }

  return (
    <section className="stack">
      {top}
      <CircleIcon icon={circleIconOf(circle)} size={72} />
      {heading('Circle created')}
      <InviteCode circle={circle} />
      <button type="button" className="btn big" onClick={() => go('team')}>Continue</button>
    </section>
  );
}

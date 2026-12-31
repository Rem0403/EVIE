import { useEffect, useRef, useState } from 'react';
import ChipGroup from './ChipGroup.jsx';
import MedFields from './MedFields.jsx';
import { blankMed } from './MedsEditor.jsx';
import { addMedicine } from '../data/entries.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { planIdError } from '../lib/careplan.js';
import { fromLocalInput, toLocalInput } from '../lib/format.js';
import { medChanges } from '../lib/medChanges.js';
import { photoChanges } from '../lib/medPhotos.js';
import { cleanMeds, sameMedName } from '../lib/meds.js';
import { showToast } from '../lib/toast.js';
import { useUnsaved } from '../lib/unsaved.js';

// Adds a medicine to the care plan's daily medications, from Log medication. It never logs a dose: "added" must
// not read as "given". As in the care plan, only one they just started goes on the timeline (MedChangeCheck.jsx).
// start: what was chosen from the list (MedicineBrowser.jsx), { entry } or { name }, if anything was.
export default function NewMedication({ circle, me, start, onAdded, onCancel }) {
  const meds = circle.meds || [];
  const [med, setMed] = useState(() => ({ ...blankMed(), name: start?.name || '' }));
  const [since, setSince] = useState(meds.length ? 'real' : 'fix'); // a first one is usually already taken
  const [when, setWhen] = useState(() => toLocalInput(Date.now()));
  const [error, setError] = useState('');
  const heading = useRef(null);
  useUnsaved(Boolean(med.name.trim() || med.dose || med.photo || med.purpose || med.notes));

  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);

  function build() {
    if (!med.name.trim()) return [null, 'Enter the medication name.'];
    const [cleaned, err] = cleanMeds([med]);
    const problem = err || planIdError({}, cleaned, []);
    if (problem) return [null, problem];
    const listed = meds.find((m) => sameMedName(m.name, cleaned[0].name));
    if (listed) return [null, `${listed.name} is already in the care plan. Change its dose or times there.`];
    if (since !== 'real') return [cleaned[0], null, []];
    const occurredAt = fromLocalInput(when);
    if (!occurredAt) return [null, 'Enter a valid time.'];
    if (occurredAt > Date.now()) return [null, 'The time can’t be in the future.'];
    return [cleaned[0], null, medChanges([], cleaned).map((c) => ({ type: 'medchange', occurredAt, createdBy: me.uid, createdByName: me.name, ...c }))];
  }

  function save(e) {
    e.preventDefault();
    const [added, err, entries] = build();
    if (err) {
      setError(err);
      return;
    }
    addMedicine(circle.id, added, entries).catch((err2) => {
      console.error('add medicine', err2);
      showToast(`Couldn’t add ${added.name}. Try again.`);
    });
    saveMedPhotos(circle.id, me.uid, photoChanges([], [med]));
    showToast(`${added.name} added to the care plan`);
    onAdded();
  }

  return (
    <form className="stack log-lined" onSubmit={save}>
      <h1 ref={heading} tabIndex={-1} className="med-check-title">New medication</h1>
      <MedFields start={start?.entry} med={med} photo={med.photo} onChange={(patch) => { setError(''); setMed((m) => ({ ...m, ...patch })); }} />
      <ChipGroup className="even" options={[['real', 'Just started'], ['fix', 'Already taking it']]} value={since} onChange={setSince} />
      {since === 'real' && (
        <label>
          Started
          <span className="when-box"><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></span>
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big">Add medication</button>
      <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
    </form>
  );
}

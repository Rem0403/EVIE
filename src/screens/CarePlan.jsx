import { useEffect, useState } from 'react';
import ChipGroup from '../components/ChipGroup.jsx';
import { COMMUNICATION, DIAGNOSES, fromLocalInput, toLocalInput } from '../lib/format.js';
import { cleanMeds } from '../lib/meds.js';
import { cleanContacts, planIdError } from '../lib/careplan.js';
import { cleanEmergencyNumber, emergencyNumberOf } from '../lib/emergencyNumber.js';
import { updateCircle } from '../data/circles.js';
import { saveCircleWithEntries } from '../data/entries.js';
import { droppedSupply } from '../data/planMeds.js';
import { medChanges } from '../lib/medChanges.js';
import { showToast } from '../lib/toast.js';
import MedChangeCheck from '../components/MedChangeCheck.jsx';
import AttachmentUpload from '../components/AttachmentUpload.jsx';
import AttachmentList from '../components/AttachmentList.jsx';
import { removeAttachment, saveAttachments } from '../lib/attachments.js';
import ContactsEditor from '../components/ContactsEditor.jsx';
import MedsEditor from '../components/MedsEditor.jsx';
import { photoChanges } from '../lib/medPhotos.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { okToLeave, useUnsaved } from '../lib/unsaved.js';

// Firestore may hand back keys in a different order than they were saved, so compare with sorted keys.
// The family's own dropdown choices (lib/ownChoices.js) live in profile too, but aren't edited here.
const OWN = ['behaviorKind', 'behaviorBefore', 'behaviorHelped', 'sideEffects', 'seizureAfter'];
const ownChoices = (profile = {}) => Object.fromEntries(OWN.filter((k) => profile[k]).map((k) => [k, profile[k]]));
const planKey = (c) => JSON.stringify([{ ...c.profile, ...Object.fromEntries(OWN.map((k) => [k, 0])) }, c.meds || null], (_, v) =>
  (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

// "About {name}": emergency details, diagnoses, how they communicate, what helps, and the daily medication schedule.
// photos: the circle's medicine photos by id. toMeds: opened to add medications, so start there.
export default function CarePlan({ circle, me, photos, toMeds = false, onDone }) {
  const profile = circle.profile || {};
  const [diagnoses, setDiagnoses] = useState(profile.diagnoses || []);
  const [diagnosisOther, setDiagnosisOther] = useState(profile.diagnosisOther || '');
  const [communication, setCommunication] = useState(profile.communication || null);
  const [helps, setHelps] = useState(profile.helps || '');
  const [avoid, setAvoid] = useState(profile.avoid || '');
  const [allergies, setAllergies] = useState(profile.allergies || '');
  const [rescuePlan, setRescuePlan] = useState(profile.rescuePlan || '');
  const [emergencyNumber, setEmergencyNumber] = useState(emergencyNumberOf(circle));
  const [routine, setRoutine] = useState(profile.routine || '');
  const [contacts, setContacts] = useState(() => (profile.contacts || []).map((c) => ({ ...c })));
  const [meds, setMeds] = useState(() => (circle.meds || []).map((m) => ({ ...m, times: [...m.times] })));
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState(() => circle.documents || []);
  const [newFiles, setNewFiles] = useState([]);
  const [removedDocs, setRemovedDocs] = useState([]);
  // The plan as it was when this form opened, to notice someone else saving in the meantime.
  const [openedWith] = useState(() => planKey(circle));
  const [conflict, setConflict] = useState(false);
  // Set after Save when a medicine, dose or time is different: { changes, answers, when }.
  const [check, setCheck] = useState(null);

  const form = JSON.stringify([diagnoses, diagnosisOther, communication, helps, avoid, allergies, rescuePlan, emergencyNumber, routine, contacts, meds,
    documents.length, newFiles.length]);
  const [opened] = useState(form);
  useUnsaved(form !== opened);

  useEffect(() => {
    if (!toMeds) return;
    const heading = document.getElementById('plan-meds');
    heading?.scrollIntoView?.({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }, []);

  async function save(e) {
    e.preventDefault();
    const [cleaned, err] = cleanMeds(meds);
    const [cleanedContacts, contactErr] = cleanContacts(contacts);
    const [number, numberErr] = cleanEmergencyNumber(emergencyNumber);
    const next = {
      emergencyNumber: number,
      diagnoses,
      diagnosisOther: diagnosisOther.trim(),
      communication,
      helps: helps.trim(),
      avoid: avoid.trim(),
      allergies: allergies.trim(),
      rescuePlan: rescuePlan.trim(),
      routine: routine.trim(),
      contacts: cleanedContacts || [],
      ...ownChoices(circle.profile),
    };
    const problem = numberErr || err || contactErr || planIdError(next, cleaned, cleanedContacts);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    // circle stays live while the form is open; a change means another caregiver saved.
    if (!conflict && planKey(circle) !== openedWith) {
      setConflict(true);
      setCheck(null);
      return;
    }
    const changes = medChanges(circle.meds, cleaned);
    if (changes.length && JSON.stringify(changes) !== JSON.stringify(check?.changes)) {
      // A first list is usually what they already take.
      const answer = circle.meds?.length ? 'real' : 'fix';
      setCheck({ changes, answers: changes.map(() => answer), when: toLocalInput(Date.now()) });
      return;
    }
    const real = changes.filter((_, i) => check.answers[i] === 'real');
    const occurredAt = real.length ? fromLocalInput(check.when) : null;
    if (real.length && !occurredAt) {
      setError('Enter a valid time.');
      return;
    }
    if (occurredAt > Date.now()) {
      setError('The time can’t be in the future.');
      return;
    }
    let added = [];
    try {
      added = await saveAttachments(newFiles);
    } catch (storeErr) {
      console.error(storeErr);
      setError('Couldn\u2019t save the new documents on this phone (it may be out of space). Nothing was saved; try again.');
      return;
    }
    removedDocs.forEach((d) => removeAttachment(d.id));
    const docs = [...documents, ...added.map((d) => ({ ...d, on: me?.name || 'someone' }))];
    const patch = { profile: next, meds: cleaned, documents: docs, ...droppedSupply(circle.meds, cleaned) };
    const entries = real.map((c) => ({ type: 'medchange', occurredAt, createdBy: me.uid, createdByName: me.name, ...c }));
    (entries.length ? saveCircleWithEntries(circle.id, patch, entries) : updateCircle(circle.id, patch)).catch((err2) => {
      console.error('care plan save failed', err2);
      showToast('Couldn’t save the care plan. Try again.');
    });
    saveMedPhotos(circle.id, me?.uid, photoChanges(circle.meds, meds));
    onDone();
  }

  if (check) {
    return (
      <MedChangeCheck changes={check.changes} answers={check.answers} onAnswers={(answers) => setCheck({ ...check, answers })}
        when={check.when} onWhen={(when) => setCheck({ ...check, when })} error={error} onSave={save}
        onBack={() => { setError(''); setCheck(null); }} />
    );
  }

  return (
    <form className="stack" onSubmit={save}>
      <h1>About {circle.personName}</h1>

      <h2>In an emergency</h2>
      <label>
        Emergency number
        <input type="tel" value={emergencyNumber} onChange={(e) => setEmergencyNumber(e.target.value)} maxLength={10} required />
      </label>
      <label>
        Seizure plan (optional)
        <textarea value={rescuePlan} onChange={(e) => setRescuePlan(e.target.value)} maxLength={1000}
          placeholder="From the doctor: which rescue medication, how much, when" />
      </label>
      <label>
        Allergies (optional)
        <input value={allergies} onChange={(e) => setAllergies(e.target.value)} maxLength={300} placeholder="e.g. penicillin, latex, none known" />
      </label>
      <span className="field-label">Contacts</span>
      <ContactsEditor contacts={contacts} onChange={setContacts} />

      <h2 id="plan-meds" tabIndex={-1}>Daily medications</h2>
      <MedsEditor meds={meds} onChange={setMeds} photos={photos} />

      <h2>Documents</h2>
      <AttachmentList
        items={documents}
        label="Care plan documents"
        onRemove={(d) => { setDocuments(documents.filter((x) => x.id !== d.id)); setRemovedDocs([...removedDocs, d]); }}
      />
      <AttachmentUpload files={newFiles} onChange={setNewFiles} existingCount={documents.length} label="New documents" />

      <h2>Diagnoses</h2>
      <ChipGroup options={DIAGNOSES} value={diagnoses} onChange={setDiagnoses} multi />
      <label>
        Other diagnoses (optional)
        <input value={diagnosisOther} onChange={(e) => setDiagnosisOther(e.target.value)} maxLength={200} />
      </label>

      <h2>Communication</h2>
      <ChipGroup options={COMMUNICATION} value={communication} onChange={setCommunication} />

      <label>
        What helps
        <textarea value={helps} onChange={(e) => setHelps(e.target.value)} maxLength={1000} placeholder="e.g. headphones, a quiet room, a blue blanket" />
      </label>
      <label>
        What to avoid
        <textarea value={avoid} onChange={(e) => setAvoid(e.target.value)} maxLength={1000} placeholder="e.g. loud places, being touched without warning" />
      </label>
      <label>
        Daily routine (optional)
        <textarea value={routine} onChange={(e) => setRoutine(e.target.value)} maxLength={1000}
          placeholder="e.g. school 8 to 3, snack at 3:30, bath before bed, asleep by 8:30" />
      </label>

      {error && <p className="error">{error}</p>}
      {conflict && (
        <p className="error" role="alert">
          Someone else changed the care plan while you were editing. Saving now replaces their changes.
          Cancel and reopen it to see them, or tap Save again to keep yours.
        </p>
      )}
      <button className="btn primary big">{conflict ? 'Save mine anyway' : 'Save'}</button>
      <button type="button" className="btn ghost" onClick={() => okToLeave() && onDone()}>Cancel</button>
    </form>
  );
}

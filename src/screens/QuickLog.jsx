import { useEffect, useRef, useState } from 'react';
import ChipGroup from '../components/ChipGroup.jsx';
import MedicineBrowser from '../components/MedicineBrowser.jsx';
import MedicinePicker from '../components/MedicinePicker.jsx';
import MedPhotoField from '../components/MedPhotoField.jsx';
import NewMedication from '../components/NewMedication.jsx';
import RefillForm from '../components/RefillForm.jsx';
import DeleteButton from '../components/DeleteButton.jsx';
import PickMenu from '../components/PickMenu.jsx';
import PlanMeds, { MedFacts } from '../components/PlanMeds.jsx';
import {
  BEHAVIOR_BEFORE, BEHAVIOR_HELPED, BEHAVIOR_KINDS, BEHAVIOR_LENGTH, defaultSleepTimes, fromLocalInput, INTENSITY,
  MED_STATUS, SIDE_EFFECTS, SLEEP_QUALITY, toLocalInput, TYPE_META,
} from '../lib/format.js';
import { addEntry } from '../data/entries.js';
import { deleteLogged, logDose, removeMedicine } from '../data/planMeds.js';
import { saveMedPhotos } from '../data/medPhotos.js';
import { SHARED_PHOTO } from '../lib/medPhotos.js';
import { capitalName } from '../lib/medicines.js';
import { medKey } from '../lib/supply.js';
import { ownPicks } from '../lib/ownChoices.js';
import { showToast } from '../lib/toast.js';
import Icon from '../components/Icon.jsx';
import AttachmentUpload from '../components/AttachmentUpload.jsx';
import { saveAttachments } from '../lib/attachments.js';
import { findIdNumber, ID_NUMBER_MESSAGE } from '../lib/privacy.js';
import { GOAL_RESULTS, sortGoals } from '../lib/goals.js';


const LINED = ['med', 'sideeffect', 'behavior']; // labels beside their fields, to fit a phone's screen: .log-lined in styles.css

// What to do about the serious ones, from MedlinePlus's pages on levetiracetam, lamotrigine and phenytoin, which
// all say the same (docs/DECISIONS.md). Change the words only with a source. The pattern finds the same thing typed after "Other:".
const CALL_THE_DOCTOR = [
  ['rash', /\b(rash|hives)/i, 'Rash: call their doctor immediately.'],
  ['mood', /aggress|suicid|self.?harm|\b(hurt|harm|kill)(ing)? (him|her|them|my)sel/i, 'Aggression, or talk of hurting themselves: call their doctor right away.'],
];

// goals and goalId are for type 'goal': the goals to choose from, and the one to start on.
// medPhotos and onEditMeds are for type 'med': the care plan's medicine photos by id, and opening its medicines.
export default function QuickLog({ circle, me, type, entries, goals = [], goalId, medPhotos = {}, onEditMeds, onDone }) {
  const [now] = useState(() => Date.now());
  const meds = circle.meds || [];
  // Medication opens as the care plan's list; one of those, or another medicine, is logged from there.
  const [view, setView] = useState(type === 'med' ? 'list' : 'form'); // 'list' | 'form' | 'new' | 'refill'
  const [start, setStart] = useState(null); // a new medication, chosen from the list of all of them
  const [opened, setOpened] = useState(null); // the listed medicine being logged
  const planMed = opened && (meds.find((m) => medKey(m) === medKey(opened)) || opened); // as it is now
  const [stopped, setStopped] = useState(true); // when it's deleted: they stopped taking it, or it was a mistake
  const [changing, setChanging] = useState(false); // giving a different amount this time
  const heading = useRef(null);
  const shown = useRef(view);
  // What they take, to recognize on a label: the schedule matches a dose by the care plan's name. Never the last
  // one logged: a medicine that was deleted mustn't come back by itself.
  const usualMeds = meds.map((m) => ({ name: m.name, dose: m.dose || '', from: 'as in the care plan' }));
  const sleepDefaults = defaultSleepTimes(now);

  const [when, setWhen] = useState(toLocalInput(now));
  const [offered, setOffered] = useState(when); // the time it filled in itself
  const [medName, setMedName] = useState('');
  const [dose, setDose] = useState('');
  const [medPhoto, setMedPhoto] = useState('');
  const [status, setStatus] = useState('given');
  const [bed, setBed] = useState(toLocalInput(sleepDefaults.bedtime));
  const [wake, setWake] = useState(toLocalInput(sleepDefaults.wakeTime));
  const [quality, setQuality] = useState(2);
  const [kind, setKind] = useState('meltdown');
  const [before, setBefore] = useState([]);
  const [helped, setHelped] = useState([]);
  const [length, setLength] = useState(null);
  const [intensity, setIntensity] = useState(null);
  const [effects, setEffects] = useState([]);
  const [effectMed, setEffectMed] = useState(null);
  const planMeds = [...new Set(meds.map((m) => m.name))];
  const activeGoals = sortGoals(goals).filter((g) => g.status === 'active');
  const [goal, setGoal] = useState(() => goalId || (activeGoals.length === 1 ? activeGoals[0].id : null));
  const [result, setResult] = useState(null);
  // A good day has no before / what helped; the details are only for when they were struggling.
  const details = kind !== 'good_day';
  const [note, setNote] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [savedWithError, setSavedWithError] = useState('');

  // The button that changed the page is gone, so the focus goes to its title.
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    window.scrollTo?.(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [view]);

  function timeIsNow() {
    const time = toLocalInput(Date.now());
    setWhen(time);
    setOffered(time);
  }

  // Counting the bottle takes a minute or more, and a dose from before a count isn't taken off it. So the time
  // moves up to now, unless they set one.
  function afterRefill() {
    if (when === offered) timeIsNow();
    setView('form');
  }

  // med: one from the list, or null for another medicine.
  function openMed(med) {
    setOpened(med);
    setStopped(true);
    setMedName(med?.name || '');
    setDose(med?.dose || '');
    setMedPhoto('');
    setStatus('given');
    timeIsNow();
    setNote('');
    setChanging(false);
    setError('');
    setView('form');
  }

  const pickEffects = (list) => { setError(''); setEffects(list); };

  function build() {
    if (findIdNumber(note)) return [null, ID_NUMBER_MESSAGE];
    const base = { type, createdBy: me.uid, createdByName: me.name, note: note.trim() || undefined };
    if (type === 'sleep') {
      const bedtime = fromLocalInput(bed);
      const wakeTime = fromLocalInput(wake);
      if (!bedtime || !wakeTime) return [null, 'Enter both times.'];
      if (wakeTime <= bedtime) return [null, 'Wake time must be after bedtime.'];
      if (wakeTime > Date.now()) return [null, "Wake time can't be in the future."];
      return [{ ...base, occurredAt: wakeTime, bedtime, wakeTime, quality }];
    }
    const occurredAt = fromLocalInput(when);
    if (!occurredAt) return [null, 'Enter a valid time.'];
    if (type === 'med') {
      if (!medName.trim()) return [null, 'Enter the medication name.'];
      return [{ ...base, occurredAt, medName: capitalName(medName.trim()), dose: dose.trim() || undefined, status, photoStatus: medPhoto ? SHARED_PHOTO : undefined }];
    }
    if (type === 'sideeffect') {
      if (!effects.length) return [null, 'Choose what you noticed.'];
      return [{ ...base, occurredAt, effects, medName: effectMed || undefined, intensity: intensity || undefined }];
    }
    if (type === 'behavior') {
      if (!details) return [{ ...base, occurredAt, kind }];
      return [{
        ...base,
        occurredAt,
        kind,
        before: before.length ? before : undefined,
        helped: helped.length ? helped : undefined,
        length: length || undefined,
        intensity: intensity || undefined,
      }];
    }
    if (type === 'goal') {
      const chosen = goals.find((g) => g.id === goal);
      if (!chosen) return [null, 'Choose which goal.'];
      if (!result) return [null, 'Choose how it went.'];
      return [{ ...base, occurredAt, goalId: chosen.id, goalTitle: chosen.title, result }];
    }
    if (!note.trim() && !files.length) return [null, 'Write a note or attach a file.'];
    return [{ ...base, occurredAt }];
  }

  async function save(e) {
    e.preventDefault();
    const [entry, err] = build();
    if (err) {
      setError(err);
      return;
    }
    if (!files.length) {
      const logged = type === 'med' ? logDose(circle, entry, planMed) : { ...entry, id: addEntry(circle.id, entry) };
      const { id } = logged;
      const photo = type === 'med' && medPhoto;
      if (photo) saveMedPhotos(circle.id, me.uid, { add: [{ id, photo }], remove: [] });
      showToast(`${TYPE_META[type].label} logged`, () => {
        if (photo) saveMedPhotos(circle.id, me.uid, { add: [], remove: [id] });
        return deleteLogged(circle, logged);
      });
      onDone();
      return;
    }
    setProgress(0);
    let attachments = [];
    let failed = false;
    try {
      attachments = await saveAttachments(files);
    } catch (storeErr) {
      console.error(storeErr);
      failed = true;
    }
    addEntry(circle.id, attachments.length ? { ...entry, attachments, attachmentsOn: me.name } : entry);
    if (failed) setSavedWithError("Couldn't save the files on this phone (it may be out of space). The note is saved without them.");
    else onDone();
  }

  const meta = TYPE_META[type];

  if (savedWithError) {
    return (
      <section className="stack">
        <h1>Saved</h1>
        <p className="error">{savedWithError}</p>
        <button className="btn primary" onClick={onDone}>Back to timeline</button>
      </section>
    );
  }

  const title = (
    <h1 ref={heading} tabIndex={-1} className={`with-icon page-title type-${type}`}>
      <Icon name={type} size={28} />Log {meta.label.toLowerCase()}
    </h1>
  );

  const addNew = (from = null) => { setStart(from); setView('new'); };

  if (view === 'new') return <NewMedication circle={circle} me={me} start={start} onAdded={() => setView('list')} onCancel={() => setView('list')} />;

  if (view === 'refill') return <RefillForm circle={circle} med={planMed} onDone={afterRefill} />;

  if (view === 'list') {
    return (
      <section className="stack">
        {title}
        {meds.length ? <PlanMeds circle={circle} photos={medPhotos} onOpen={openMed} /> : <p className="card med-none">No medications</p>}
        <div className={meds.length ? 'stack' : 'med-ways'}>
          <button type="button" className="btn" onClick={() => addNew()}>+ New medication</button>
          <button type="button" className="btn" onClick={() => openMed(null)}>As-needed medicine</button>
        </div>
        {!meds.length && <MedicineBrowser onPick={addNew} />}
        <button type="button" className="btn ghost" onClick={onDone}>Cancel</button>
      </section>
    );
  }

  return (
    <form className={`stack${LINED.includes(type) ? ' log-lined' : ''}`} onSubmit={save}>
      {title}

      {type === 'goal' && (
        <>
          <span className="field-label">Which goal?</span>
          <ChipGroup options={activeGoals.map((g) => [g.id, g.title])} value={goal} onChange={setGoal} />
          <span className="field-label">How did it go?</span>
          <ChipGroup options={GOAL_RESULTS} value={result} onChange={setResult} />
        </>
      )}

      {type === 'med' && (
        <>
          {planMed ? (
            <>
              <MedFacts circle={circle} med={planMed} photo={medPhotos[planMed.photoId]} entries={entries} onEdit={onEditMeds} onRefill={() => setView('refill')}>
                {!changing && <button type="button" className="btn small" aria-label="Change the amount this time" onClick={() => setChanging(true)}>Change</button>}
              </MedFacts>
              {changing && <MedicinePicker idBase="quick-med" name={medName} dose={dose} prefilled doseOnly onChange={(p) => { setError(''); if ('dose' in p) setDose(p.dose); }} />}
              <MedPhotoField id="quick-med-photo" name={planMed.name} photo={medPhoto} onChange={(p) => setMedPhoto(p.photo)} />
            </>
          ) : (
            <MedicinePicker idBase="quick-med" name={medName} dose={dose} photo={medPhoto} onPhoto={(p) => setMedPhoto(p.photo)} prefilled usual={usualMeds}
              onChange={(p) => { setError(''); if ('name' in p) setMedName(p.name); if ('dose' in p) setDose(p.dose); }} />
          )}
          <ChipGroup className="even" options={MED_STATUS} value={status} onChange={setStatus} />
        </>
      )}

      {type === 'sideeffect' && (
        <>
          <PickMenu title="Side effect" options={SIDE_EFFECTS} value={effects} onChange={pickEffects} placeholder="Choose" closeOn={CALL_THE_DOCTOR.map(([key]) => key)}
            {...ownPicks(circle, 'sideEffects', effects, setEffects, setError)} />
          <div role="status" className="effect-calls">
            {CALL_THE_DOCTOR.filter(([key, typed]) => effects.some((e) => e === key || typed.test(e))).map(([key, , text]) => <p key={key} className="effect-call">{text}</p>)}
          </div>
          <p className="muted small">Don’t stop or change a medicine without talking to their doctor.</p>
          {planMeds.length > 0 && <PickMenu title="Medicine" options={planMeds.map((m) => [m, m])} value={effectMed} onChange={setEffectMed} />}
          <PickMenu title="Intensity" options={INTENSITY} value={intensity} onChange={setIntensity} />
        </>
      )}

      {type === 'sleep' && (
        <>
          <label>
            Bedtime
            <input type="datetime-local" value={bed} onChange={(e) => setBed(e.target.value)} />
          </label>
          <label>
            Woke up
            <input type="datetime-local" value={wake} onChange={(e) => setWake(e.target.value)} />
          </label>
          <label>Quality</label>
          <ChipGroup options={SLEEP_QUALITY} value={quality} onChange={setQuality} />
        </>
      )}

      {type === 'behavior' && (
        <>
          <PickMenu title="What happened" options={BEHAVIOR_KINDS} value={kind} onChange={setKind} required {...ownPicks(circle, 'behaviorKind', kind, setKind, setError)} />
          {details && (
            <>
              <PickMenu title="Before" options={BEHAVIOR_BEFORE} value={before} onChange={setBefore} {...ownPicks(circle, 'behaviorBefore', before, setBefore, setError)} />
              <PickMenu title="What helped" options={BEHAVIOR_HELPED} value={helped} onChange={setHelped} {...ownPicks(circle, 'behaviorHelped', helped, setHelped, setError)} />
              <PickMenu title="How long" options={BEHAVIOR_LENGTH} value={length} onChange={setLength} />
              <PickMenu title="Intensity" options={INTENSITY} value={intensity} onChange={setIntensity} />
            </>
          )}
        </>
      )}

      {type !== 'sleep' && (
        <label>
          When
          <span className="when-box"><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></span>
        </label>
      )}

      <label>
        {type === 'note' || LINED.includes(type) ? 'Note' : 'Note (optional)'}
        <textarea value={note} placeholder={LINED.includes(type) ? 'Optional' : undefined} onChange={(e) => setNote(e.target.value)} />
      </label>

      {type === 'note' && <AttachmentUpload files={files} onChange={setFiles} />}

      {error && <p className="error">{error}</p>}
      {progress !== null && <progress value={progress} max={1} />}

      <button className="btn primary big" disabled={progress !== null}>Save</button>
      {type === 'med'
        ? (
          <div className="back-delete">
            <button type="button" className="btn ghost" onClick={() => setView('list')}>Back</button>
            {planMed && (
              <DeleteButton title={`Delete ${planMed.name}?`} onDone={() => setView('list')}
                onDelete={() => removeMedicine(circle, me, planMed, stopped).catch((err) => {
                  console.error('delete medicine', err);
                  showToast(`Couldn’t delete ${planMed.name}. Try again.`);
                })}>
                <p>It’s removed for everyone. Doses already logged stay.</p>
                <ChipGroup className="even" options={[[true, 'Stopped'], [false, 'Listed by mistake']]} value={stopped} onChange={setStopped} />
              </DeleteButton>
            )}
          </div>
        )
        : <button type="button" className="btn ghost" onClick={onDone}>Cancel</button>}
    </form>
  );
}

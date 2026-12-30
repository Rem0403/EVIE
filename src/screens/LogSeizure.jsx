import { useEffect, useRef, useState } from 'react';
import ChipGroup from '../components/ChipGroup.jsx';
import { elapsedSec, formatClock, formatDuration, formatTime, labelOf, SEIZURE_TYPES, TRIGGERS } from '../lib/format.js';
import { validateClip } from '../lib/validate.js';
import { clearSeizureDraft, loadSeizureDraft, saveSeizureDraft } from '../lib/seizureDraft.js';
import { addEntry } from '../data/entries.js';
import { attachMedia } from '../data/clips.js';
import { LONG_SEIZURE_SEC } from '../lib/summary.js';
import Icon from '../components/Icon.jsx';
import SeizureInfo from '../components/SeizureInfo.jsx';
import EmergencyInfo from '../components/EmergencyInfo.jsx';
import { SEIZURE_INFO } from '../lib/seizureInfo.js';
import { useSwipeDismiss } from '../lib/useSwipeDismiss.js';

const STEPS = 4;

export default function LogSeizure({ circle, me, onDone }) {
  const [draft] = useState(loadSeizureDraft);
  const [startMs, setStartMs] = useState(() => draft?.startMs ?? Date.now());
  const [stopMs, setStopMs] = useState(draft?.stopMs ?? null);
  const [now, setNow] = useState(() => Date.now());
  const saving = useRef(false);

  // Details after Stop are asked one step at a time; null means not answered yet.
  // Answers come back from the draft, so leaving to film a clip doesn't lose them.
  const [step, setStep] = useState(draft?.step ?? 1);
  const [showInfo, setShowInfo] = useState(false);
  const [showEmergency, setShowEmergency] = useState(false);
  const emergencySheet = useSwipeDismiss(() => setShowEmergency(false));
  const stepHeading = useRef(null);
  const [seizureType, setSeizureType] = useState(draft?.seizureType ?? null);
  const [rescue, setRescue] = useState(draft?.rescue ?? null);
  const [triggers, setTriggers] = useState(draft?.triggers ?? []);
  const [duringSleep, setDuringSleep] = useState(draft?.duringSleep ?? false);
  const [note, setNote] = useState(draft?.note ?? '');
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [progress, setProgress] = useState(null);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (stopMs) return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [stopMs]);

  useEffect(() => {
    if (!saving.current) saveSeizureDraft({ startMs, stopMs, step, seizureType, rescue, triggers, duringSleep, note });
  }, [startMs, stopMs, step, seizureType, rescue, triggers, duringSleep, note]);

  // Move focus to each step's question so screen readers announce it.
  useEffect(() => {
    stepHeading.current?.focus();
  }, [step, stopMs]);

  const elapsed = elapsedSec(startMs, stopMs ?? now);
  const overLimit = elapsed >= LONG_SEIZURE_SEC;

  // Vibrate once, as the limit is crossed (not again after Stop or Resume).
  useEffect(() => {
    if (overLimit && !stopMs) navigator.vibrate?.([400, 200, 400]);
  }, [overLimit]);

  // Keep the screen on while timing; the browser drops the lock when the app is hidden, so take it again on return.
  useEffect(() => {
    if (stopMs || !navigator.wakeLock) return undefined;
    let lock = null;
    let live = true;
    const acquire = () => navigator.wakeLock.request('screen').then((l) => {
      if (live) lock = l;
      else l.release();
    }).catch(() => {});
    const onVisible = () => document.visibilityState === 'visible' && acquire();
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [stopMs]);

  function adjust(sec) {
    setStartMs((s) => s - sec * 1000);
  }

  function cancel() {
    if (!window.confirm('Discard this seizure?')) return;
    clearSeizureDraft();
    onDone();
  }

  function pickFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const err = validateClip(f);
    setFileError(err || '');
    setFile(err ? null : f);
  }

  async function save() {
    if (saving.current) return;
    saving.current = true;
    clearSeizureDraft();
    const id = addEntry(circle.id, {
      type: 'seizure',
      occurredAt: startMs,
      durationSec: elapsed,
      seizureType: seizureType || 'unknown',
      triggers,
      rescueMedGiven: rescue === true,
      duringSleep: duringSleep || undefined,
      note: note.trim() || undefined,
      clipStatus: file ? 'uploading' : 'none',
      createdBy: me.uid,
      createdByName: me.name,
    });
    if (!file) {
      onDone();
      return;
    }
    setProgress(0);
    try {
      await attachMedia(circle.id, id, file, 'clip', setProgress);
      onDone();
    } catch (err) {
      console.error(err);
      setProgress(null);
      setUploadError("Couldn't save the clip on this phone. The seizure is saved. You can retry the clip from its entry.");
    }
  }

  if (!stopMs) {
    return (
      // Laid out like the iPhone Stopwatch: Cancel up top, away from Stop; the time in the middle;
      // Stop and Emergency info at the bottom, where a thumb already is. The entrance is only
      // looks: the clock is running and every button works from the first frame.
      <section className="seizure-run">
        <button className="btn ghost small run-cancel" onClick={cancel}>Cancel</button>
        <div className="run-clock">
          <div className={`summary-card feature tint-seizure run-card${overLimit ? ' over' : ''}`}>
            <p className="card-label run-status"><Icon name="seizure" size={20} />Seizure in progress</p>
            <div className={`timer${overLimit ? ' over' : ''}`} aria-live="off">{formatClock(elapsed)}</div>
            <div className="run-limit" aria-hidden="true">
              <span className="run-bar"><span style={{ transform: `scaleX(${Math.min(elapsed / LONG_SEIZURE_SEC, 1)})` }} /></span>
              <span className="run-marks"><span>Started {formatTime(startMs)}</span><span>5 min</span></span>
            </div>
            {overLimit
              ? (
                <p className="run-alert" role="alert">
                  5 minutes. Follow their seizure plan. If you don’t have one, call emergency services now.
                </p>
              )
              : <p className="hint">Stay with them and note what you see.</p>}
          </div>
          <div className="run-adjust" role="group" aria-label="Started earlier?">
            <span className="hint small" aria-hidden="true">Started earlier?</span>
            <button className="btn small" onClick={() => adjust(15)}>+15s</button>
            <button className="btn small" onClick={() => adjust(30)}>+30s</button>
            <button className="btn small" onClick={() => adjust(60)}>+1m</button>
          </div>
        </div>
        <div className="run-actions">
          <button className="btn stop-btn" onClick={() => setStopMs(Date.now())}>Stop</button>
          <button className="summary-card feature block-danger emergency-row" onClick={() => setShowEmergency(true)}>
            <Icon name="phone" size={22} />
            <span className="emergency-text"><span className="feature-title">Emergency info</span></span>
            <Icon name="chevron" size={20} />
          </button>
        </div>
        {showEmergency && (
          <div className="sheet-backdrop" onClick={emergencySheet.dismiss}>
            <div ref={emergencySheet.ref} {...emergencySheet.handlers} className="sheet panel" role="dialog" aria-modal="true" aria-label="Emergency info" onClick={(e) => e.stopPropagation()}>
              <div className="spread">
                <h2>Emergency info</h2>
                <button className="btn small" onClick={emergencySheet.dismiss}>Close</button>
              </div>
              <p className="muted small">The timer keeps running.</p>
              <EmergencyInfo circle={circle} />
            </div>
          </div>
        )}
      </section>
    );
  }

  if (uploadError) {
    return (
      <section className="stack">
        <h1>Saved</h1>
        <p className="error">{uploadError}</p>
        <button className="btn primary" onClick={onDone}>Back to timeline</button>
      </section>
    );
  }

  if (progress !== null) {
    return (
      <section className="stack">
        <h1>Saving clip…</h1>
        <progress value={progress} max={1} />
        <p className="muted">The seizure is saved. The clip keeps saving while you use the app.</p>
        <button className="btn" onClick={onDone}>Continue in background</button>
      </section>
    );
  }

  const next = () => setStep((n) => Math.min(n + 1, STEPS));
  const choose = (set, value) => {
    set(value);
    next();
  };
  // What the other steps hold so far: [step, label, answer]. A step passed without an answer says so;
  // the step on screen is left out, since its answer is right there.
  const answers = [
    [1, 'Type', seizureType ? labelOf(SEIZURE_TYPES, seizureType) : 'Skipped', !!seizureType],
    [2, 'Rescue medication', rescue === null ? 'Skipped' : rescue ? 'Given' : 'Not given', rescue !== null],
    [3, 'Possible triggers', triggers.map((t) => labelOf(TRIGGERS, t)).join(', ') || 'None picked', triggers.length > 0],
    [4, 'Asleep when it started', 'Yes', duringSleep],
    [4, 'Notes', note.trim(), !!note.trim()],
    [4, 'Video clip', file?.name, !!file],
  ].filter(([n, , , answered]) => n !== step && (answered || n < step));
  const heading = (text) => <h1 ref={stepHeading} tabIndex={-1}>{text}</h1>;

  return (
    <section className="stack">
      <div className="spread">
        {step > 1
          ? <button className="btn ghost small" onClick={() => setStep(step - 1)}><Icon name="back" size={16} />Back</button>
          : <button className="btn small" onClick={() => setStopMs(null)}>Resume</button>}
        <span className="muted small">Step {step} of {STEPS}</span>
      </div>
      <span className="step-dots" aria-hidden="true">
        {Array.from({ length: STEPS }, (_, i) => <span key={i} className={i < step ? 'on' : ''} />)}
      </span>
      <div className="summary-card feature tint-seizure seizure-recap">
        <div className="spread">
          <span className="card-label tc-seizure"><Icon name="seizure" size={20} /><span>Seizure · {formatDuration(elapsed)}</span></span>
          <span className="card-time">{formatTime(startMs)}</span>
        </div>
        {answers.length > 0 && (
          <ul className="recap-list" aria-label="Your answers so far">
            {answers.map(([n, label, value]) => (
              <li key={label}>
                <button type="button" className="recap-row" onClick={() => setStep(n)} aria-label={`Change ${label}: ${value}`}>
                  <span className="recap-label">{label}</span>
                  <span className="recap-value">{value}</span>
                  <Icon name="chevron" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div key={step} className="step stack">
        {step === 1 && (
          <>
            <div className="spread">
              {heading('What did it look like?')}
              <button className="info-btn" aria-label="About seizure types" onClick={() => setShowInfo(true)}>i</button>
            </div>
            <div className="choices">
              {SEIZURE_TYPES.map(([key, label]) => (
                <button
                  key={key} className={`choice${seizureType === key ? ' on' : ''}`} aria-pressed={seizureType === key}
                  onClick={() => choose(setSeizureType, key)}
                >
                  <strong>{label}</strong>
                  <span>{SEIZURE_INFO[key].short}</span>
                  {seizureType === key && <Icon name="check" size={18} className="choice-check" />}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            {heading('Was rescue medication given?')}
            <div className="choices two">
              {[[true, 'Yes'], [false, 'No']].map(([value, label]) => (
                <button
                  key={label} className={`choice${rescue === value ? ' on' : ''}`} aria-pressed={rescue === value}
                  onClick={() => choose(setRescue, value)}
                >
                  <strong>{label}</strong>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            {heading('Anything that might have set it off?')}
            <p className="muted">Pick any that apply, or none.</p>
            <ChipGroup options={TRIGGERS} value={triggers} onChange={setTriggers} multi />
            <button className="btn" onClick={next}>Next</button>
          </>
        )}

        {step === 4 && (
          <>
            {heading('How are they now?')}
            <button type="button" className={`choice${duringSleep ? ' on' : ''}`} aria-pressed={duringSleep}
              onClick={() => setDuringSleep(!duringSleep)}>
              <strong>It happened while they were asleep</strong>
              <span>Tap if it started during sleep</span>
              {duringSleep && <Icon name="check" size={18} className="choice-check" />}
            </button>
            <label>
              Notes (optional)
              <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sleepy, confused, hurt? Anything else you saw?" />
            </label>
            <label className="btn" style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'row' }}>
              <Icon name="clip" /> {file ? `Clip: ${file.name}` : 'Add a video clip (optional)'}
              <input type="file" accept="video/*" onChange={pickFile} hidden />
            </label>
            {fileError && <p className="error">{fileError}</p>}
          </>
        )}
      </div>

      {step < 3 && <button className="btn ghost small skip" onClick={next}>Skip<Icon name="chevron" size={14} /></button>}
      {/* Small, set apart and plain until the last step, so it isn't tapped by accident while answering. */}
      <div className="seizure-finish">
        <button className="btn ghost small" onClick={cancel}>Discard this seizure</button>
        <button className={`btn small${step === STEPS ? ' primary' : ''}`} onClick={save}>Save seizure</button>
      </div>

      {showInfo && <SeizureInfo onClose={() => setShowInfo(false)} />}
    </section>
  );
}

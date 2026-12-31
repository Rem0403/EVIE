import { useEffect, useRef, useState } from 'react';
import ChipGroup from './ChipGroup.jsx';
import { capitalName, savedName } from '../lib/medicines.js';

// What the label reader thinks the label says, for a person to confirm. Nothing is filled in until they
// do. One question at a time: "Is this right?", then, after a No or when the photo could be of two
// different medicines (unclear), "Which medicine is it?". A strength that wasn't read has to be chosen.
// found: from readLabel(). noteFor(entry, strength): what saying yes changes. onUse(entry, strength),
// strength being an index, or null when the medicine lists none.
export default function LabelCheck({ found, unclear = false, photo, noteFor, onUse, onNo }) {
  const [which, setWhich] = useState(unclear ? null : 0);
  const [strength, setStrength] = useState(unclear ? null : found[0].strength);
  const [refused, setRefused] = useState([]); // the ones they said No to: their strength isn't trusted again
  const card = useRef(null);
  const asked = useRef(which);
  useEffect(() => {
    if (asked.current !== which) card.current.focus(); // the button they tapped is gone
    asked.current = which;
  }, [which]);

  if (which === null) {
    return (
      <section ref={card} tabIndex={-1} className="label-check" aria-label="Which medicine is it?">
        <div className="label-check-head">
          {photo && <img src={photo} alt="Your photo of the label" />}
          <div>
            <strong className="label-check-name">Which medicine is it?</strong>
            <span>Choose what the label says.</span>
          </div>
        </div>
        <ChipGroup value={null} onChange={(i) => { setWhich(i); setStrength(refused.includes(i) ? null : found[i].strength); }}
          options={found.map((f, i) => [i, `${capitalName(f.entry.name)} · ${f.entry.form}${refused.includes(i) ? ', another strength' : ''}`])} />
        <div className="label-check-actions">
          <button type="button" className="btn" onClick={onNo}>None of these</button>
        </div>
      </section>
    );
  }

  const { entry } = found[which];
  const longActing = (e) => /\b(XR|CR)\b/.test(e.name);
  const askStrength = entry.strengths.length > 0 && (refused.includes(which) || found[which].strength === null);
  const note = noteFor?.(entry, strength);
  const no = () => {
    if (found.length === 1 && found[0].strength === null) { onNo(); return; }
    setRefused([...refused, which]);
    setWhich(null);
  };
  return (
    <section ref={card} tabIndex={-1} className="label-check" aria-label="Is this what the label says?">
      <div className="label-check-head">
        {photo && <img src={photo} alt="Your photo of the label" />}
        <div>
          <strong className="label-check-name">{savedName(entry)}</strong>
          {entry.strengths.length > 0 && <span>{strength === null ? 'Strength not read' : entry.strengths[strength]}</span>}
          <span className="muted small">{entry.form}</span>
        </div>
      </div>
      <p className="med-hint"><strong>Is this right?</strong> Check it against the label. Labels can be misread.</p>
      {!longActing(entry) && found.some((f) => longActing(f.entry)) && (
        <p className="med-hint">If the label says XR, ER, CR or extended release, tap No.</p>
      )}
      {/^valproate/.test(entry.name) && <p className="muted med-hint">Labels may also call this divalproex or valproic acid.</p>}
      {askStrength && (
        <>
          <span className="field-label">Which strength is on the label?</span>
          <ChipGroup options={entry.strengths.map((s, i) => [i, s])} value={strength} onChange={setStrength} />
        </>
      )}
      {note && <p className="muted med-hint">{note}</p>}
      <div className="label-check-actions">
        <button type="button" className="btn" onClick={no}>No</button>
        <button type="button" className="btn primary" disabled={strength === null && entry.strengths.length > 0}
          onClick={() => onUse(entry, strength)}>Yes, fill it in</button>
      </div>
    </section>
  );
}

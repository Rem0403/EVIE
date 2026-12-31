import { useEffect, useRef } from 'react';
import ChipGroup from './ChipGroup.jsx';
import { medChangeText } from '../lib/format.js';

// What each kind of change can be: something that happened, or only the list being put right.
const ANSWERS = {
  changed: [['real', 'Real change'], ['fix', 'Just a correction']],
  started: [['real', 'Just started'], ['fix', 'Already taking it']],
  stopped: [['real', 'Stopped'], ['fix', 'Listed by mistake']],
};

// After Save in the care plan, when a medicine, dose or time is different: only a real change goes on the timeline.
// changes: from lib/medChanges.js. answers: 'real' or 'fix' for each. when: a datetime-local value.
export default function MedChangeCheck({ changes, answers, onAnswers, when, onWhen, error, onSave, onBack }) {
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);
  return (
    <form className="stack" onSubmit={onSave}>
      <h1 ref={heading} tabIndex={-1} className="med-check-title">Did their medication change?</h1>
      {changes.map((c, i) => (
        <div key={`${c.medName} ${c.change}`} className="card med-check" role="group" aria-label={medChangeText(c)}>
          <strong>{medChangeText(c)}</strong>
          <ChipGroup className="even" options={ANSWERS[c.change]} value={answers[i]}
            onChange={(answer) => onAnswers(answers.map((a, j) => (j === i ? answer : a)))} />
        </div>
      ))}
      {answers.includes('real') && (
        <label>
          When
          <input type="datetime-local" value={when} onChange={(e) => onWhen(e.target.value)} />
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big">Save</button>
      <button type="button" className="btn ghost" onClick={onBack}>Back</button>
    </form>
  );
}

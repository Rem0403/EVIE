import { useEffect, useRef, useState } from 'react';
import { saveSupply } from '../data/planMeds.js';
import { cleanSupply, doseCount, supplyOf } from '../lib/supply.js';
import { showToast } from '../lib/toast.js';
import { useUnsaved } from '../lib/unsaved.js';

// How much of one medicine is left and when to refill it, from Log medication. Each dose logged lowers the count.
export default function RefillForm({ circle, med, onDone }) {
  const saved = supplyOf(circle, med);
  const [form, setForm] = useState({
    left: typeof saved?.left === 'number' ? String(Math.max(0, saved.left)) : '',
    each: String(saved?.each ?? doseCount(med.dose) ?? 1),
    refill: saved?.refill || '',
  });
  const [first] = useState(form);
  const [error, setError] = useState('');
  const heading = useRef(null);
  useUnsaved(JSON.stringify(form) !== JSON.stringify(first));
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);
  const field = (key) => ({ value: form[key], onChange: (e) => { setError(''); setForm({ ...form, [key]: e.target.value }); } });

  function store(supply) {
    saveSupply(circle, med, supply).catch((err) => {
      console.error('refill', err);
      showToast('Couldn’t save the refill. Try again.');
    });
    onDone();
  }

  function save(e) {
    e.preventDefault();
    const [supply, err] = cleanSupply(form);
    if (err) setError(err);
    else if (!supply && !saved) setError('Enter how many are left or a refill date.');
    else store(supply);
  }

  return (
    <form className="stack log-lined" onSubmit={save} noValidate>
      <h1 ref={heading} tabIndex={-1} className="page-title">Refill</h1>
      <h2 className="refill-name">{med.name}</h2>
      <label>
        Left now
        <input type="number" inputMode="decimal" min={0} step="any" placeholder="e.g. 60" {...field('left')} />
      </label>
      <label>
        One dose uses
        <input type="number" inputMode="decimal" min={0} step="any" {...field('each')} />
      </label>
      <label>
        Refill date
        <span className="when-box"><input type="date" {...field('refill')} /></span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary big">Save</button>
      {saved && <button type="button" className="btn" onClick={() => store(null)}>Stop tracking</button>}
      <button type="button" className="btn ghost" onClick={onDone}>Cancel</button>
    </form>
  );
}

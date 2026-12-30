import { useMemo, useRef, useState } from 'react';
import StrengthSlider from './StrengthSlider.jsx';
import { doseText, formatNumber, loadMedicines, parseStrength, savedName, searchMedicines } from '../lib/medicines.js';

// The medication name and dose fields, with suggestions from the RxTerms list and, once a medicine is
// picked, a strength slider and a count (or ml for liquids). Both fields stay plain, editable text:
// until the list loads, or if it can't, they work exactly as before. EVIE never proposes a dose.
export default function MedicinePicker({ name, dose, onChange, idBase }) {
  const [entries, setEntries] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [chosen, setPicked] = useState(null); // { entry, index, count, ml }
  // A pick only counts while the name is still the one it saved: if the parent shows another
  // medicine in this slot (a row above was removed), its strength picker must not carry over.
  const picked = chosen && name === savedName(chosen.entry) ? chosen : null;
  const loadStarted = useRef(false);
  const doseRef = useRef(null);
  const listId = `${idBase}-list`;

  const typed = name.trim();
  const canList = !!entries && typed.length >= 2;
  const found = useMemo(() => (canList ? searchMedicines(entries, typed) : []), [canList, entries, typed]);
  const showList = open && canList;
  const results = showList ? found : [];
  const rows = showList ? [...results, null] : []; // null: "Use … as typed"

  const startLoading = () => {
    if (loadStarted.current) return;
    loadStarted.current = true;
    loadMedicines().then(setEntries, () => { loadStarted.current = false; });
  };

  const close = () => { setOpen(false); setActive(-1); };
  const choose = (entry) => {
    close();
    if (!entry) return; // as typed: the name is already what they typed
    const next = { entry, index: 0, count: 1, ml: '5' };
    setPicked(next);
    const dose = entry.strengths.length ? dosePart(next) : '';
    onChange(dose && dose.length <= DOSE_MAX ? { name: savedName(entry), dose } : { name: savedName(entry) });
  };
  const update = (patch) => {
    const next = { ...picked, ...patch };
    setPicked(next);
    const dose = dosePart(next);
    if ((kindOf(next) !== 'liquid' || mlOk(next)) && dose.length <= DOSE_MAX) onChange({ dose });
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!canList) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // found.length is the "as typed" row; ArrowUp from the field goes there, as in a native list
      setActive((a) => (a < 0 && step < 0 ? found.length : Math.min(found.length, Math.max(0, a + step))));
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault();
      choose(rows[active]);
    } else if (e.key === 'Escape' && showList) {
      e.preventDefault();
      e.stopPropagation(); // close the list, not the sheet around it
      close();
    }
  };

  const strengths = picked?.entry.strengths ?? [];
  const kind = picked && strengths.length ? kindOf(picked) : null;
  const optionId = (i) => `${idBase}-opt-${i}`;

  return (
    <>
      <label>
        Medication
        <input
          id={`${idBase}-name`} role="combobox" aria-autocomplete="list" aria-expanded={showList} aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          value={name} placeholder="e.g. Keppra" maxLength={100} autoComplete="off"
          onFocus={startLoading} onBlur={close} onKeyDown={onKeyDown}
          onChange={(e) => { setPicked(null); setOpen(true); setActive(-1); onChange({ name: e.target.value }); }}
        />
      </label>
      {showList && (
        // mousedown keeps focus in the field, so the list doesn't close before a click lands or while its scrollbar is dragged
        <ul id={listId} role="listbox" aria-label="Medicines" className="med-options" onMouseDown={(e) => e.preventDefault()}>
          {rows.map((entry, i) => (
            <li key={i} id={optionId(i)} role="option" aria-selected={i === active} aria-label={entry ? optionText(entry) : undefined}
              onClick={() => choose(entry)}>
              {entry
                ? <><strong>{entry.name}</strong><span className="med-option-meta">{optionText(entry).slice(entry.name.length + 3)}</span></>
                : `Use “${typed}” as typed`}
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only" aria-live="polite">
        {showList ? (results.length === 1 ? '1 suggestion' : results.length ? `${results.length} suggestions` : 'No matches') : ''}
      </p>
      {picked && (
        <div className="med-dose">
          {kind && (
            <StrengthSlider strengths={strengths} index={picked.index} label={`Strength for ${picked.entry.name}`}
              onChange={(index) => update({ index })} />
          )}
          {kind === 'solid' && (
            <div className="med-count" role="group" aria-label="How many">
              <span className="field-label" aria-hidden="true">How many</span>
              <button type="button" className="btn strength-step" aria-label="Fewer" disabled={picked.count <= 0.5}
                onClick={() => update({ count: picked.count - 0.5 })}>−</button>
              <output>{formatNumber(picked.count, true)}</output>
              <button type="button" className="btn strength-step" aria-label="More" disabled={picked.count >= 10}
                onClick={() => update({ count: picked.count + 0.5 })}>+</button>
            </div>
          )}
          {kind === 'liquid' && (
            <label>
              Amount (ml)
              <input type="number" inputMode="decimal" min={0.5} max={100} step={0.5} value={picked.ml}
                onChange={(e) => update({ ml: e.target.value })} />
            </label>
          )}
          {kind === 'liquid' && !mlOk(picked)
            ? <p className="med-hint">Enter 0.5 to 100 ml.</p>
            : kind && kind !== 'other' && <p className="med-readout" aria-live="polite">{doseText(parseStrength(strengths[picked.index]), opts(picked)).readout}</p>}
          <div className="spread">
            <p className="muted med-hint">Use the dose on the prescription label.</p>
            <button type="button" className="btn ghost small" onClick={() => { setPicked(null); doseRef.current?.focus(); }}>Other dose</button>
          </div>
        </div>
      )}
      <label>
        Dose
        <input id={`${idBase}-dose`} ref={doseRef} value={dose} placeholder="e.g. 250 mg" maxLength={60}
          onChange={(e) => onChange({ dose: e.target.value })} />
      </label>
    </>
  );
}

// "Keppra · Oral Pill · levetiracetam"
const optionText = (e) => [e.name, e.form, e.other[0]].filter(Boolean).join(' · ');
const DOSE_MAX = 60; // the dose field's length; longer strengths (multi-ingredient formulas) are left to the label
const mlOk = (p) => p.ml !== '' && Number(p.ml) >= 0.5 && Number(p.ml) <= 100;
const opts = (p) => ({ count: p.count, ml: Number(p.ml) });
const kindOf = (p) => parseStrength(p.entry.strengths[p.index]).kind;
const dosePart = (p) => doseText(parseStrength(p.entry.strengths[p.index]), opts(p)).saved;

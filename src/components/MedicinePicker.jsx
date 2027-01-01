import { useEffect, useMemo, useRef, useState } from 'react';
import StrengthSlider from './StrengthSlider.jsx';
import AmountSlider from './AmountSlider.jsx';
import LabelCheck from './LabelCheck.jsx';
import MedPhotoField from './MedPhotoField.jsx';
import { capitalName, closeSpellings, doseText, loadMedicines, medicineText, parseStrength, pickFor, savedName, searchMedicines } from '../lib/medicines.js';

// The medication name and dose fields, with suggestions from the RxTerms list and, once a medicine is
// picked, a strength slider and a count (or ml for liquids). Both fields stay plain, editable text:
// until the list loads, or if it can't, they work exactly as before. EVIE never proposes a dose.
// With onPhoto, scanning the label or a photo of it comes first: it's read on this phone and, once the person
// says it's right, fills in the name and strength; how much is always theirs to set. usual: the medicines they
// already take ({ name, dose, from }). prefilled: the name and
// dose are last time's, so the slider opens there, and a photo clears them. doseOnly: the medicine is settled,
// so only its dose is asked. usual ones are recognized on a label. start: the list's entry already chosen for it.
export default function MedicinePicker({ name, dose, onChange, idBase, photo = '', onPhoto, prefilled = false, usual = [], doseOnly = false, start = null }) {
  const [entries, setEntries] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [chosen, setPicked] = useState(null); // { entry, index, count, ml, name }
  const [reading, setReading] = useState(false);
  const [label, setLabel] = useState(null); // what a photo's label seems to say: { list, unclear, photo, fill }
  const [said, setSaid] = useState(''); // how reading it went
  const [first] = useState({ name, dose });
  const focusOn = useRef(''); // what gets the focus next, when whatever had it is gone
  const scanned = useRef(false); // filled in from a scan, so a photo added after it is only a photo
  const readId = useRef(0); // only the newest photo's reading counts, and none after leaving
  // A pick only counts while the name is still the one it saved: if the parent shows another
  // medicine in this slot (a row above was removed), its strength picker must not carry over.
  const picked = chosen && name === chosen.name ? chosen : null;
  const loadStarted = useRef(false);
  const listId = `${idBase}-list`;

  const typed = name.trim();
  const canList = !!entries && typed.length >= 2;
  const found = useMemo(() => (canList ? searchMedicines(entries, typed) : []), [canList, entries, typed]);
  const showList = open && canList;
  // Nothing matches: close spellings, to ask about.
  const close = useMemo(() => (canList && !found.length ? closeSpellings(entries, typed) : []), [canList, found, entries, typed]);
  const results = showList ? (found.length ? found : close) : [];
  const guessing = showList && !found.length && close.length > 0;
  const rows = showList ? [...results, null] : []; // null: "Use … as typed"

  const latest = useRef(null);
  latest.current = { name, dose }; // the list can arrive after more typing
  const startLoading = () => {
    if (loadStarted.current) return;
    loadStarted.current = true;
    loadMedicines().then((list) => {
      setEntries(list);
      const saved = prefilled && pickFor(list, latest.current.name, latest.current.dose);
      if (saved?.exact) setPicked((now) => now || { ...saved, name: latest.current.name });
    }, () => { loadStarted.current = false; });
  };
  useEffect(() => {
    readId.current = Math.max(0, readId.current); // back again: React opens components twice in development
    if (start) choose(start);
    if (start || name.trim()) startLoading(); // so a medicine that's already named can offer the slider
    return () => { readId.current = -1; };
  }, []);

  // The slider for a name that was typed or saved, starting where the dose already is.
  const slider = !picked && entries ? pickFor(entries, name, dose) : null;
  const useSlider = () => {
    const next = { ...slider, name };
    setPicked(next);
    const part = dosePart(next);
    if (!slider.exact && part.length <= DOSE_MAX) onChange({ dose: part });
  };

  // Last time's medicine mustn't be saved with a photo or a scan of another one, so it's chosen again.
  const dropLast = () => {
    if (!prefilled || latest.current.name !== first.name || latest.current.dose !== first.dose) return;
    setPicked(null);
    onChange({ name: '', dose: '' });
    latest.current = { name: '', dose: '' }; // the label is compared with this, not with what was cleared
  };

  // What a label seems to say (readLabel's list), for the person to confirm.
  const offer = (list, best, picture, reader) => {
    setEntries(list);
    const [{ entry, strength }] = best;
    const unclear = best.some((f) => !reader.sameDrug(f.entry, entry));
    const now = reader.recognize(list, latest.current.name.trim() ? [latest.current] : []);
    if (!unclear && strength !== null && reader.fillIn(list, entry, strength, now).dose) {
      setSaid('The label matches what’s filled in.');
      return;
    }
    const known = [...reader.recognize(list, usual), ...now];
    setLabel({ list: best, unclear, photo: picture, fill: (e, index) => reader.fillIn(list, e, index, known) });
  };

  async function scan({ list: best, photo: picture }) {
    const [list, reader] = await Promise.all([loadMedicines(), import('../lib/labelReader.js')]); // both here already
    if (readId.current < 0) return; // left meanwhile
    readId.current += 1;
    setLabel(null);
    setSaid('');
    dropLast();
    scanned.current = true;
    offer(list, best, picture, reader);
  }

  async function read(canvas, picture) {
    if (scanned.current && latest.current.name.trim()) return;
    const id = readId.current + 1;
    readId.current = id;
    setLabel(null);
    setSaid('');
    setReading(true);
    dropLast();
    try {
      if (!canvas) throw new Error('no picture to read');
      const [list, { readText }, reader] = await Promise.all([loadMedicines(), import('../lib/ocr.js'), import('../lib/labelReader.js')]);
      let best = [];
      await readText(canvas, (text) => {
        if (readId.current !== id) return true; // the photo's gone, so stop
        best = reader.readLabel(list, text);
        return best.length > 0 && best[0].strength !== null;
      });
      if (readId.current !== id) return;
      setEntries(list);
      if (best.length) offer(list, best, picture, reader);
      else setSaid('Couldn’t find a medicine name in that photo. Scan the label, or fill it in below.');
    } catch (err) {
      console.error('label reader', err);
      if (readId.current === id) setSaid('Couldn’t read the label on this phone right now. Fill it in below; the photo is still added.');
    } finally {
      if (readId.current === id) setReading(false);
    }
  }

  // The photo was removed, so whatever it said, or was about to, goes too.
  const forgetLabel = () => {
    readId.current += 1;
    setReading(false);
    setLabel(null);
    setSaid('');
  };

  // Confirmed. Unless it's one they already take, how much is left empty: the strength came off the label,
  // so an amount beside it that didn't would look just as certain.
  const fromLabel = (entry, index) => {
    const { name: as, dose: usualDose, pick } = label.fill(entry, index);
    const part = usualDose || (entry.strengths.length && kindOf(pick) === 'other' ? dosePart(pick) : '');
    setLabel(null);
    setSaid(part || !entry.strengths.length ? '' : 'Filled in from the label. Now set how much.');
    setPicked({ ...pick, name: as });
    onChange({ name: as, dose: part.length <= DOSE_MAX ? part : '' });
    focusOn.current = 'amount';
  };
  const notFromLabel = () => {
    setLabel(null);
    setSaid('Nothing was filled in. Scan again, or fill it in below.');
    focusOn.current = 'photo';
  };
  // What saying yes would change, when that isn't plain from the card.
  const noteFor = (entry, index) => {
    const { name: as, dose: usualDose, from } = label.fill(entry, index);
    if (from && usualDose) return `Fills in “${as}, ${usualDose}”, ${from}.`;
    if (typed) return `This replaces “${[typed, dose.trim()].filter(Boolean).join(', ')}”.`;
    return from ? `Fills in as “${as}”, ${from}.` : '';
  };

  const shut = () => { setOpen(false); setActive(-1); };
  const choose = (entry) => {
    shut();
    setSaid('');
    if (!entry) return; // as typed: the name is already what they typed
    const next = { entry, index: 0, count: 1, ml: '5', name: savedName(entry) };
    setPicked(next);
    const dose = entry.strengths.length ? dosePart(next) : '';
    onChange(dose && dose.length <= DOSE_MAX ? { name: savedName(entry), dose } : { name: savedName(entry) });
  };
  const update = (patch) => {
    const next = { ...picked, ...patch };
    // Slid to another amount before saying how many: one. (The same amount is a slide being undone.)
    if ('index' in patch && patch.index !== picked.index && next.count === '') next.count = 1;
    setPicked(next);
    setSaid('');
    if (!amountOk(next)) {
      onChange({ dose: '' }); // no amount, so no dose: never the last one left behind out of sight
      return;
    }
    const part = dosePart(next);
    if (part.length <= DOSE_MAX) onChange({ dose: part });
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!canList) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // The last row is "as typed"; ArrowUp from the field goes there, as in a native list
      const last = (found.length || close.length);
      setActive((a) => (a < 0 && step < 0 ? last : Math.min(last, Math.max(0, a + step))));
    } else if (e.key === 'Enter' && showList && active >= 0) {
      e.preventDefault();
      choose(rows[active]);
    } else if (e.key === 'Escape' && showList) {
      e.preventDefault();
      e.stopPropagation(); // close the list, not the sheet around it
      shut();
    }
  };

  const strengths = picked?.entry.strengths ?? [];
  const kind = picked && strengths.length ? kindOf(picked) : null;
  // The slider and its readout stand in for the dose field, unless it holds something they can't.
  const showDose = !kind || (kind !== 'liquid' && dosePart(picked).length > DOSE_MAX);
  useEffect(() => {
    if (!focusOn.current) return;
    document.getElementById(`${idBase}-${focusOn.current}`)?.focus();
    focusOn.current = '';
  });
  const optionId = (i) => `${idBase}-opt-${i}`;

  return (
    <>
      {onPhoto && (
        <>
          <MedPhotoField id={`${idBase}-photo`} name={typed || 'the medicine'} photo={photo} reading={reading} onFramed={read} onScanned={scan}
            onChange={(p) => { if (!p.photo) forgetLabel(); onPhoto(p); }} />
          <p className={label ? 'sr-only' : 'muted med-hint'} role="status">
            {reading ? 'Reading the label…'
              : label ? 'The label was read. Check it below.'
                : said}
          </p>
          {label && (
            <LabelCheck key={label.photo} found={label.list} unclear={label.unclear} photo={label.photo} noteFor={noteFor}
              onUse={fromLabel} onNo={notFromLabel} />
          )}
        </>
      )}
      {!doseOnly && <label>
        <span className="req">Medication</span>
        <input aria-required="true"
          id={`${idBase}-name`} role="combobox" aria-autocomplete="list" aria-expanded={showList} aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          value={name} placeholder="e.g. Keppra" maxLength={100} autoComplete="off"
          autoCapitalize="words" onFocus={startLoading} onKeyDown={onKeyDown}
          onBlur={() => { shut(); if (capitalName(name) !== name) onChange({ name: capitalName(name) }); }}
          onChange={(e) => { setPicked(null); setSaid(''); setOpen(true); setActive(-1); onChange({ name: e.target.value }); }}
        />
      </label>}
      {showList && (
        // mousedown keeps focus in the field, so the list doesn't close before a click lands or while its scrollbar is dragged
        <ul id={listId} role="listbox" aria-label="Medicines" className="med-options" onMouseDown={(e) => e.preventDefault()}>
          {guessing && <li role="presentation" className="med-guess">Did you mean</li>}
          {rows.map((entry, i) => (
            <li key={i} id={optionId(i)} role="option" aria-selected={i === active} aria-label={entry ? optionText(entry) : undefined}
              onClick={() => choose(entry)}>
              {entry
                ? <><strong>{capitalName(entry.name)}</strong><span className="med-option-meta">{medicineText(entry)}</span></>
                : `Use “${typed}” as typed`}
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only" aria-live="polite">
        {guessing ? `No match. ${results.length} close ${results.length === 1 ? 'spelling' : 'spellings'}` : showList ? (results.length === 1 ? '1 suggestion' : results.length ? `${results.length} suggestions` : 'No matches') : ''}
      </p>
      {picked && (
        <div id={`${idBase}-amount`} tabIndex={-1} className="med-dose" role="group" aria-label="How much">
          {kind && (
            <StrengthSlider strengths={strengths} index={picked.index} label={`Strength for ${capitalName(picked.entry.name)}`}
              onChange={(index) => update({ index })} />
          )}
          {kind === 'solid' && (
            <div className="med-count" role="group" aria-label="How many">
              <span className="field-label" aria-hidden="true">How many</span>
              <div>
                <button type="button" className="btn strength-step" aria-label="Fewer" disabled={!(Number(picked.count) > 0.5)}
                  onClick={() => update({ count: Math.max(0.5, Number(picked.count) - 0.5) })}>−</button>
                <input type="number" inputMode="decimal" required min={0.25} max={10} step="any" value={picked.count}
                  aria-label={/Cap/i.test(strengths[picked.index]) ? 'How many capsules' : 'How many tablets'}
                  onChange={(e) => update({ count: e.target.value })} />
                <button type="button" className="btn strength-step" aria-label="More" disabled={Number(picked.count) >= 10}
                  onClick={() => update({ count: picked.count === '' ? 1 : Math.min(10, Number(picked.count) + 0.5) })}>+</button>
              </div>
            </div>
          )}
          {kind === 'liquid' && <AmountSlider value={picked.ml} onChange={(ml) => update({ ml })} />}
          <div className="spread">
            {!kind || kind === 'other' ? <span />
              : amountOk(picked) ? <p className="med-readout" aria-live="polite">{doseText(parseStrength(strengths[picked.index]), opts(picked)).readout}</p>
                : <p className="med-hint">{kind === 'liquid' ? 'Set how many ml, from 0.1 to 100.' : 'Set how many, from 0.25 to 10.'}</p>}
            <button type="button" className="btn ghost small" onClick={() => { focusOn.current = 'dose'; setPicked(null); }}>Type the dose</button>
          </div>
          {!prefilled && <p className="muted med-hint">Use the dose on the prescription label.</p>}
        </div>
      )}
      {showDose && (
        <label>
          Dose
          <input id={`${idBase}-dose`} value={dose} placeholder="e.g. 250 mg" maxLength={60}
            onChange={(e) => onChange({ dose: e.target.value })} />
        </label>
      )}
      {slider && !showList && (
        <button type="button" className="btn small use-slider" onClick={useSlider}>Use the slider for the dose</button>
      )}
    </>
  );
}

// "Keppra · Oral Pill · Levetiracetam"
const optionText = (e) => `${capitalName(e.name)} · ${medicineText(e)}`;
const DOSE_MAX = 60; // the dose field's length; longer strengths (multi-ingredient formulas) are left to the label
const within = (text, min, max) => text !== '' && Number(text) >= min && Number(text) <= max;
const amountOk = (p) => ({ liquid: () => within(p.ml, 0.1, 100), solid: () => within(p.count, 0.25, 10) }[kindOf(p)]?.() ?? true);
const opts = (p) => ({ count: Number(p.count), ml: Number(p.ml) });
const kindOf = (p) => parseStrength(p.entry.strengths[p.index]).kind;
const dosePart = (p) => doseText(parseStrength(p.entry.strengths[p.index]), opts(p)).saved;

import { useEffect, useMemo, useRef, useState } from 'react';
import Skeleton from './Skeleton.jsx';
import { capitalName, closeSpellings, loadMedicines, medicineText, searchMedicines, sortMedicines } from '../lib/medicines.js';

const STEP = 80; // there are over 9,000: more are drawn as the list is scrolled

// Every medicine in the RxTerms list, to look through or search. onPick gets { entry }, or { name } for one that
// isn't in it. It only names medicines: the strength and dose are set on the next page.
export default function MedicineBrowser({ onPick }) {
  const [entries, setEntries] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(STEP);
  const box = useRef(null);
  const typed = query.trim();

  useEffect(() => {
    let live = true;
    loadMedicines().then((list) => live && setEntries(list), () => live && setFailed(true));
    return () => { live = false; };
  }, []);

  const sorted = useMemo(() => (entries ? sortMedicines(entries) : null), [entries]);
  const sections = useMemo(() => {
    if (!sorted) return [];
    if (!typed) return [['Common', sorted.common], ['A–Z', sorted.all]];
    const found = typed.length > 1 ? searchMedicines(entries, typed, Infinity)
      : sorted.all.filter((e) => e.folded[0].startsWith(typed.toLowerCase()));
    if (found.length) return [['', found]];
    const close = closeSpellings(entries, typed);
    return close.length ? [['Did you mean', close]] : [];
  }, [sorted, entries, typed]);

  const search = (text) => {
    setQuery(text);
    setShown(STEP);
    if (box.current) box.current.scrollTop = 0;
  };
  const onScroll = (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 600) setShown((n) => n + STEP);
  };

  return (
    <section className="med-browse" aria-label="All medications">
      <input type="search" value={query} onChange={(e) => search(e.target.value)} placeholder="Search medications" aria-label="Search medications"
        autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={100} enterKeyHint="search" />
      <div ref={box} className="med-browse-list" onScroll={onScroll}>
        {!entries && !failed && <Skeleton kind="member" count={5} label="Loading medications…" />}
        {failed && <p className="muted med-guess" role="status">Couldn’t load the list.</p>}
        {sections.map(([title, list]) => (
          <div key={title}>
            {title && <h2 className="med-guess">{title}</h2>}
            <ul aria-label={title || 'Matches'}>
              {list.slice(0, shown).map((e) => (
                <li key={`${e.name}|${e.form}`}>
                  <button type="button" onClick={() => onPick({ entry: e })}>
                    <strong>{capitalName(e.name)}</strong>
                    <span className="med-option-meta">{medicineText(e)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {typed && (entries || failed) && (
          <button type="button" className="med-browse-typed" onClick={() => onPick({ name: capitalName(typed) })}>Use “{typed}” as typed</button>
        )}
      </div>
    </section>
  );
}

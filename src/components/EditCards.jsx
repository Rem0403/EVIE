import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

// A list you edit one item at a time: each is a short row saying what it is, and tapping one opens
// its fields. A new or unnamed item starts open. Used for medications and contacts.
// summary(item): { title, sub, photo } for the row. children(item, change, i): the open item's fields.
export default function EditCards({ items, onChange, blank, noun, addLabel, summary, children }) {
  const [open, setOpen] = useState(() => items.findIndex((item) => !item.name?.trim()));
  const list = useRef(null);
  const focusOn = useRef(null); // what to focus after opening, closing or removing: its button is gone
  const label = (item, i) => item.name?.trim() || `${noun} ${i + 1}`;

  useEffect(() => {
    if (!focusOn.current) return;
    list.current?.querySelector(focusOn.current)?.focus();
    focusOn.current = null;
  });

  function show(i, focus) {
    focusOn.current = focus;
    setOpen(i);
  }

  return (
    <div className="edit-cards" ref={list}>
      {items.map((item, i) => {
        if (i !== open) {
          const { title, sub, photo } = summary(item);
          return (
            <button key={i} type="button" data-item={i} className="card edit-row" aria-label={`Edit ${label(item, i)}`}
              onClick={() => show(i, `fieldset[data-item="${i}"]`)}>
              {photo && <img className="med-photo" src={photo} alt="" />}
              <span className="edit-row-text">
                <strong>{title || `${noun} ${i + 1}`}</strong>
                {sub && <span className="muted small">{sub}</span>}
              </span>
              <Icon name="chevron" size={16} />
            </button>
          );
        }
        return (
          <fieldset key={i} data-item={i} tabIndex={-1} className="card med-edit">
            <legend className="sr-only">{label(item, i)}</legend>
            {children(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))), i)}
            <div className="spread">
              <button type="button" className="btn ghost small" aria-label={`Remove ${label(item, i)}`}
                onClick={() => { show(-1, '.edit-add'); onChange(items.filter((_, j) => j !== i)); }}>
                Remove {noun.toLowerCase()}
              </button>
              <button type="button" className="btn small" aria-label={`Done with ${label(item, i)}`}
                onClick={(e) => {
                  // Closing hides the fields, so anything the form couldn't be saved with is pointed out now.
                  if ([...e.currentTarget.closest('fieldset').elements].every((field) => field.reportValidity())) show(-1, `button[data-item="${i}"]`);
                }}>Done</button>
            </div>
          </fieldset>
        );
      })}
      <button type="button" className="btn edit-add"
        onClick={() => { show(items.length, `fieldset[data-item="${items.length}"]`); onChange([...items, blank()]); }}>{addLabel}</button>
    </div>
  );
}

import MedicinePicker from './MedicinePicker.jsx';

// One daily medicine's fields: label scan and photo, name, dose, what it's for, notes and times. In the care
// plan and setup (MedsEditor) and in Log medication's New medication (NewMedication). i: which one it is. start: a medicine already chosen from the list.
export default function MedFields({ med: m, onChange: change, photo = '', i = 0, start }) {
  const name = m.name || `medication ${i + 1}`;
  return (
    <>
      <MedicinePicker idBase={`med-${i}`} name={m.name} dose={m.dose} onChange={change} photo={photo} onPhoto={change} start={start} />
      <label>
        What it’s for
        <input value={m.purpose || ''} onChange={(e) => change({ purpose: e.target.value })} placeholder="e.g. seizures" maxLength={80} />
      </label>
      <label>
        Notes
        <input value={m.notes || ''} onChange={(e) => change({ notes: e.target.value })} placeholder="e.g. with food" maxLength={200} />
      </label>
      {m.times.map((t, k) => (
        <div key={k} className="lined-row">
          <span className="field-label">{k === 0 && 'Times'}</span>
          <div className="row med-time">
            <input
              type="time" value={t} aria-label={`${m.name || `Medication ${i + 1}`} time ${k + 1}`}
              onChange={(e) => change({ times: m.times.map((x, j) => (j === k ? e.target.value : x)) })}
            />
            {m.times.length > 1 && (
              <button type="button" className="btn ghost small" aria-label={`Remove ${name} time ${k + 1}`}
                onClick={() => change({ times: m.times.filter((_, j) => j !== k) })}>Remove</button>
            )}
            {k === m.times.length - 1 && (
              <button type="button" className="btn small" aria-label={`Add a time for ${name}`}
                onClick={() => change({ times: [...m.times, ''] })}>+ Time</button>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

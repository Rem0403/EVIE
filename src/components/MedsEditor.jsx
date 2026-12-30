import EditCards from './EditCards.jsx';
import MedicinePicker from './MedicinePicker.jsx';
import MedPhotoField from './MedPhotoField.jsx';
import { formatSlot } from '../lib/meds.js';

export const blankMed = () => ({ name: '', dose: '', times: ['08:00'], purpose: '', notes: '' });

// Rows of medication, dose, purpose, notes, times and photo. Used by the care plan and by setup;
// cleanMeds() checks them. photos: the circle's saved medicine photos by id. A new photo stays in the
// row (`photo`) until the form is saved (see lib/medPhotos.js).
export default function MedsEditor({ meds, onChange, photos = {} }) {
  const photoOf = (m) => m.photo || photos[m.photoId] || '';
  const summary = (m) => ({
    title: [m.name, m.dose].filter((v) => v.trim()).join(' · '),
    sub: m.times.filter(Boolean).map(formatSlot).join(', ') || 'No times yet',
    photo: photoOf(m),
  });
  return (
    <EditCards items={meds} onChange={onChange} blank={blankMed} noun="Medication" addLabel="+ Add medication" summary={summary}>
      {(m, change, i) => {
        const name = m.name || `medication ${i + 1}`;
        return (
          <>
            <MedicinePicker idBase={`med-${i}`} name={m.name} dose={m.dose} onChange={change} />
            <div className="contact-fields">
              <label>
                What it’s for
                <input value={m.purpose || ''} onChange={(e) => change({ purpose: e.target.value })} placeholder="e.g. seizures" maxLength={80} />
              </label>
              <label>
                Notes
                <input value={m.notes || ''} onChange={(e) => change({ notes: e.target.value })} placeholder="e.g. with food" maxLength={200} />
              </label>
            </div>
            <span className="field-label">Times</span>
            {m.times.map((t, k) => (
              <div key={k} className="row med-time">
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
            ))}
            <MedPhotoField name={name} photo={photoOf(m)} onChange={change} />
          </>
        );
      }}
    </EditCards>
  );
}

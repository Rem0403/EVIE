import EditCards from './EditCards.jsx';
import MedFields from './MedFields.jsx';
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
      {(m, change, i) => <div className="stack log-lined"><MedFields med={m} onChange={change} photo={photoOf(m)} i={i} /></div>}
    </EditCards>
  );
}

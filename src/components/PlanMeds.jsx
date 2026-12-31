import Icon from './Icon.jsx';
import MedPhoto from './MedPhoto.jsx';
import { dayLabel, formatTime } from '../lib/format.js';
import { formatSlot, sameMedName } from '../lib/meds.js';
import { supplyText } from '../lib/supply.js';

// Log medication's list of the care plan's medicines. photos: the circle's medicine photos by id. A new circle has
// no list at all, and this shows a moment before its first medicine arrives.
export default function PlanMeds({ circle, photos = {}, onOpen }) {
  return (
    <ul className="edit-cards plan-meds" aria-label="Medications">
      {(circle.meds || []).map((m, i) => {
        const supply = supplyText(circle, m);
        return <li key={i}>
          <button type="button" className="card edit-row" onClick={() => onOpen(m)}>
            {photos[m.photoId] && <img className="med-photo" src={photos[m.photoId]} alt="" />}
            <span className="edit-row-text">
              <strong>{m.name}</strong>
              <span className="muted small">{[m.dose, m.times.map(formatSlot).join(', ')].filter(Boolean).join(' · ')}</span>
              {supply && <span className={`small ${supply.low ? 'refill-low' : 'muted'}`}>{[supply.left, supply.refill].filter(Boolean).join(' · ')}</span>}
            </span>
            <Icon name="chevron" size={16} />
          </button>
        </li>;
      })}
    </ul>
  );
}

// The last time anyone gave this medicine, among the entries loaded (newest first).
const lastGiven = (med, entries, now) => entries.find((e) => e.type === 'med' && (e.status === 'given' || e.status === 'rescue')
  && e.occurredAt <= now && sameMedName(e.medName || '', med.name));

// Everything the care plan says about one medicine, and who gave it last. children: what goes beside the amount.
export function MedFacts({ circle, med, photo, entries, onEdit, onRefill, children }) {
  const now = Date.now();
  const last = lastGiven(med, entries, now);
  const supply = supplyText(circle, med, now);
  const rows = [
    ['Amount', <span key="amount" className="spread">{med.dose || 'Not listed'}{children}</span>],
    ['Times', med.times.map(formatSlot).join(', ')],
    ['For', med.purpose],
    ['Notes', med.notes],
    ['Last given', last && [`${dayLabel(last.occurredAt, now)} ${formatTime(last.occurredAt)}`, last.dose, last.createdByName].filter(Boolean).join(' · ')],
    ['Refill', (
      <span key="refill" className="spread">
        <span className={supply?.low ? 'refill-low' : undefined}>
          {supply ? [supply.left, supply.refill.replace('Refill ', '')].filter(Boolean).map((t) => <span key={t} className="refill-line">{t}</span>) : 'Not set'}
        </span>
        <button type="button" className="btn small" aria-label={`${supply ? 'Update' : 'Add'} refill`} onClick={onRefill}>{supply ? 'Update' : 'Add'}</button>
      </span>
    )],
  ].filter(([, value]) => value);
  return (
    <section className="card med-facts" aria-label={med.name}>
      <div className="med-facts-head">
        <MedPhoto photo={photo} name={med.name} />
        <h2>{med.name}</h2>
        <button type="button" className="btn ghost small" aria-label={`Edit ${med.name} in the care plan`} onClick={onEdit}>Edit</button>
      </div>
      <dl className="detail-rows">
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: 'contents' }}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

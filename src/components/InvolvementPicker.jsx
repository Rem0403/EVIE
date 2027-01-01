import PickMenu from './PickMenu.jsx';
import { INVOLVEMENT_OPTIONS } from '../lib/involvement.js';

// Your role in the circle: a menu, and a short note for Other. Used when joining, in setup and in your profile. The parent checks the answer with cleanInvolvement before saving it.
// mark: shows it has to be answered. options: the answers offered.
export default function InvolvementPicker({ value, note, onChange, onNoteBlur, mark, options = INVOLVEMENT_OPTIONS }) {
  return (
    <>
      <PickMenu title="Your role" options={options} value={value} required mark={mark} placeholder="Choose" onChange={(involvement) => onChange({ involvement, note })} />
      {value === 'other' && (
        <label>
          <span className="req">How you know them</span>
          <input value={note} maxLength={40} placeholder="e.g. teacher, nurse, neighbor"
            onChange={(e) => onChange({ involvement: value, note: e.target.value })} onBlur={onNoteBlur} />
        </label>
      )}
    </>
  );
}

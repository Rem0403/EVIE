import PickMenu from './PickMenu.jsx';
import { INVOLVEMENT_OPTIONS } from '../lib/involvement.js';

// Your role in the circle: a menu, and a short note for Other. Used when joining, in setup and in your profile. The parent checks the answer with cleanInvolvement before saving it.
export default function InvolvementPicker({ value, note, onChange, onNoteBlur }) {
  return (
    <>
      <PickMenu title="Your role" options={INVOLVEMENT_OPTIONS} value={value} required placeholder="Choose" onChange={(involvement) => onChange({ involvement, note })} />
      {value === 'other' && (
        <label>
          How you know them
          <input value={note} maxLength={40} placeholder="e.g. teacher, nurse, neighbor"
            onChange={(e) => onChange({ involvement: value, note: e.target.value })} onBlur={onNoteBlur} />
        </label>
      )}
    </>
  );
}

import ChipGroup from './ChipGroup.jsx';
import { INVOLVEMENT_OPTIONS } from '../lib/involvement.js';

// "How are you involved?": three chips, and a short note for Other. Used when joining, in setup,
// and in your profile. The parent checks the answer with cleanInvolvement before saving it.
export default function InvolvementPicker({ legend, value, note, onChange, onNoteBlur }) {
  return (
    <fieldset className="involvement-field">
      <legend>{legend}</legend>
      <ChipGroup options={INVOLVEMENT_OPTIONS} value={value} onChange={(involvement) => onChange({ involvement, note })} />
      {value === 'other' && (
        <label>
          How do you know them?
          <input value={note} maxLength={40} placeholder="e.g. teacher, nurse, neighbor"
            onChange={(e) => onChange({ involvement: value, note: e.target.value })} onBlur={onNoteBlur} />
        </label>
      )}
    </fieldset>
  );
}

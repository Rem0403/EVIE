import { changeOwnChoice } from '../data/circles.js';
import { findIdNumber, ID_NUMBER_MESSAGE } from './privacy.js';

const MAX_OWN = 20; // choices a family adds to each list

// A family's own choices for a dropdown (PickMenu), kept with the circle. An entry stores the words themselves,
// so it still reads right after a choice is taken off the list. field: see changeOwnChoice.
// value: the ones picked, or just the one. onError gets why a choice wasn't added, or ''.
export function ownPicks(circle, field, value, onChange, onError) {
  const own = circle.profile?.[field] || [];
  const save = (change) => changeOwnChoice(circle.id, field, change).catch((err) => console.error('own choice', err));
  return {
    own,
    onAdd: own.length >= MAX_OWN ? undefined : (text) => {
      if (findIdNumber(text)) {
        onError(ID_NUMBER_MESSAGE);
        return;
      }
      onError('');
      save({ add: text });
      onChange(Array.isArray(value) ? [...value, text] : text);
    },
    onForget: (text) => {
      if (!window.confirm(`Take “${text}” off the list for everyone? Entries that use it keep it.`)) return;
      save({ remove: text });
      if (Array.isArray(value)) onChange(value.filter((v) => v !== text));
      else if (value === text) onChange('other');
    },
  };
}

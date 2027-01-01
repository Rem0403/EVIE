import { useRef } from 'react';
import { formatPhone } from '../lib/phone.js';

// A phone number that gets its dashes while you type (lib/phone.js). Changing the middle of one waits until you
// leave the field, so the cursor never jumps. onChange gets the text.
export default function PhoneInput({ value, onChange, ...props }) {
  const typed = useRef(false);
  return (
    <input type="tel" value={value} maxLength={40} placeholder="___-___-____" {...props}
      onChange={(e) => {
        typed.current = true;
        const { value: text, selectionStart } = e.target;
        onChange(selectionStart === text.length ? formatPhone(text) : text);
      }}
      onBlur={() => { if (typed.current) onChange(formatPhone(value)); }} />
  );
}

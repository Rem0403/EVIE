import { parseStrength } from '../lib/medicines.js';
import SlideBar from './SlideBar.jsx';

// A stepped strength slider: one stop per strength. − and + step one stop, so dragging is never needed.
export default function StrengthSlider({ strengths, index, onChange, label }) {
  if (strengths.length < 2) return <p className="strength-single">{strengths[0]}</p>;
  const last = strengths.length - 1;
  // The strength is named above the bar, so under it more than 4 stops only label the ends. At 4 a narrow phone
  // does the same (data-extra, hidden by a container query in CSS).
  const end = (i) => i === 0 || i === last;
  const n = strengths.length;
  return (
    <div className="strength-slider">
      <div className="strength-head">
        <button type="button" className="btn strength-step" aria-label="Lower strength" disabled={index <= 0} onClick={() => onChange(index - 1)}>−</button>
        <span className="strength-value" aria-hidden="true">{strengths[index]}</span>
        <button type="button" className="btn strength-step" aria-label="Higher strength" disabled={index >= last} onClick={() => onChange(index + 1)}>+</button>
      </div>
      <SlideBar value={index} onChange={onChange} max={last} stops={strengths.map((_, i) => i)} label={label} valueText={strengths[index]} />
      <div className="strength-stops" aria-hidden="true">
        {strengths.map((s, i) => (n <= 4 || end(i)) && (
          <span key={i} className="strength-stop" style={{ '--at': i / last }} aria-current={i === index ? 'true' : undefined}
            data-extra={n === 4 && !end(i) ? '' : undefined} data-end={i === 0 ? 'start' : i === last ? 'end' : undefined}>
            {amountOf(s)}
          </span>
        ))}
      </div>
    </div>
  );
}

// "1,000 mg Tab" -> "1,000 mg"; text-only strengths ("10% Spray") stay whole.
function amountOf(text) {
  const { kind, form } = parseStrength(text);
  return kind === 'other' || !form ? text : text.slice(0, -form.length).trim();
}

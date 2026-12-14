import { parseStrength } from '../lib/medicines.js';

// A stepped strength slider (after beui.dev's Range Slider, Stepped) on a native range input,
// so arrows, Home/End and screen readers work as usual. − and + step one stop: dragging is never needed.
export default function StrengthSlider({ strengths, index, onChange, label }) {
  if (strengths.length < 2) return <p className="strength-single">{strengths[0]}</p>;
  const last = strengths.length - 1;
  // Sparse labels: the ends and the selected one, and an end next to the selected one steps aside.
  // Over 4 stops always; at 4, only on a narrow phone (data-extra, hidden by a container query in CSS).
  const sparse = (i) => i === index || ((i === 0 || i === last) && Math.abs(i - index) > 1);
  const n = strengths.length;
  return (
    <div className="strength-slider" style={{ '--last': last }}>
      <div className="strength-head">
        <button type="button" className="btn strength-step" aria-label="Lower strength" disabled={index <= 0} onClick={() => onChange(index - 1)}>−</button>
        <span className="strength-value" aria-hidden="true">{strengths[index]}</span>
        <button type="button" className="btn strength-step" aria-label="Higher strength" disabled={index >= last} onClick={() => onChange(index + 1)}>+</button>
      </div>
      <div className="strength-track">
        <div className="strength-rail" aria-hidden="true" style={{ '--i': index }}>
          {strengths.map((s, i) => <span key={i} className="strength-dot" style={{ '--i': i }} />)}
        </div>
        <input type="range" min={0} max={last} step={1} value={index} aria-label={label} aria-valuetext={strengths[index]}
          onChange={(e) => onChange(Number(e.target.value))} />
      </div>
      <div className="strength-stops" aria-hidden="true">
        {strengths.map((s, i) => (n <= 4 || sparse(i)) && (
          <span key={i} className="strength-stop" style={{ '--i': i }} aria-current={i === index ? 'true' : undefined}
            data-extra={n === 4 && !sparse(i) ? '' : undefined} data-end={i === 0 ? 'start' : i === last ? 'end' : undefined}>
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

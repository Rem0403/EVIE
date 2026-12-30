import SlideBar from './SlideBar.jsx';

// How many ml of a liquid: slide, tap − and +, or type an exact amount. Slides in half-ml steps up to
// 20; bigger or finer amounts (1.25) are typed. value is text, '' until it's set, and the form around it
// can't be saved while it is.
const TOP = 20;
const STEP = 0.5;
const MARKS = [0, 5, 10, 15, 20];

export default function AmountSlider({ value, onChange }) {
  const n = Number(value) || 0;
  const move = (by) => onChange(String(Math.min(100, Math.max(STEP, Math.round((n + by) * 100) / 100))));
  return (
    <div className="strength-slider fluid">
      <div className="strength-head">
        <button type="button" className="btn strength-step" aria-label="Less" disabled={n <= STEP} onClick={() => move(-STEP)}>−</button>
        <label className="amount-field">
          <span>Amount (ml)</span>
          <input type="number" inputMode="decimal" required min={0.1} max={100} step="any" value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
        <button type="button" className="btn strength-step" aria-label="More" disabled={n >= 100} onClick={() => move(STEP)}>+</button>
      </div>
      <SlideBar value={value} onChange={(ml) => onChange(Number(ml) ? String(ml) : '')} max={TOP} step={STEP} stops={MARKS}
        label="Slide to set the ml" valueText={value ? `${value} ml` : 'Not set'} />
      <div className="strength-stops" aria-hidden="true">
        {MARKS.map((m) => (
          <span key={m} className="strength-stop" style={{ '--at': m / TOP }}>{m === TOP ? `${m} ml` : m}</span>
        ))}
      </div>
    </div>
  );
}

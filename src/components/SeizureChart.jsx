import { changeBars, chartText } from '../lib/summary.js';

const W = 320;
const H = 104;
const PAD = { top: 8, right: 4, bottom: 26, left: 22 };

// Seizures per day (or per week past 30 days) as calm SVG bars. Days with none show a faint
// baseline. A green line marks when a medication changed (changes: entries of type 'medchange'); it says when,
// never that it made a difference. Screen readers get a sentence; the Day by day list below keeps the detail.
export default function SeizureChart({ bars, days, changes = [] }) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / bars.length;
  const barW = Math.max(2, slot * 0.7);
  const floor = PAD.top + plotH;
  // With many thin bars the last date, centered, would run off the right edge.
  const atEdge = (i) => i === bars.length - 1 && slot < 32;
  const marks = changeBars(bars, changes);
  const labelled = new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1]);

  const chart = (
    <svg className="seizure-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={chartText(bars, days, changes)}>
      <text className="chart-axis" x={PAD.left - 6} y={PAD.top + 4} textAnchor="end">{max}</text>
      <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={PAD.top} y2={PAD.top} />
      {marks.map((i) => {
        const x = PAD.left + (i + 0.5) * slot;
        return (
          <g key={i} className="chart-change">
            <line x1={x} x2={x} y1={6} y2={floor} />
            <path d={`M${x - 4} 0H${x + 4}L${x} 7Z`} />
          </g>
        );
      })}
      {bars.map((b, i) => {
        const x = PAD.left + i * slot + (slot - barW) / 2;
        const h = (b.count / max) * plotH;
        return (
          <g key={b.start}>
            <rect className="chart-base" x={x} y={floor - 2} width={barW} height={2} rx={1} />
            {b.count > 0 && <rect className="chart-bar" x={x} y={floor - h} width={barW} height={h} rx={Math.min(4, barW / 2)} />}
            {labelled.has(i) && (
              <text className="chart-axis" x={atEdge(i) ? W - 2 : x + barW / 2} y={H - 8} textAnchor={atEdge(i) ? 'end' : 'middle'}>{b.label}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
  if (!marks.length) return chart;
  return (
    <div>
      {chart}
      <p className="chart-key muted small" aria-hidden="true">
        <svg width="10" height="10" viewBox="0 0 8 7" className="chart-change"><path d="M0 0H8L4 7Z" /></svg>Medication change
      </p>
    </div>
  );
}

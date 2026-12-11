// Still placeholder shapes in the layout of the content that's loading, so nothing jumps when it
// arrives. Deliberately motionless: nothing in EVIE flashes or pulses (seizure safety).
// Screen readers hear `label` once; the shapes are hidden from them.
const Entry = () => (
  <div className="card skeleton sk-entry" aria-hidden="true">
    <span className="sk-circle" />
    <span className="sk-lines"><span className="sk-line" /><span className="sk-line short" /></span>
    <span className="sk-line tiny" />
  </div>
);

const Member = () => (
  <div className="skeleton sk-member" aria-hidden="true">
    <span className="sk-circle" />
    <span className="sk-line" />
  </div>
);

const Stats = () => (
  <div className="skeleton sk-stats" aria-hidden="true">
    <div className="stats">{Array.from({ length: 8 }, (_, i) => <span key={i} className="stat sk-tile" />)}</div>
    <span className="sk-chart" />
    <span className="sk-line" />
    <span className="sk-line short" />
  </div>
);

const SHAPES = { entry: Entry, member: Member, stats: Stats };

// Without a label it's decoration only, for when visible text nearby already says what's loading.
export default function Skeleton({ kind, count = 1, label }) {
  const Shape = SHAPES[kind];
  const shapes = Array.from({ length: kind === 'stats' ? 1 : count }, (_, i) => <Shape key={i} />);
  if (!label) return <div>{shapes}</div>;
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {shapes}
    </div>
  );
}

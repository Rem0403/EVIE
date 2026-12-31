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

// The care summary: the seizure card (count, chart, six numbers), then the short list under it.
const Stats = () => (
  <div className="skeleton sk-stats" aria-hidden="true">
    <div className="card">
      <span className="sk-line short" />
      <span className="sk-chart" />
      <div className="sum-grid">{Array.from({ length: 6 }, (_, i) => <span key={i} className="sk-line" />)}</div>
    </div>
    <div className="card"><span className="sk-line" /><span className="sk-line short" /></div>
  </div>
);

// A home stat tile (Seizures this week, Sleep last night): label, big number, detail.
const Tile = () => (
  <div className="tile skeleton sk-tile-card" aria-hidden="true">
    <span className="sk-line" />
    <span className="sk-value" />
    <span className="sk-line short" />
  </div>
);

// A full-width home card (Medications, Who's with): label, headline, detail.
const Card = () => (
  <div className="summary-card feature skeleton sk-card" aria-hidden="true">
    <span className="sk-line short" />
    <span className="sk-line" />
    <span className="sk-line short" />
  </div>
);

// A card in a list (a resource, a goal): title, status line, a line of detail and a button.
const Item = () => (
  <div className="card skeleton sk-item" aria-hidden="true">
    <span className="sk-line" />
    <span className="sk-line short" />
    <span className="sk-line" />
    <span className="sk-button" />
  </div>
);

const SHAPES = { entry: Entry, member: Member, stats: Stats, tile: Tile, card: Card, item: Item };

// Without a label it's decoration only, for when visible text nearby already says what's loading.
// It then adds no wrapper, so the shapes can sit straight in a grid such as the home bento.
export default function Skeleton({ kind, count = 1, label }) {
  const Shape = SHAPES[kind];
  const shapes = Array.from({ length: kind === 'stats' ? 1 : count }, (_, i) => <Shape key={i} />);
  if (!label) return <>{shapes}</>;
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {shapes}
    </div>
  );
}

import Skeleton from './Skeleton.jsx';

const Bar = ({ className = '' }) => <span className={`sk-line ${className}`} />;

// The top of most pages: Back, the title, and a line about the page.
const Head = () => (
  <div className="skeleton sk-head" aria-hidden="true">
    <span className="sk-back" />
    <span className="sk-title" />
    <Bar />
  </div>
);

const Home = () => (
  <>
    <div className="brand-row skeleton sk-brand" aria-hidden="true">
      <span className="sk-circle" />
      <span className="sk-back" />
      <span className="sk-circle" />
    </div>
    <div className="skeleton sk-head" aria-hidden="true"><span className="sk-title" /></div>
    <div className="bento">
      <Skeleton kind="tile" count={2} />
      <Skeleton kind="card" count={2} />
    </div>
  </>
);

// One entry: a short card of details (when, logged by, what happened), then the Delete button.
const Entry = () => (
  <div className="skeleton sk-details" aria-hidden="true">
    <div className="card sk-rows">
      {Array.from({ length: 3 }, (_, i) => <div key={i} className="sk-row"><Bar /><Bar /></div>)}
    </div>
    <span className="sk-input" />
  </div>
);

const Form = () => (
  <div className="skeleton sk-form" aria-hidden="true">
    {Array.from({ length: 4 }, (_, i) => <div key={i} className="sk-field"><Bar className="short" /><span className="sk-input" /></div>)}
    <span className="sk-back" />
  </div>
);

const Text = () => (
  <div className="skeleton sk-form" aria-hidden="true">
    {Array.from({ length: 3 }, (_, i) => <div key={i} className="sk-field"><Bar className="short" /><Bar /><Bar /><Bar /></div>)}
  </div>
);

const BODIES = {
  detail: Entry,
  summary: () => <Skeleton kind="stats" />,
  people: () => <Skeleton kind="member" count={4} />,
  goals: () => <Skeleton kind="item" count={3} />,
  questions: () => <Skeleton kind="item" count={3} />,
  support: () => <Skeleton kind="item" count={3} />,
  schedule: () => <Skeleton kind="item" count={3} />,
  reminders: () => <Skeleton kind="item" count={3} />,
  help: Text,
  privacy: Text,
  quick: Form,
  goal: Form,
  resource: Form,
  careplan: Form,
};

// Shown for a moment when switching pages, in roughly the layout of the page that's opening. Still
// shapes like every skeleton here: no shimmer or pulse (seizure safety). Any other name is Home,
// as in App.
export default function PageSkeleton({ page }) {
  const Body = Object.hasOwn(BODIES, page) ? BODIES[page] : null;
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Body ? <><Head /><Body /></> : <Home />}
    </div>
  );
}

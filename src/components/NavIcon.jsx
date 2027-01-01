import { faChartSimple, faHouse, faPlus } from '@fortawesome/free-solid-svg-icons';

// The bottom bar's icons, in parts, so each can move in its own way when its button lights up: the house hops and
// its door opens, the graph's bars grow, the plus spins and the dots hop in turn ("The bar's icons" in styles.css).
// At rest they're the same Font Awesome icons as everywhere else (Icon.jsx).
const parts = ({ icon }) => icon[4].split(/(?=M)/); // each piece of these drawings starts with its own M
const [, DOOR] = parts(faHouse);

const DRAWINGS = {
  home: [512, 22, <g key="house" className="nav-house"><path d={faHouse.icon[4]} /><path className="nav-door" d={DOOR} /></g>],
  summary: [512, 22, parts(faChartSimple).map((bar) => <path key={bar} className="nav-bar" d={bar} />)],
  log: [448, 24, <path key="plus" className="nav-plus" d={faPlus.icon[4]} />],
  more: [448, 24, [56, 224, 392].map((x) => <circle key={x} className="nav-dot" cx={x} cy="256" r="56" />)],
};

export default function NavIcon({ name }) {
  const [width, size, drawing] = DRAWINGS[name];
  return <svg className="icon nav-icon" width={size} height={size} viewBox={`0 0 ${width} 512`} fill="currentColor" aria-hidden="true" focusable="false">{drawing}</svg>;
}

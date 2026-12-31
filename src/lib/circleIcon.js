import {
  faAppleWhole, faBasketball, faBicycle, faBookOpen, faBusSide, faCakeCandles, faCarSide, faCarrot, faCat, faCloud,
  faClover, faCookieBite, faCow, faDog, faDove, faDragon, faDrum, faFaceSmile, faFeather, faFish, faFrog, faFutbol,
  faGamepad, faGuitar, faHeadphones, faHeart, faHippo, faHorse, faHouse, faIceCream, faInfinity, faKiwiBird, faLeaf,
  faMoon, faMountainSun, faMugHot, faMusic, faOtter, faPalette, faPaw, faPizzaSlice, faPlane, faRainbow, faRibbon,
  faRobot, faRocket, faSailboat, faSeedling, faSnowflake, faStar, faSun, faTrain, faTree, faUmbrella,
  faUserAstronaut, faWater,
} from '@fortawesome/free-solid-svg-icons';
import { parseHex } from './color.js';

// The circle's icon: a Font Awesome symbol on a color, like a list icon in Reminders, or a
// photo (iconPhoto: a small JPEG data URL, made like a profile picture; see lib/avatar.js).
// Calm, friendly symbols only: no puzzle piece (many autistic people dislike it) and nothing
// that looks like an alert, such as a bolt. The infinity sign stands for autism acceptance and the ribbon
// for epilepsy awareness. firestore.rules allows exactly these symbol and color keys, or a color's code.

export const CIRCLE_ICONS = [
  ['heart', faHeart, 'Heart'],
  ['infinity', faInfinity, 'Infinity sign'],
  ['ribbon', faRibbon, 'Ribbon'],
  ['star', faStar, 'Star'],
  ['smile', faFaceSmile, 'Smile'],
  ['sun', faSun, 'Sun'],
  ['moon', faMoon, 'Moon'],
  ['rainbow', faRainbow, 'Rainbow'],
  ['cloud', faCloud, 'Cloud'],
  ['snowflake', faSnowflake, 'Snowflake'],
  ['umbrella', faUmbrella, 'Umbrella'],
  ['leaf', faLeaf, 'Leaf'],
  ['seedling', faSeedling, 'Seedling'],
  ['clover', faClover, 'Clover'],
  ['tree', faTree, 'Tree'],
  ['feather', faFeather, 'Feather'],
  ['mountain', faMountainSun, 'Mountain'],
  ['wave', faWater, 'Waves'],
  ['dove', faDove, 'Dove'],
  ['kiwi', faKiwiBird, 'Kiwi bird'],
  ['fish', faFish, 'Fish'],
  ['otter', faOtter, 'Otter'],
  ['hippo', faHippo, 'Hippo'],
  ['frog', faFrog, 'Frog'],
  ['cat', faCat, 'Cat'],
  ['dog', faDog, 'Dog'],
  ['paw', faPaw, 'Paw print'],
  ['horse', faHorse, 'Horse'],
  ['cow', faCow, 'Cow'],
  ['dragon', faDragon, 'Dragon'],
  ['apple', faAppleWhole, 'Apple'],
  ['carrot', faCarrot, 'Carrot'],
  ['icecream', faIceCream, 'Ice cream'],
  ['cookie', faCookieBite, 'Cookie'],
  ['pizza', faPizzaSlice, 'Pizza'],
  ['cake', faCakeCandles, 'Birthday cake'],
  ['mug', faMugHot, 'Warm drink'],
  ['ball', faFutbol, 'Soccer ball'],
  ['basketball', faBasketball, 'Basketball'],
  ['bike', faBicycle, 'Bike'],
  ['music', faMusic, 'Music'],
  ['guitar', faGuitar, 'Guitar'],
  ['drum', faDrum, 'Drum'],
  ['headphones', faHeadphones, 'Headphones'],
  ['art', faPalette, 'Paint palette'],
  ['book', faBookOpen, 'Book'],
  ['game', faGamepad, 'Game controller'],
  ['robot', faRobot, 'Robot'],
  ['rocket', faRocket, 'Rocket'],
  ['astronaut', faUserAstronaut, 'Astronaut'],
  ['plane', faPlane, 'Plane'],
  ['train', faTrain, 'Train'],
  ['bus', faBusSide, 'Bus'],
  ['car', faCarSide, 'Car'],
  ['sailboat', faSailboat, 'Sailboat'],
  ['home', faHouse, 'House'],
];

// One tap each: the same soft colors as the app's palettes (More → Appearance), plus gold. iconColor is
// one of these keys, or any other color as "#rrggbb".
export const CIRCLE_COLORS = [
  ['lavender', 'Lavender', '#c9b8ea'],
  ['blue', 'Soft blue', '#a9cbea'],
  ['green', 'Sage', '#b3cfb8'],
  ['pink', 'Soft pink', '#e9bcd6'],
  ['earth', 'Earth', '#d8c7aa'],
  ['gold', 'Gold', '#f0d58a'],
];

export const DEFAULT_ICON = { icon: 'heart', iconColor: 'lavender', iconPhoto: '' };

const SYMBOL = Object.fromEntries(CIRCLE_ICONS.map(([key, fa]) => [key, fa]));
const HEX = Object.fromEntries(CIRCLE_COLORS.map(([key, , hex]) => [key, hex]));

// The color of an iconColor, and back again. Anything unknown is lavender.
export const hexOf = (iconColor) => HEX[iconColor] || (/^#/.test(iconColor) && parseHex(iconColor)) || HEX.lavender;
export const colorKeyOf = (hex) => CIRCLE_COLORS.find(([, , c]) => c === hex)?.[0] || hex;

// What to draw for a circle: its photo, else its symbol, else null (circles from before icons).
export function circleIconOf(circle) {
  if (circle?.iconPhoto) return { photo: circle.iconPhoto };
  const symbol = SYMBOL[circle?.icon];
  return symbol ? { symbol, color: hexOf(circle.iconColor) } : null;
}

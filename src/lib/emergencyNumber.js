// The number Emergency info calls. Each circle keeps its own in the care plan (profile.emergencyNumber), since 911
// only works in some countries. Circles from before this have none, and were all made when it was always 911.
export const DEFAULT_EMERGENCY_NUMBER = '911';

const isNumber = (v) => typeof v === 'string' && /^\d{2,6}$/.test(v);
export const emergencyNumberOf = (circle) => {
  const saved = circle?.profile?.emergencyNumber;
  return isNumber(saved) ? saved : DEFAULT_EMERGENCY_NUMBER;
};

// [number to save, error]. Spaces are fine ("1 1 2"); anything but a short number isn't.
export function cleanEmergencyNumber(text) {
  const number = String(text || '').replace(/[\s-]/g, '');
  return isNumber(number) ? [number, null] : [null, 'Enter your local emergency number, like 911 or 112.'];
}

// Only where one number is known to reach an ambulance. Everywhere else is left for the person to type, as a wrong
// guess is worse than none.
const AMERICA_911 = [
  'New_York', 'Detroit', 'Chicago', 'Menominee', 'Denver', 'Boise', 'Phoenix', 'Los_Angeles', 'Anchorage', 'Juneau', 'Sitka', 'Metlakatla',
  'Yakutat', 'Nome', 'Adak', 'Puerto_Rico', 'Indianapolis', 'Louisville',
  'Toronto', 'Montreal', 'Vancouver', 'Edmonton', 'Calgary', 'Winnipeg', 'Regina', 'Swift_Current', 'Halifax', 'Moncton', 'Glace_Bay',
  'Goose_Bay', 'St_Johns', 'Whitehorse', 'Yellowknife', 'Dawson_Creek', 'Fort_Nelson', 'Creston', 'Thunder_Bay',
  'Mexico_City', 'Cancun', 'Merida', 'Monterrey', 'Matamoros', 'Chihuahua', 'Ciudad_Juarez', 'Ojinaga', 'Hermosillo', 'Mazatlan',
  'Bahia_Banderas', 'Tijuana',
];
const EUROPE_112 = [
  'Dublin', 'Lisbon', 'Madrid', 'Paris', 'Brussels', 'Amsterdam', 'Luxembourg', 'Berlin', 'Busingen', 'Copenhagen', 'Stockholm',
  'Helsinki', 'Mariehamn', 'Tallinn', 'Riga', 'Vilnius', 'Warsaw', 'Prague', 'Bratislava', 'Budapest', 'Vienna', 'Ljubljana', 'Zagreb',
  'Rome', 'Malta', 'Athens', 'Sofia', 'Bucharest',
];
const BY_ZONE = {
  ...Object.fromEntries(AMERICA_911.map((z) => [`America/${z}`, '911'])),
  'Pacific/Honolulu': '911',
  ...Object.fromEntries(EUROPE_112.map((z) => [`Europe/${z}`, '112'])),
  'Atlantic/Canary': '112', 'Atlantic/Madeira': '112', 'Atlantic/Azores': '112', 'Atlantic/Reykjavik': '112', 'Asia/Nicosia': '112',
  'Europe/London': '999', 'Europe/Belfast': '999',
  'Pacific/Auckland': '111', 'Pacific/Chatham': '111',
  'Asia/Kolkata': '112', 'Asia/Calcutta': '112',
};

// A first answer from the phone's time zone, or '' when it can't tell. Always shown, so it can be corrected.
export function guessEmergencyNumber(zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  if (/^Australia\//.test(zone)) return '000';
  if (/^America\/(Indiana|Kentucky|North_Dakota)\//.test(zone)) return '911';
  return Object.hasOwn(BY_ZONE, zone) ? BY_ZONE[zone] : '';
}

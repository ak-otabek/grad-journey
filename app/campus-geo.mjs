import { openFootprints } from './assets/approach-footprints.mjs';

// Local east/south metres use the same origin as the OSM footprint extraction.
// Rotate the mapped pitch axis into the bowl's x-axis. Scene heights are illustrative.
const origin = { latitude: 26.307641, longitude: 50.151721 };
const metresPerLatitude = 110797;
const metresPerLongitude = 99751;
const scenePerMetre = .97;
const angle = .56;
const cos = Math.cos(angle);
const sin = Math.sin(angle);

export function metresToCampus([east, south]) {
  return [(east * cos - south * sin) * scenePerMetre, (east * sin + south * cos) * scenePerMetre];
}

export function campusToGeo(x, z) {
  const east = (x * cos + z * sin) / scenePerMetre;
  const south = (-x * sin + z * cos) / scenePerMetre;
  return { latitude: origin.latitude - south / metresPerLatitude, longitude: origin.longitude + east / metresPerLongitude };
}

const [towerX, towerZ] = metresToCampus([
  (50.142833 - origin.longitude) * metresPerLongitude,
  (origin.latitude - 26.308446) * metresPerLatitude,
]);

export function campusGround(x, z) {
  const campusHill = Math.exp(-(((x - towerX) / 240) ** 2 + ((z - towerZ) / 265) ** 2)) * 29;
  const blend = Math.max(0, Math.min(1, (Math.hypot(x, z) - 235) / 215));
  const ridges = (Math.sin(x / 55 + z / 62) + Math.cos(z / 69 - x / 74)) * 1.45;
  return -.21 + (campusHill + ridges) * blend * blend * (3 - 2 * blend);
}

export function geoToCampus(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  const [x, z] = metresToCampus([(longitude - origin.longitude) * metresPerLongitude, (origin.latitude - latitude) * metresPerLatitude]);
  return [x, campusGround(x, z) + .16, z];
}

// The marked demo area approximates the mapped grounds. It is not a cadastral boundary.
const coverage = [[-965,-920],[-481,-1060],[258,-592],[497,-196],[442,385],[34,596],[-628,332],[-1038,-304]];
export function campusContains(point) {
  if (!point) return false;
  const [x, , z] = point;
  let inside = false;
  for (let i = 0, j = coverage.length - 1; i < coverage.length; j = i++) {
    const [ax, az] = coverage[i];
    const [bx, bz] = coverage[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

export const accuracyToCampus = metres => Math.max(0, Number(metres) || 0) * scenePerMetre;

export const DASHBOARD_POSE = { eye: [174, 305, 278], look: [7, 1, 3], fov: 50 };
const portraitPose = { eye: [205, 375, 302], look: [28, 1, 47], fov: 55 };
export const getDashboardPose = portrait => portrait ? portraitPose : DASHBOARD_POSE;

function buildingAnchor(ids, height) {
  const points = openFootprints.filter(([id]) => ids.includes(id)).flatMap(([, , , , footprint]) => footprint);
  const [east, south] = points.reduce(([e, s], [x, z]) => [e + x / points.length, s + z / points.length], [0, 0]);
  const [x, z] = metresToCampus([east, south]);
  return [x, campusGround(x, z) + height, z];
}

export const building60Parts = [1239111134, 1376858818, 1376858819, 1376858820, 1376858821];

export const CAMPUS_POINTS = {
  eastGate: [93.5, 6.5, 34],
  building36: [0, 8, 0],
  b54: buildingAnchor([550001511], 15),
  b60: buildingAnchor(building60Parts, 16),
  b68: buildingAnchor([709258333], 34),
  sportsComplex: buildingAnchor([700962218], 11),
  gymnasium: buildingAnchor([638821082], 12),
  medical: buildingAnchor([700963217], 13),
  parking54: [192, 1, 84],
  parking59: [-315, 2, -158],
  parking60: [-75, 1, 155],
  universityTower: [towerX, campusGround(towerX, towerZ) + 45, towerZ],
};

export const CAMPUS_MARKERS = [
  {id:'building-68',station:'gown-pickup',point:CAMPUS_POINTS.b68,label:{ar:'مبنى ٦٨ · العمادات',en:'Building 68 · Deanships'}},
  {id:'gate', station:'gate', point:CAMPUS_POINTS.eastGate, label:{ar:'البوابة الشرقية ٣',en:'East Gate 3'}},
  {id:'building-36', station:'seating', point:CAMPUS_POINTS.building36, label:{ar:'الاستاد الرياضي · مبنى ٣٦',en:'Sports Stadium · Building 36'}},
  {id:'building-54', station:'gown-pickup', point:CAMPUS_POINTS.b54, label:{ar:'مبنى ٥٤',en:'Building 54'}},
  {id:'building-60', station:'gate', point:CAMPUS_POINTS.b60, label:{ar:'مركز الملك فهد للمؤتمرات',en:'King Fahd Conference Center'}},
  {id:'parking-60', station:'parking', point:CAMPUS_POINTS.parking60, label:{ar:'مواقف ٦٠',en:'Parking 60'}},
  {id:'parking-54', station:'parking', point:CAMPUS_POINTS.parking54, label:{ar:'مواقف ٥٤',en:'Parking 54'}},
  {id:'building-39', station:null, point:CAMPUS_POINTS.sportsComplex, label:{ar:'المجمع الرياضي · مبنى ٣٩',en:'Sports Complex · Building 39'}},
  {id:'building-11', station:null, point:CAMPUS_POINTS.gymnasium, label:{ar:'صالة الجبل الرياضية · مبنى ١١',en:'Jebel Gymnasium · Building 11'}},
  {id:'medical-center', station:null, point:CAMPUS_POINTS.medical, label:{ar:'المركز الطبي · مبنى ٢٧',en:'Medical Center · Building 27'}},
  {id:'tower', station:null, point:CAMPUS_POINTS.universityTower, label:{ar:'برج الجامعة',en:'University Water Tower'}},
];

// Organizer gate 3 and portal direction. The curb cuts and intermediate sidewalk are schematic.
export const ARRIVAL_WALK = [
  [136, 78], [131, 72], [126, 66], [121, 60], [116, 54], [110, 47],
  [103, 40], [96, 35], [90, 32], [83, 29.4], [75, 26.6], [66, 23.5],
];

export const CAMPUS_ROUTE = ARRIVAL_WALK.map(([x, z]) => [x, .158, z]);

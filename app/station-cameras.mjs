import { CAMPUS_POINTS, campusGround } from './campus-geo.mjs';
import { registerTranslation } from './i18n.mjs';

// An editorial set in the shared Three.js scene, outside the campus map.
// Digital steps and the unlocated shuttle diagram use this set without GPS.
export const VIGNETTE_ORIGIN = [1540, 0, 1210];
export const vignettePoint = position => position.map((value, axis) => value + VIGNETTE_ORIGIN[axis]);

const copy = {
  'المراجعة الإلكترونية': 'Online review',
  'موعد الاستلام الشخصي': 'Personal pickup appointment',
  'معاينة مبنى الاستلام': 'Pickup building preview',
  'واجهة مبنى توضيحية': 'Illustrative building frontage',
  'الدعوات الإلكترونية': 'Digital invitations',
  'معاينة الاصطفاف': 'Lineup preview',
  'تدريب على المسيرة': 'Procession practice',
  'موقع التجمع بانتظار الإعلان': 'Assembly location pending',
  'محيط مواقف الاستاد': 'Stadium parking area',
  'مواقف ٥٤': 'Parking 54',
  'مواقف ٥٩': 'Parking 59',
  'مخطط إرشادي للحافلات': 'Shuttle boarding guide',
};
for (const [ar, en] of Object.entries(copy)) registerTranslation(ar, en);

const digital = (vignette, eye, look, view, fov = 47, portraitFov = 65) => ({
  vignette, eye: vignettePoint(eye), look: vignettePoint(look), view, fov, portraitFov,
});
const eyeAt = (x, z) => [x, campusGround(x, z) + 1.74, z];

const status = digital('status', [.62, 1.74, 4.45], [0, 1.48, -.06], 'المراجعة الإلكترونية', 45);
const schedule = digital('schedule', [-1.04, 1.74, 3.8], [0, 1.43, -.08], 'موعد الاستلام الشخصي', 48);
const invitations = digital('invitations', [.36, 1.67, 4.74], [.08, 1.42, -.07], 'الدعوات الإلكترونية', 45);
const buses = digital('buses', [-2.23, 1.54, 4.52], [-.04, .99, -.11], 'مخطط إرشادي للحافلات', 43);

export function getApproachViews(isFemale, profile) {
  // The organizer supplies a room, while the building fronts are campus model views.
  const pickup = isFemale
    ? {eye: eyeAt(-482,-605), look: [-506.7,21,-592], building: 'مبنى ٦٨'}
    : {eye: eyeAt(165,113), look: [177.5,3.3,140], building: 'مبنى ٥٤'};
  return {
    status: {...status, vignetteData: {graduate: profile.name, degree: profile.degree}},
    schedule: {...schedule, vignetteData: {date: profile.gown_pickup_date, room: profile.gown_pickup_location}},
    pickup: {
      eye: pickup.eye, look: pickup.look, view: 'معاينة مبنى الاستلام', fov: 55,
      labels: [{point: pickup.look.map((value, axis) => value + (axis === 1 ? 2.1 : 0)),
        name: pickup.building, sub: 'واجهة مبنى توضيحية', style: 'gold'}],
    },
    invitations: {...invitations, vignetteData: {tickets: profile.guest_tickets}},
    rehearsal: {
      eye: [50,1.74,32], look: [6,2,-10], view: 'معاينة الاصطفاف', fov: 55,
      labels: [{point: [37,1.8,22], name: 'تدريب على المسيرة', sub: 'موقع التجمع بانتظار الإعلان', style: 'gold'}],
    },
    parking: {
      eye: eyeAt(219,109), look: [188,1.65,82], view: 'محيط مواقف الاستاد', fov: 52,
      labels: [{point: [192,2.9,84], name: 'مواقف ٥٤', sub: 'المخطط التاريخي', style: 'gold'},
        {point: CAMPUS_POINTS.parking59, name: 'مواقف ٥٩', sub: 'المخطط التاريخي'},
        {point: CAMPUS_POINTS.parking60, name: 'مواقف ٦٠', sub: 'المخطط التاريخي'}],
    },
    buses: {...buses, vignetteData: {isFemale}},
  };
}

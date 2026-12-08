// Cool ambient light and a warmer key preserve the contrast in the Earth frame.
const evening = {
  sunNight:.72, hemiNight:.48, sunColor:0xffe4c8, groundColor:0x404f65, fogColor:0x3a4d6b
};
export const sceneStyles = {
  'graduation-status': {sun:1.36, hemi:1.38, dusk:.9, fog:.00125},
  'gown-schedule': {sun:1.36, hemi:1.31, dusk:.83, fog:.00145},
  'gown-pickup': {sun:1.32, hemi:1.42, dusk:1, fog:.0025},
  invitations: {sun:1.28, hemi:1.34, dusk:.95, fog:.0018},
  rehearsal: {sun:1.4, hemi:1.40, dusk:.95, fog:.0012},
  parking: {sun:1.36, hemi:1.48, dusk:1, fog:.00095},
  buses: {sun:1.18, hemi:1.28, dusk:1, fog:.0032, gateAccent:true},
  seating: {sun:1.38, hemi:1.5, dusk:1, fog:.00095},
  aisle: {sun:1.24, hemi:1.45, dusk:1, fog:.0022},
  seat: {sun:1.24, hemi:1.45, dusk:1, fog:.0022},
  lineup: {sun:1.3, hemi:1.46, dusk:1, fog:.0022},
  'north-arch': {sun:1.4, hemi:1.55, dusk:1, fog:.0022},
  'stage-approach': {sun:1.9, hemi:1.8, dusk:.95, fog:.0022},
  return: {sun:1.3, hemi:1.46, dusk:1, fog:.0022},
  after: {sun:1.32, hemi:1.4, dusk:1, fog:.0028},
};

export function getSceneStyle(key,elevation=0){
  if(key==='gate'||key==='entrance')return {...evening,sun:1.17,hemi:1.29,dusk:1,fog:.0034,gateAccent:true,sunNight:1.43,hemiNight:.73,fogColor:0x344861};
  const reviewed=sceneStyles[key];
  if(reviewed)return {...evening,...reviewed};
  return {...evening,sun:2.75,hemi:1.8,dusk:0,fog:elevation>25?.00095:.0022,sunNight:1.43,hemiNight:.73};
}

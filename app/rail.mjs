import { v5ToWorld, getSeatRoute, seatForProfile, stadium } from './stadium-data.mjs';
import { ARRIVAL_WALK } from './campus-geo.mjs';
import { getApproachViews } from './station-cameras.mjs';

export const toVenue = ([x, z], y = 0) => [(x - 1870) * .0625, y, (z - 1228) * .054];
const [ox, , oz] = v5ToWorld([1870, 1228]);
const [ex, , ez] = v5ToWorld([1871, 1228]);
const [sx, , sz] = v5ToWorld([1870, 1229]);
const determinant = (ex - ox) * (sz - oz) - (sx - ox) * (ez - oz);
export function remap([x, , z], y = 0) {
  const dx = x - ox;
  const dz = z - oz;
  const u = (dx * (sz - oz) - dz * (sx - ox)) / determinant;
  const v = ((ex - ox) * dz - (ez - oz) * dx) / determinant;
  return [u * .0625, y, v * .054];
}

const point = (x, z, y = 0) => [x, y, z];
const H = .112;
const gateLabel = { point: [93.5, 5.58, 34], name: 'البوابة الشرقية ٣', sub: 'الاستاد الرياضي · مبنى ٣٦', style: 'gold' };
const gateArrowLabel = {...gateLabel,point:[93.5,8.0,34],style:'gold gate-pin',floating:true,worldSpace:true};
const stageLabel = {point:[-67,6.8,0],name:'منصة الحفل',sub:'الطرف الغربي'};
const flatten = list => list.flatMap(segment => segment.points.map(p => remap(p)));
const clean = list => list.filter((p,i)=>i===0 || Math.hypot(p[0]-list[i-1][0], p[1]-list[i-1][1], p[2]-list[i-1][2])>.055);
const along = (list, fraction) => {
  const lengths = list.slice(1).map((p,i)=>Math.hypot(p[0]-list[i][0],p[1]-list[i][1],p[2]-list[i][2]));
  let remaining = lengths.reduce((n,len)=>n+len,0)*Math.min(1, Math.max(0,fraction));
  for (const [i, len] of lengths.entries()) {
    if (remaining <= len && len > 0) return mixPoint(list[i],list[i+1],remaining/len);
    remaining -= len;
  }
  return list.at(-1);
};
const withY = ([x,,z],y) => [x,y,z];
const mix = (a,b,t) => a+(b-a)*t;
const mixPoint = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
const earth = (key, order, eye, look, options = {}) => ({key,station:key,order,eye,look,fov:53,view:'منظور المسار',...options});
const EYE_HEIGHT = 1.74;
const floorEye = ([x,,z]) => [x, EYE_HEIGHT, z];
const foyerWalk = ARRIVAL_WALK.map(([x,z]) => [x,EYE_HEIGHT,z]);
const gateStart = foyerWalk[0];
const gateEnd = foyerWalk.at(-1);
const gateLook = [90,3.8,32];
const floorLook = [53,1.45,17];

// Fit the technical guide's counterclockwise route to the modeled track,
// north arch opening and central west deck steps.
const eastProcessionLane = 54;
const northProcessionLane = -36;
const westProcessionLane = -52.35;
const lineupEye = [eastProcessionLane,EYE_HEIGHT,17.5];
const archEye = [10.5,EYE_HEIGHT,northProcessionLane];
const stageEye = [westProcessionLane,EYE_HEIGHT,0];
const diplomaEye = [-57,2.55,0];
const stageWalk = [stageEye,[-53.95,EYE_HEIGHT,0],[-55.625,2.55,0],diplomaEye];

function departureView(exit) {
  const destination=remap(exit.point,H);
  // Frame the last stretch of the assigned passage from inside the bowl.
  const centerX=32*Math.sign(destination[0]);
  const dx=destination[0]-centerX,dz=destination[2];
  const radius=Math.hypot(dx,dz);
  const onApproach=(distance,y)=>point(centerX+dx*distance/radius,dz*distance/radius,y);
  const eye=onApproach(30,EYE_HEIGHT);
  return {
    eye,
    look:onApproach(radius,1.05),
    portraitLook:onApproach(radius,-3.65),
    route:[onApproach(26,H),destination],
    routeDistance:4,
    labels:[{point:onApproach(49,3.1),name:exit.label,sub:'اتبع اللوحات وإشارة المنظمين',style:'gold'}]
  };
}

// A fixed rounding distance preserves narrow corridors even where legs are long.
function roundedWalk(points, radius = 1.15) {
  const path = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const trim = q => {
      const distance = Math.hypot(...p.map((value,axis) => q[axis] - value));
      return mixPoint(p,q,Math.min(.25,radius / distance));
    };
    const before = trim(points[i - 1]);
    const after = trim(points[i + 1]);
    for (let step = 0; step <= 6; step++) {
      const t = step / 6;
      path.push(mixPoint(mixPoint(before, p, t), mixPoint(p, after, t), t));
    }
  }
  path.push(points.at(-1));
  return clean(path);
}

function splitAislePath(points,fromEnd){
  const route=[...points];
  let remaining=fromEnd;
  for(let i=route.length-1;i>0;i--){
    const end=route[i],start=route[i-1];
    const distance=Math.hypot(end[0]-start[0],end[2]-start[2]);
    if(distance>=remaining){
      const at=mixPoint(end,start,remaining/distance);
      return {before:clean([...route.slice(0,i),at]),after:clean([at,...route.slice(i)])};
    }
    remaining-=distance;
  }
  return {before:route.slice(0,1),after:route};
}

// Drop sub-metre backtracks where adjacent historical aisle segments meet.
function seatingApproach(points){
  return clean(points).filter(([x,,z],i,list)=>{
    if(i===0||i===list.length-1)return true;
    const [ax,,az]=list[i-1], [bx,,bz]=list[i+1];
    if(Math.min(Math.hypot(x-ax,z-az),Math.hypot(x-bx,z-bz))>.75)return true;
    return (x-ax)*(x-bx)+(z-az)*(z-bz)<=0;
  });
}

function seatExitPath(seatPath, accessX){
  const backToAisle = [...seatPath].reverse();
  const aisle = backToAisle.findIndex(([x])=>x>=accessX-.001);
  if(aisle<1)return backToAisle.slice(0,1);
  const before=backToAisle[aisle-1];
  const after=backToAisle[aisle];
  const t=Math.min(1,(accessX-before[0])/(after[0]-before[0]));
  return [...backToAisle.slice(0,aisle),mixPoint(before,after,t)];
}

function registerGuide(stops, first, last, {campus=false,seatTarget=null}={}) {
  const route=[];
  const guide={route,routeScale:campus?'campus':undefined,seatTarget};
  const lift=campus?.158:H;
  let distance=0;
  Object.assign(stops[first],guide,{routeDistance:0});
  for(let index=first+1;index<=last;index++){
    const stop=stops[index];
    const ground=stop.walk.map(([x,y,z])=>[x,y-EYE_HEIGHT+lift,z]);
    route.push(...(route.length?ground.slice(1):ground));
    stop.incomingGuide=guide;
    stop.incomingGuideOffset=distance;
    distance+=stop.walkDistance;
    Object.assign(stop,guide,{routeDistance:distance});
  }
  if(seatTarget){
    route.push(withY(seatTarget.point,route.at(-1)[1]));
    guide.seatMarkerAt=Math.max(0,distance-15);
    for(let index=first;index<=last;index++)stops[index].seatMarkerAt=guide.seatMarkerAt;
  }
}

function detailStops(profile, practice) {
  const isFemale = profile.gender === 'أنثى' || /-F[BG]$/.test(profile.seat_zone);
  const zone = seatForProfile(profile);
  const modelRoute = getSeatRoute(profile,{ practiceSeatId:practice?.id });
  const seatingEye = [53,EYE_HEIGHT,17];
  const accessPath = modelRoute ? flatten(modelRoute.seating.slice(3)) : [point(49,0)];
  const local = seatingApproach([point(53,17),point(50,10),...accessPath]);
  const aisle = modelRoute?.seating.findLast(bit=>bit.aisleId);
  const section = modelRoute?.section ?? zone?.section;
  const destination = local.at(-1);
  const seatTarget = section ? {point:withY(destination,practice?.point[1]??0),practice:!!practice} : null;
  const ownLabel = section ? {point:withY(destination,1.05),name:practice?'كرسي تدريبي':section.collegeName,
    sub:practice?practice.id:zone?.label,style:'gold seat-arrival',floating:true,priority:5} : null;
  const { status, schedule, pickup, invitations, rehearsal, parking, buses } = getApproachViews(isFemale, profile);
  const seatingLook = withY(local[1],.58);
  const toAisle=splitAislePath(local,13);
  const toSeat=splitAislePath(toAisle.after,practice?1.4:2.1);
  const aisleEye=floorEye(toAisle.after[0]);
  const seatEye=floorEye(toSeat.before.at(-1));
  const seatLook=withY(destination,practice ? .77 : .88);
  const after = departureView(zone?.exit??(isFemale?stadium.anchors.femaleExit:stadium.anchors.maleExit));
  const aisleToSeat=toSeat.before.map(floorEye);
  const firstPath=toAisle.before.map(floorEye);
  const seatingLabels=ownLabel?[ownLabel]:[];
  const accessX=accessPath[1]?.[0]??49;
  const seatExit = seatExitPath([...firstPath,...aisleToSeat.slice(1)],accessX);
  // Connect to the procession on the south-east apron and use the same access
  // aisle on the optional return. Both bypass the student entrance threshold.
  const toLineup = [...seatExit,[accessX,EYE_HEIGHT,26.5],[eastProcessionLane,EYE_HEIGHT,26.5],lineupEye];
  const returnPath = [...stageWalk].reverse().concat(
    [[westProcessionLane,EYE_HEIGHT,33],[accessX,EYE_HEIGHT,33]], [...seatExit].reverse());
  const stops = [
    earth('graduation-status',1,status.eye,status.look,status),
    earth('gown-schedule',2,schedule.eye,schedule.look,schedule),
    earth('gown-pickup',3,pickup.eye,pickup.look,pickup),
    earth('invitations',4,invitations.eye,invitations.look,invitations),
    earth('rehearsal',5,rehearsal.eye,rehearsal.look,rehearsal),
    earth('parking',6,parking.eye,parking.look,parking),
    earth('buses',7,buses.eye,buses.look,buses),
    earth('gate',8,gateStart,gateLook,{labels:[gateArrowLabel]}),
    earth('entrance',8,gateEnd,floorLook,{station:'gate',labels:[{point:[56,3.4,21],name:'مدخل الطلاب',sub:'الاستاد الرياضي',style:'gold'}],walk:foyerWalk,title:'البوابة الشرقية ٣',lead:'بعد الفحص، ادخل مع مجموعتك واتبع توجيه المنظمين إلى أرض الاستاد.'}),
    earth('seating',9,seatingEye,seatingLook,{labels:seatingLabels,walk:[gateEnd,seatingEye]}),
    earth('aisle',9,aisleEye,withY(along(toAisle.after,.3),.73),{station:'seating',labels:seatingLabels,walk:firstPath,title:'ممر منطقة الجلوس',lead:'اتبع الممر المضيء إلى منطقة كليتك. اعرض رقم الصف والمقعد على المنظم عند وصولك.'}),
    earth('seat',9,seatEye,seatLook,{station:'seating',labels:seatingLabels,walk:aisleToSeat,title:practice?'مقعد تدريبي':'منطقة مقعدك',lead:practice?'يحدّد الرمز الكرسي في الرسم التدريبي. راجع بطاقة مقعدك الفعلي يوم الحفل.':zone?zone.label+' · راجع تعيينك عند الوصول إلى القسم.':undefined}),
    earth('lineup',10,lineupEye,[eastProcessionLane,1.45,8],{
      station:'certificate',labels:[{point:[eastProcessionLane,2.4,9],name:'بداية المسيرة',sub:'جنوب شرق أرض الملعب',style:'gold'}],
      walk:toLineup,pivot:.34
    }),
    earth('north-arch',10,archEye,[4,2.72,northProcessionLane],{
      station:'certificate',labels:[{point:[4,4.7,northProcessionLane],name:'قوس المسيرة',sub:'الطرف الشمالي',style:'gold'}],
      walk:[lineupEye,[eastProcessionLane,EYE_HEIGHT,northProcessionLane],archEye],cornerRadius:5.4
    }),
    earth('stage-approach',10,stageEye,[-65,2.9,0],{
      station:'certificate',labels:[stageLabel],
      walk:[archEye,[westProcessionLane,EYE_HEIGHT,northProcessionLane],stageEye],cornerRadius:5.4
    }),
    earth('diploma',10,diplomaEye,[-65,2.50,0],{station:'certificate',view:'على المنصة',labels:[],walk:stageWalk}),
    earth('return',10,seatEye,seatLook,{station:'certificate',labels:seatingLabels,walk:returnPath,pivot:.22,optionalPreview:true}),
    earth('after',11,after.eye,after.look,{...after,fov:53,portraitFov:55})
  ];
  const prepared=stops.map(stop=>{
    const walk = stop.walk?.length > 1 ? roundedWalk(clean(stop.walk),stop.cornerRadius) : undefined;
    const distances = walk?.reduce((steps,point,i)=>{
      steps.push(i ? steps[i-1]+Math.hypot(...point.map((value,axis)=>value-walk[i-1][axis])) : 0);
      return steps;
    },[]);
    const travel={walk,distances,walkDistance:distances?.at(-1)};
    return {...stop,...travel,headings:walk?trackHeadings(travel,stop.key==='aisle'):undefined,zone:zone?.fixtureZone,aisle:stop.order===9?aisle:undefined};
  });
  const at=key=>prepared.findIndex(stop=>stop.key===key);
  registerGuide(prepared,at('seat'),at('lineup'));
  registerGuide(prepared,at('diploma'),at('return'),{seatTarget});
  registerGuide(prepared,at('lineup'),at('diploma'));
  registerGuide(prepared,at('gate'),at('seat'),{campus:true,seatTarget});
  return prepared;
}
export function makeStops(profile, practice) { return detailStops(profile, practice); }

// Optional walking previews remain seekable by key and outside sequential travel.
export function nextRailIndex(stops, from, direction) {
  const next = from + direction;
  return stops[next]?.optionalPreview ? next + direction : next;
}

const clamp = x=>Math.max(0,Math.min(1,x));
const smooth = t=>{ t=clamp(t); return t*t*(3-2*t); };
function nearestHeading(heading, reference) {
  const difference=heading-reference;
  return reference+Math.atan2(Math.sin(difference),Math.cos(difference));
}

function viewAngles({eye,look}) {
  const dx=look[0]-eye[0],dy=look[1]-eye[1],dz=look[2]-eye[2];
  return [Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz))];
}

function trackPoint(stop,distance) {
  const d=Math.min(stop.walkDistance,Math.max(0,distance));
  const end=stop.distances.findIndex(value=>value>=d);
  if(end<1)return stop.walk[0];
  const start=stop.distances[end-1];
  return mixPoint(stop.walk[end-1],stop.walk[end],(d-start)/(stop.distances[end]-start));
}

function trackHeadings(stop, aisle) {
  const length=stop.walkDistance;
  const segments=Math.max(1,Math.ceil(length/.3));
  const behindDistance=Math.min(aisle ? .6 : 2.3,length*.19);
  const aheadDistance=Math.min(aisle ? 6.8 : 5.2,length*.28);
  const headings=[];
  for(let index=0;index<=segments;index++){
    const distance=length*index/segments;
    const behind=trackPoint(stop,distance-behindDistance);
    const ahead=trackPoint(stop,distance+aheadDistance);
    const heading=Math.atan2(ahead[2]-behind[2],ahead[0]-behind[0]);
    // Keep the heading continuous across the -π/+π boundary on tight turns.
    // The same scroll position then restores the same angle in either direction.
    headings.push(index?nearestHeading(heading,headings[index-1]):heading);
  }
  return headings;
}

export function sampleRail(stops, progress, portrait = false) {
  const lower = Math.max(0, Math.min(stops.length-1,Math.floor(progress)));
  const a = stops[lower];
  const b = stops[Math.min(stops.length-1,lower+1)];
  const fraction = clamp(progress-lower);
  const stop = fraction < .5 ? a : b;
  const viewFov = view => portrait ? view.portraitFov ?? 65 : view.fov ?? 53;
  const viewLook = view => portrait ? view.portraitLook ?? view.look : view.look;
  if (!fraction || a===b) return {eye:a.eye,look:viewLook(a),fov:viewFov(a)};
  if (!b.walk) {
    if(!['gown-pickup','rehearsal','parking'].includes(stop.key))return {eye:stop.eye,look:viewLook(stop),fov:viewFov(stop)};
    // Slight camera parallax through these physical views while the framed
    // station pose remains exact at its navigation stop.
    const local=fraction-(stop===a?0:1);
    const sway=Math.sin(local*Math.PI);
    const facing=stop.look.map((v,i)=>v-stop.eye[i]);
    const length=Math.hypot(facing[0],facing[2])||1;
    const sweep=Math.min(.94,length*.033)*sway;
    const eye=[stop.eye[0]-facing[2]/length*sweep,stop.eye[1]+sweep*.22,stop.eye[2]+facing[0]/length*sweep];
    return {eye,look:stop.look,fov:viewFov(stop)-sway*1.4};
  }
  const pivot=b.pivot??0;
  const walkFraction=clamp((fraction-pivot)/(1-pivot));
  const ramp=.085;
  const value = walkFraction < ramp ? .5*walkFraction*walkFraction/ramp
    : walkFraction > 1-ramp ? 1-ramp-.5*(1-walkFraction)**2/ramp : walkFraction-ramp*.5;
  const t = value/(1-ramp);
  const length=b.walkDistance;
  const distance=t*length;
  const level=trackPoint(b,distance);
  const headingIndex=t*(b.headings.length-1);
  const headingStart=Math.floor(headingIndex);
  const heading=mix(b.headings[headingStart],b.headings[Math.ceil(headingIndex)],headingIndex-headingStart);
  const forwardX=Math.cos(heading),forwardZ=Math.sin(heading);
  const ease=smooth(distance/.85)*smooth((length-distance)/.85);
  const stride=distance*Math.PI*2/1.47;
  const sway=ease*(.027*Math.sin(stride)+.008*Math.sin(stride*.42));
  const rise=ease*(.023*Math.sin(stride*2)+.006*Math.sin(stride*.74));
  const eye=[level[0]-forwardZ*sway,level[1]+rise,level[2]+forwardX*sway];
  const [initialYaw,initialPitch]=viewAngles(a);
  const [finalYaw,finalPitch]=viewAngles(b);
  const shoulder=Math.min(.30,Math.max(b.order===10?0:.16,5.6/length));
  const enter=pivot?smooth(fraction/pivot):smooth(t/Math.max(shoulder,.21));
  const leave=smooth((t-1+shoulder)/shoulder);
  const start=nearestHeading(initialYaw,b.headings[0]);
  const end=nearestHeading(finalYaw,b.headings.at(-1));
  const yaw=mix(mix(start,heading-sway*.081,enter),end,leave);
  const floorPitch=b.key==='aisle'?-.14:-.036;
  const pitch=mix(mix(initialPitch,floorPitch-rise*.056,enter),finalPitch,leave);
  const look=[eye[0]+8*Math.cos(pitch)*Math.cos(yaw),eye[1]+8*Math.sin(pitch),eye[2]+8*Math.cos(pitch)*Math.sin(yaw)];
  return {eye,look,fov:mix(viewFov(a),viewFov(b),t),distance};
}

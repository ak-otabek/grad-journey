import {DEFAULT_PROFILE_ID,DEFAULT_DEMO_NOW,loadJourneyData,resolveStation,resolveBeats,recommendStation} from './journey-data.mjs';
import {stadium,seatForProfile,searchSeats,getSeatRoute} from './stadium-data.mjs';
import {makeStops,nextRailIndex,sampleRail,remap,toVenue} from './rail.mjs';
import {createForeground} from './foreground.mjs';
import {getLanguage,setLanguage,startLocalization,localizeDOM,english,searchArabic,untranslatedDOM,registerTranslation} from './i18n.mjs';
import {englishStation,englishCollege,registerResolvedCopy} from './english-content.mjs';
import {createScrollTravel,attachScrollGestures,scrollOffsets} from './travel.mjs';
import {arrivalText,mountArrival,riyadhNow} from './arrival.mjs';
import {CAMPUS_MARKERS,CAMPUS_ROUTE} from './campus-geo.mjs';
import {mountPresenter} from './presenter.mjs';
import {mountWelcomeQr} from './welcome-qr.mjs';
import {mountChecklist} from './checklist.mjs';
import {mountCelebration} from './celebration.mjs';
import {renderStationGuide} from './station-guide.mjs';

const icons={
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  profile:'<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16.8 7.2-3 6.6-6.6 3 3-6.6 6.6-3Z"/>',
  layout:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10M15 10v10"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>',
  replay:'<path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7"/>',
  right:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  left:'<path d="M19 12H5m5-5-5 5 5 5"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',
  home:'<path d="m3 11 9-8 9 8m-16-1v10h14V10m-9 10v-5h4v5"/>',
  text:'<path d="M6 3h8l4 4v14H6V3Zm8 0v4h4m-9 5h6m-6 4h6"/>',
  calendar:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10h16M8 4v4m8-4v4"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>';
for(const node of document.querySelectorAll('[data-icon]')) node.innerHTML=icon(node.dataset.icon);
const $ = id => document.getElementById(id);
const node = (tag, value, className) => {
  const el=document.createElement(tag);
  if(value!==undefined)el.textContent=value;
  if(className)el.className=className;
  return el;
};
const button=(value,fn,className='surface')=>{
  const b=node('button',value,className);b.type='button';b.addEventListener('click',fn);return b;
};
const labeled=(label,input,id)=>{
  input.id=id;const l=node('label',label);l.htmlFor=id;return [l,input];
};
const ar=new Intl.NumberFormat('ar-SA');
const fold=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0670ـ]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).trim();
const mql=matchMedia('(prefers-reduced-motion: reduce)');
const foreground=createForeground($('foreground'));
const storageKey='kfupm-journey-3d-v1';
const panel=$('panel'),body=$('panelBody'),instruction=$('instruction');
let saved={};
try{saved=JSON.parse(localStorage.getItem(storageKey))??{};}catch{}
const {stations,profiles,meta}=await loadJourneyData().catch(error=>{
  $('signInMessage').textContent='تعذّر تحميل الملفات التجريبية. Demo profiles failed to load.';
  $('retryData').hidden=false;
  $('retryData').addEventListener('click',()=>location.reload());
  throw error;
});
let profile=profiles.find(p=>p.graduate_id===saved.profile)??profiles.find(p=>p.graduate_id===DEFAULT_PROFILE_ID);
let context={...saved.context,meta,mode:saved.context?.mode??'live',
  now:saved.context?.now??DEFAULT_DEMO_NOW,completed:new Set(saved.context?.completed??[])};
let preference=saved.preference??'system';
let textMode=!!saved.textMode,fallbackOnly=false;
const shotRect=$('entranceShot');
const celebration=$('celebration');
const tourDock=document.querySelector('.bottom');
const tourHeader=document.querySelector('.top');
let world,practice=null,lastBeat=-1,index=0,stops=makeStops(profile,practice);
let lastFrame=0,heroProgress=0,stationProgress=.5,detour=null,railOffsets;
let stationLandedAt=0;
// Arrival push-in for stations reached without walking: how long, and how
// much wider and further back the camera starts before settling.
const ARRIVAL_MS=1150,ARRIVAL_WIDEN=.075,ARRIVAL_PULLBACK=.07;
let arrivalPushAt=null,lastLanded=-1;
let chapterLinks=[],pendingFocus=null,offsetTimer=0,mode='',panelSource=null;
let facilityModule;
let zoom=0;
let arrival, presenter, followingUpdate=false, selectedPlace=null, liveLocation=null;
const mapHome={yaw:0,tilt:0,zoom:0,x:0,z:0};
let mapView={...mapHome},mapGoal={...mapHome},mapPointer=null;
let signedIn=!!saved.signedIn;
let stageRevealAt=null;
const reduce=()=>preference==='reduce'||(preference==='system'&&mql.matches);
const phase=()=>document.body.dataset.phase;
const t=key=>arrivalText(key,getLanguage());
const gownSchedule=stations.find(station=>station.id==='gown-schedule');
const gownPickup=stations.find(station=>station.id==='gown-pickup');
const timedContext=()=>({...context,now:riyadhNow(context),gownSchedule,gownPickup});
const recommendation=()=>recommendStation(stations,profile,timedContext());
const current=()=>stops[index];
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const arNumber=n=>ar.format(n);
const withHeight=([x,,z],y)=>[x,y,z];
function readOffsets(){
  const compact=innerWidth<680;
  if(railOffsets?.stops!==stops||railOffsets.compact!==compact){
    railOffsets={stops,compact,offsets:scrollOffsets(stops,compact)};
  }
  return railOffsets.offsets;
}
const hasTourOverlay=()=>!!detour||panel.open||$('presenter-dialog')?.open||document.hidden||presenter?.following();
const isTravelBlocked=()=>phase()!=='tour'||celebration.open||hasTourOverlay();
// Multiplies every walking move's duration; above 1 walks more slowly.
const WALK_PACE=1.15;
const travel=createScrollTravel({
  getOffsets:readOffsets,
  isReduced:()=>reduce()||textMode,
  isBlocked:isTravelBlocked,
  nextIndex:(from,direction)=>nextRailIndex(stops,from,direction),
  transitionDuration:(from,to)=>{
    if(Math.abs(from-to)!==1)return 0;
    const {walkDistance:metres,order,pivot}=stops[Math.max(from,to)];
    if(!metres)return 0;
    const base=order===10?clamp(560+metres*20,600,2300)+(pivot?350:0):clamp(470+metres*15,520,1650);
    return Math.round(base*WALK_PACE);
  },
  onProgress:schedule,
  onLand:(to,args)=>{
    const walked=Math.abs(to-lastLanded)===1&&!!stops[Math.max(to,lastLanded)]?.walkDistance;
    const changed=to!==lastLanded;
    lastLanded=to;
    index=to;stationLandedAt=performance.now();setStopUI();schedule();
    // Stations reached by a cut, not a walk, settle in with a slight push-in.
    arrivalPushAt=changed&&!walked&&!args.entry&&phase()==='tour'&&!reduce()&&!textMode?stationLandedAt:null;
    if(arrivalPushAt!==null){
      $('world').firstElementChild?.animate([{opacity:.35},{opacity:1}],{duration:380,easing:'ease-out'});
    }
    stageRevealAt=null;
    if(args.stageArrival&&!isTravelBlocked()){
      stageRevealAt=stationLandedAt+((reduce()||textMode)?0:260);
    }
    stage.sync();
    if(args.focus&&!celebration.open)instruction.focus({preventScroll:true});
  },
  onBoundary:(direction,at,args)=>{if(direction>0&&args.source==='next-button')finished();}
});
const stage=mountCelebration({
  dialog:celebration,
  view:()=>{
    const position=travel.inspect();
    return {phase:phase(),stop:stops[position.settled].key,journeyId:profile.graduate_id,
      moving:position.moving,blocked:hasTourOverlay()};
  },
  reduced:()=>reduce()||textMode,
  language:getLanguage,
  graduate:()=>({name:profile.name,college:getLanguage()==='ar'?profile.college:englishCollege(profile)}),
  // The certificate closes the journey: continuing returns to the dashboard.
  onContinue:()=>showDashboard({focus:true}),
  onGuide:instructions
});
function store(){
  const {meta,...rest}=context;
  try{localStorage.setItem(storageKey,JSON.stringify({profile:profile.graduate_id,signedIn,stop:current().key,language:getLanguage(),preference,textMode:textMode&&!fallbackOnly,
    context:{...rest,completed:[...context.completed]}}));}catch{}
}
function readStop(stop){
  const station=stations.find(s=>s.id===stop.station);
  const ctx=timedContext();
  const instruction=resolveBeats(profile,ctx).find(b=>b.id===stop.key)??resolveStation(station,profile,ctx);
  return {...instruction,...(stop.title?{title:stop.title}:{}),lead:stop.lead??instruction.summary??instruction.action};
}
function byKey(key){
  if(key==='certificate')key='lineup';
  const found=stops.findIndex(s=>s.key===key);
  if(found!==-1)return found;
  return stops.findIndex(s=>s.station===key);
}
function relayout(){
  positionTourGuide();
  revealTimelineStation();
  world?.resize();
  schedule();
}
function positionTourGuide(){
  if(phase()!=='tour')return;
  const top=tourDock.getBoundingClientRect().top;
  const head=tourHeader.getBoundingClientRect().bottom;
  document.body.style.setProperty('--tour-dock-top',top+'px');
  document.body.style.setProperty('--tour-head-bottom',head+'px');
}
function revealTimelineStation(){
  if(phase()!=='tour')return;
  const selected=chapterLinks[current().order-1];
  if(!selected)return;
  const timeline=$('timeline');
  const strip=timeline.getBoundingClientRect();
  const tab=selected.getBoundingClientRect();
  const offset=tab.left<strip.left?tab.left-strip.left:Math.max(0,tab.right-strip.right);
  if(offset)timeline.scrollLeft+=offset;
}
// The track brief (p. 7) asks for a clear progress bar and a countdown to the
// ceremony at every station.
function renderJourneyProgress(){
  const order=current().order,total=stations.length,english=getLanguage()==='en';
  const bar=$('journeyProgress');
  bar.style.setProperty('--progress',String(order/total));
  bar.setAttribute('aria-valuenow',String(order));
  bar.setAttribute('aria-valuemax',String(total));
  const label=english?`${order} of ${total}`:`${arNumber(order)} من ${arNumber(total)}`;
  $('journeyProgressLabel').textContent=label;
  bar.setAttribute('aria-label',english?`Journey progress, station ${label}`:`تقدم الرحلة، المحطة ${label}`);
  const {clock}=recommendation();
  const minutes=clock.countdownMinutes;
  const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
  let text;
  if(clock.state==='in-progress')text=english?'Ceremony underway':'الحفل جارٍ';
  else if(clock.state==='ended')text=english?'Ceremony ended':'انتهى الحفل';
  else if(english)text=days?`${days} d ${hours} h to the ceremony`:`${hours} h ${minutes%60} m to the ceremony`;
  else text=days?`${arNumber(days)} يوم و${arNumber(hours)} ساعة على الحفل`:`${arNumber(hours)} ساعة و${arNumber(minutes%60)} دقيقة على الحفل`;
  $('journeyCountdown').textContent=text;
}
function setStopUI(force=false){
  const stop=current();
  if(index===lastBeat&&!force)return;
  if(index!==lastBeat){
    zoom=0;
    detour=null;
  }
  lastBeat=index;
  registerResolvedCopy(stations,profile,timedContext(),resolveStation,resolveBeats);
  const info=readStop(stop);
  instruction.scrollTop=0;
  $('guideScroll').scrollTop=0;
  $('eyebrow').textContent='المحطة '+arNumber(stop.order)+' من '+arNumber(stations.length);
  $('title').textContent=info.title;
  $('lead').textContent=info.action;
  renderStationGuide($('guideFacts'),$('guideNext'),$('guideProfile'),info);
  $('announcement').textContent=info.title+'، المحطة '+arNumber(stop.order)+' من '+arNumber(stations.length);
  $('viewName').textContent=textMode?'العرض النصي':phase()==='dashboard'?t('overview'):stop.view;
  $('recenter').setAttribute('aria-label','أعد ضبط مشهد المحطة');
  $('seatTool').hidden=stop.order!==9;
  $('waypoint').hidden=textMode||stop.key!=='gate';
  $('sceneDestination').hidden=!['gate','entrance'].includes(stop.key);
  $('spatial').hidden=textMode;
  $('plan').setAttribute('aria-label',phase()==='dashboard'?t('tilt'):'نظرة من الأعلى');
  $('wayAssembly').textContent=profile.gender==='أنثى'?'مبنى ٦٠':'مبنى ٥٤';
  $('replay').hidden=stop.key!=='diploma';
  $('back').disabled=index===0;
  $('profile').setAttribute('aria-label','ملفي · '+profile.name);
  $('directory').setAttribute('aria-label','المرافق');
  const nextLabel=index===stops.length-1?'إنهاء الجولة':stop.key==='diploma'?'متابعة الجولة':
    stop.station==='gown-schedule'?'استلام الزي':'التالي';
  $('next').replaceChildren(document.createTextNode(nextLabel),node('span',undefined,'icon'));
  $('next').lastChild.innerHTML=icon('left');
  chapterLinks.forEach((b,i)=>{
    b.classList.toggle('past',i+1<stop.order);
    if(i+1===stop.order) b.setAttribute('aria-current','step');
    else b.removeAttribute('aria-current');
  });
  renderJourneyProgress();
  revealTimelineStation();
  clearTimeout(offsetTimer);
  offsetTimer=setTimeout(store,190);
  document.body.dataset.stop=stop.key;
  document.body.toggleAttribute('data-vignette',!!stop.vignette);
  document.body.toggleAttribute('data-scene-detour',!!detour);
  positionTourGuide();
}
function schedule(){ if(!lastFrame)lastFrame=requestAnimationFrame(draw); }
function tourSceneBounds(){
  const width=innerWidth,height=innerHeight;
  const guide=instruction.getBoundingClientRect();
  const top=tourHeader.getBoundingClientRect().bottom+10;
  const bottom=tourDock.getBoundingClientRect().top-14;
  const controls=['seatTool','spatial','waypoint','recenter'].map(id=>$(id).getBoundingClientRect())
    .filter(rect=>rect.width&&rect.height);
  const toolbar=$('spatial').getBoundingClientRect();
  const compact=width<=740;
  const focus=compact
    ? {left:16,right:width-16,top:guide.bottom+12,bottom:Math.min(bottom,...controls.map(rect=>rect.top-10))}
    : {left:guide.right+24,right:(toolbar.width?toolbar.left:width)-18,top:top+8,bottom};
  return {width,height,compact,focus,safe:{top,bottom,overlays:[guide,...controls]}};
}
function frameStationArtwork(pose,{width,height,focus:{left,right,top,bottom}}){
  const reference=Math.tan(24*Math.PI/180);
  const required=reference*Math.max(.95*height/Math.max(1,right-left),.66*height/Math.max(1,bottom-top));
  return {...pose,
    fov:clamp(Math.max(pose.fov,2*Math.atan(required)*180/Math.PI)-zoom,35,104),
    shiftX:.5-(left+right)/(2*width),
    shiftY:.5-(top+bottom)/(2*height),
  };
}
function draw(now){
  lastFrame=0;
  if(phase()==='welcome')return;
  const landingIntro=arrival?.update(now);
  if(phase()==='dashboard'||phase()==='transition'){
    if(world&&!textMode)drawDashboard(landingIntro);
    if(landingIntro!=null)schedule();
    return;
  }
  travel.advance(now);
  const p=travel.progress;
  const landing=clamp(Math.round(p),0,stops.length-1);
  if(landing!==index){index=landing;setStopUI();publishTour();}
  const display=detour??current();
  const reduced=reduce();
  const sample = reduced||textMode?index:p;
  const gateCenter=byKey('gate');
  const sceneTime=reduced?0:sample*2;
  const intro=display.vignette&&!reduced&&!travel.inspect().moving?clamp((now-stationLandedAt)/740,0,1):1;
  stationProgress=intro<1?.11+.39*(1-(1-intro)**3):clamp(sample-index+.5,0,1);
  if(intro<1)schedule();
  foreground.sample(sample,gateCenter,!!world&&!textMode&&!detour);
  let pose=detour?.pose??sampleRail(stops,sample,innerWidth/innerHeight<.95);
  const stageCenter=byKey('diploma');
  const night=clamp(1.04-Math.abs(sample-stageCenter)*.30,0,1);
  const hero=detour||textMode?0:clamp(1-Math.abs(sample-stageCenter)/.48,0,1);
  heroProgress=hero;
  if(world&&!textMode){
    const bounds=tourSceneBounds();
    pose=display.vignette?frameStationArtwork(pose,bounds):{...pose,fov:clamp(pose.fov-zoom,35,82)};
    if(!bounds.compact&&!detour&&!display.vignette){
      const arch=clamp(1-Math.abs(sample-byKey('north-arch'))/.8,0,1);
      const approach=clamp(1-Math.abs(sample-byKey('stage-approach'))/.74,0,1);
      const arc=arch*arch*(3-2*arch);
      const stage=approach*approach*(3-2*approach);
      const {left,right}=bounds.focus;
      pose.shiftX=(.5-(left+right)/(2*bounds.width))*(arc+.60*stage);
      if(arc>0){
        const factor=.68*bounds.height/Math.max(1,right-left-24);
        const widened=2*Math.atan(Math.tan(pose.fov*Math.PI/360)*factor)*180/Math.PI;
        pose.fov+=(clamp(widened,pose.fov,103)-pose.fov)*arc;
      }
    }
    if(bounds.compact&&!detour&&!display.vignette){
      const seat=clamp(1-Math.abs(sample-byKey('seat'))/.66,0,1);
      const stage=clamp(1-Math.abs(sample-stageCenter)/.86,0,1);
      const ease=t=>t*t*(3-2*t);
      // Keep the aisle arrow below the guide and lift the close-up folio above the dock.
      pose.shiftY=-.151+.141*ease(seat)+.172*ease(stage);
    }
    if(arrivalPushAt!==null&&!detour){
      const t=clamp((now-arrivalPushAt)/ARRIVAL_MS,0,1);
      const remaining=(1-t)**3;
      if(t<1){
        const [ex,ey,ez]=pose.eye,[lx,ly,lz]=pose.look,back=1+ARRIVAL_PULLBACK*remaining;
        pose={...pose,fov:pose.fov*(1+ARRIVAL_WIDEN*remaining),
          eye:[lx+(ex-lx)*back,ly+(ey-ly)*back,lz+(ez-lz)*back]};
        schedule();
      }else arrivalPushAt=null;
    }
    const sceneStop=display===current()?interactiveStop(display):display;
    const travelLeg=Number.isFinite(pose.distance)?stops[Math.ceil(sample)]:null;
    const routeGuide=travelLeg?.incomingGuide??sceneStop;
    const routeDistance=travelLeg?travelLeg.incomingGuideOffset+pose.distance:sceneStop.routeDistance;
    const campusPlan=detour?.key==='dashboard-map';
    const gateOpacity=clamp(1-Math.max(0,sample-gateCenter-.18)/.17,0,1);
    world.frame({pose,stop:sceneStop,routeGuide,routeDistance,cutoutMap:campusPlan,section:detour?.section??practice?.sectionId??seatForProfile(profile)?.sectionId,practice,hero,stationProgress,gateOpacity,night:campusPlan?0:night,time:sceneTime,location:liveLocation,selected:selectedPlace?.id,
      lighting:campusPlan?undefined:{a:stops[Math.floor(sample)].key,b:stops[Math.ceil(sample)].key,t:sample%1},
      safe:bounds.safe});
    positionPlace();
  }
  if(stageRevealAt!==null){
    if(isTravelBlocked())stageRevealAt=null;
    else if(now>=stageRevealAt){
      stageRevealAt=null;
      stage.arrive({from:'stage-approach',intent:'procession'});
    }
    else schedule();
  }
}
function seek(key,args={}){
  const to=typeof key==='number'?clamp(key,0,stops.length-1):byKey(key);
  if(to<0)return false;
  if(!followingUpdate&&presenter?.following())return false;
  if(phase()==='dashboard')setPhase('tour');
  if(phase()!=='tour'&&args.source!=='initial')return false;
  stageRevealAt=null;
  if(detour){closeCampusPlan();detour=null;setStopUI(true);}
  if(args.history){
    const path='#'+stops[to].key;
    if(location.hash!==path)history.pushState({stop:stops[to].key},'',path);
  }
  const result=travel.seek(to,{...args,source:args.source??'control'});
  if(result&&!followingUpdate)publishTour(stops[to].key);
  return result;
}
const release=()=>travel.pause();
function step(direction,args={}){
  if(phase()!=='tour'||panel.open||stageRevealAt!==null||presenter?.following())return false;
  if(detour){closeCampusPlan();detour=null;setStopUI(true);schedule();return false;}
  const stageArrival=direction>0&&stops[travel.inspect().settled].key==='stage-approach';
  const result=travel.step(direction,{focus:args.source!=='gesture',...args,stageArrival});
  if(result){
    closePlace(false);
    publishTour(stops[travel.inspect().target].key);
  }
  return result;
}
function setText(value){
  textMode=value||fallbackOnly;
  if(textMode&&phase()==='tour')settleMotion();
  document.body.dataset.text=String(textMode);
  setStopUI(true);schedule();store();
}
const placeCopy = {
  gate:['تجمّع أولًا في المبنى المخصص لك. ادخل من البوابة الشرقية ٣ عندما يوجّهك المنظمون.','Assemble at your assigned building first. Enter through Stadium East Gate 3 when staff direct your group.'],
  'building-36':['استاد الجامعة، وفيه مناطق الجلوس وممر المسيرة والمنصة الغربية.','The university stadium contains the seating sections, procession route and west stage.'],
  'building-54':['نقطة تجمع الخريجين قبل دخول الاستاد حسب خطة الحفل.','The men’s graduate assembly point before stadium entry under the ceremony plan.'],
  'building-68':['مبنى العمادات وموقع استلام الزي للخريجات وفق التعليمات التجريبية.','The deanships building and women’s gown pickup location in the demo instructions.'],
  'building-60':['نقطة تجمع الخريجات قبل دخول الاستاد حسب خطة الحفل.','The women’s graduate assembly point before stadium entry under the ceremony plan.'],
  'parking-60':['تظهر مواقف ٦٠ قرب الاستاد في المخطط التاريخي. اتبع تعليمات الأمن.','Parking 60 is near the stadium on the historical plan. Follow University Security directions.'],
  'parking-54':['تظهر مواقف ٥٤ قرب الاستاد في المخطط التاريخي. اتبع تعليمات الأمن.','Parking 54 is near the stadium on the historical plan. Follow University Security directions.'],
  'medical-center':['المركز الطبي الجامعي. اسأل المنظمين عن نقطة الإسعاف العاملة يوم الحفل.','Campus medical center. Ask staff which first aid point is operating on ceremony day.'],
  tower:['برج المياه في الجزء المرتفع من الحرم.','The university water tower stands on the upper campus.']
};
let placeSource, lastInteractive, decoratedStop;
const placesById=new Map(CAMPUS_MARKERS.map(place=>[place.id,place]));
const dashboardStop={key:'dashboard-map',order:0,labels:CAMPUS_MARKERS.map(place=>({
  point:place.point,id:place.id,priority:place.id==='gate'?3:place.id==='tower'?2:0,name:place.label.ar,localized:place.label,style:place.id==='gate'?'gold map-marker':'map-marker'
})),route:CAMPUS_ROUTE};
function dashboardInfo(){
  const ctx=timedContext();
  const next=recommendation();
  const station=stations.find(s=>s.id===next.stationId)??stations[0];
  const info=getLanguage()==='en'?englishStation(station,profile,ctx):resolveStation(station,profile,ctx);
  return {name:profile.name,zone:profile.seat_zone, row:profile.seat_row, seat:profile.seat_number,
    college:getLanguage()==='en'?englishCollege(profile):profile.college,
    degree:getLanguage()==='en'?english(profile.degree):profile.degree,
    major:getLanguage()==='en'?(profile.major_en??english(profile.major)):profile.major,
    status:next.status,title:info.title,when:info.when,clock:next.clock,now:ctx.now,demo:ctx.mode==='demo'};
}
function publishTour(stop=current().key){
  if(!followingUpdate)presenter?.publish({phase:phase()==='tour'?'tour':'dashboard',stop,poi:selectedPlace?.id??null});
}
function setPhase(value,{focus=false}={}){
  const changed=phase()!==value;
  if(changed){
    closeCampusPlan();
    closePlace(false);
    if(value!=='tour'){
      $('tourFade').getAnimations().forEach(animation=>animation.cancel());
      stageRevealAt=null;
      stage.dismiss();
    }
  }
  arrival?.syncPhase(value,{focus});
  document.body.dataset.phase=value;
  if(value==='dashboard'){
    $('dashboardMapControls').append($('spatial'));
    $('tourCard').append(document.querySelector('.imagery-credit'));
    window.scrollTo(0,0);
    $('viewName').textContent=t('overview');
    $('spatial').hidden=textMode;
    $('plan').setAttribute('aria-label',t('tilt'));
  }else{
    $('dashboard').before($('spatial'));
    document.body.append(document.querySelector('.imagery-credit'));
    $('plan').setAttribute('aria-label','نظرة من الأعلى');
    if(changed)window.scrollTo(0,0);
  }
  if(changed){relayout();schedule();}
}
function showDashboard({focus=false}={}){
  if(presenter?.following()&&!followingUpdate)return;
  travel.seek(index,{instant:true,source:'map'});
  setPhase('dashboard',{focus});
  publishTour(recommendation().stationId);
  store();
}
function landTour(station){
  setPhase('tour');
  // Entering the tour has its own fade; the arrival push-in is for moves within it.
  seek(station,{focus:true,instant:true,entry:true});
}
function settleMotion(){
  document.body.toggleAttribute('data-reduced-motion',reduce());
  stage.sync();
  if(phase()!=='tour'||!reduce()&&!textMode)return;
  $('tourFade').getAnimations().forEach(animation=>animation.cancel());
  travel.finish();
}
// Start Tour opens the walk at the gate. "From the start" opens station 1, in
// text mode while the 3D campus is still loading.
function startTour(asText,{fromStart=false}={}){
  if(presenter?.following())return;
  if(!asText&&!world&&!fallbackOnly){
    if(!fromStart)return;
    asText=true;
  }
  zoom=0;
  setText(asText);
  const first=fromStart?stops[0].key:null;
  if(asText||textMode){ landTour(first??recommendation().stationId); return; }
  resetWalk();
  landTour(first??'gate');
  if(!reduce())$('tourFade').animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'});
}
function chooseProfile(chosen,{signedIn:authenticated=false}={}){
  stageRevealAt=null;
  stage.dismiss();
  profile=chosen;
  if(authenticated)signedIn=true;
  practice=null;detour=null;context.completed=new Set();
  stops=makeStops(profile);
  relayout();
  setStopUI(true);store();schedule();arrival?.refreshDashboard();
}
function interactiveStop(stop){
  if(lastInteractive===stop)return decoratedStop;
  lastInteractive=stop;
  const labels=(stop.labels??[]).map((label,i)=>{
    if(label.worldSpace)return label;
    const id=stop.key+'-marker-'+i;
    if(!placesById.has(id)||id!=='gate'){
      placesById.set(id,{id,station:stop.station,point:label.point,label:{ar:label.name,en:english(label.name)}});
    }
    return {...label,id,worldSpace:false};
  });
  decoratedStop={...stop,labels:stop.key==='entrance'?[...labels,dashboardStop.labels.find(label=>label.id==='gate')]:labels};
  return decoratedStop;
}
function overviewPose(portrait){
  const aspect=innerWidth/innerHeight;
  const fov=2*Math.atan(.17/Math.min(1,aspect))*180/Math.PI;
  return {eye:[1035,3990,3463],look:[-305,0,-287],fov,
    shiftY:portrait&&innerWidth<=740?.11:0};
}
function dashboardOverview(bounds) {
  const width=Math.min(bounds.width,bounds.height*1.56);
  const rtl=document.documentElement.dir==='rtl';
  const edge=innerWidth>1050?(rtl?-.102:.026):innerWidth<=620?0:(rtl?-.05:.05);
  const lens=innerWidth>620&&innerWidth<=1050?.155:.148;
  // Longer camera distance and a narrower lens preserve the campus proportions
  // as the near side comes forward. Let the cutout run under the viewport edge.
  return {eye:[1035,3990,3463],look:[-305,0,-287],
    fov:2*Math.atan(lens*innerHeight/width)*180/Math.PI,
    shiftX:(innerWidth*.5-bounds.left-bounds.width*.5+edge*width)/innerWidth,
    shiftY:(innerHeight*.5-bounds.top-bounds.height*.5+width*.012)/innerHeight};
}
function drawDashboard(intro){
  if(intro?.world===0&&!intro.prepare)return;
  let active=false;
  for(const key of Object.keys(mapHome)){
    const remaining=mapGoal[key]-mapView[key];
    mapView[key]=Math.abs(remaining)<.002||reduce()?mapGoal[key]:mapView[key]+remaining*.2;
    if(mapView[key]!==mapGoal[key])active=true;
  }
  const portrait=innerWidth/innerHeight<.95;
  const dashboard=phase()==='dashboard';
  const staged=document.body.hasAttribute('data-arrival-map');
  const bounds=$('dashboardMapSpace').getBoundingClientRect();
  const framed=(dashboard||staged)&&bounds.width>0&&bounds.height>0;
  const base=framed?dashboardOverview(bounds):overviewPose(portrait);
  const [x,y,z]=base.look;
  const dx=base.eye[0]-x,dz=base.eye[2]-z;
  const zoomFactor=1.17**-mapView.zoom;
  const cos=Math.cos(mapView.yaw),sin=Math.sin(mapView.yaw);
  const fov=base.fov*(1+.13*(1-(intro?.localPush??1)));
  const pose={look:[x+mapView.x,y,z+mapView.z],fov,shiftX:base.shiftX,shiftY:base.shiftY,eye:[
    x+mapView.x+(dx*cos-dz*sin)*zoomFactor,
    y+(base.eye[1]-y)*zoomFactor+mapView.tilt,
    z+mapView.z+(dx*sin+dz*cos)*zoomFactor
  ]};
  const shot=shotRect.getBoundingClientRect();
  const navTop=document.querySelector('.dashboard-nav').getBoundingClientRect().top;
  const isShotVisible=(dashboard||staged)&&!$('tourCard').hidden&&shot.bottom>0&&shot.top<innerHeight;
  world.frame({pose,stop:dashboardStop,location:liveLocation,selected:selectedPlace?.id,
    cutoutMap:true,
    time:reduce()||staged?0:performance.now()/1000,
    safe:{top:framed?Math.max(3,bounds.top+6):90,
      bottom:framed?Math.min(bounds.bottom-3,navTop-3,innerHeight-3):innerHeight-30,
      overlays:framed?[
        {left:0,right:bounds.left+5,top:0,bottom:innerHeight},
        {left:bounds.right-5,right:innerWidth,top:0,bottom:innerHeight}
      ]:[]}});
  if(isShotVisible)world.inset(sampleRail(stops,byKey('gate'),portrait),shot);
  positionPlace();
  if(active||(liveLocation&&!reduce()))schedule();
}
function centerMap(position){
  const goal={...mapHome};
  if(position){
    const bounds=$('dashboardMapSpace').getBoundingClientRect();
    const base=bounds.width&&bounds.height?dashboardOverview(bounds):overviewPose(innerWidth/innerHeight<.95);
    const [x,,z]=world?.overviewPoint(position.point,position.id)??position.point;
    goal.x=x-base.look[0];
    goal.z=z-base.look[2];
  }
  mapGoal=goal;schedule();
}
function renderPlace(){
  if(!selectedPlace)return;
  const place=selectedPlace;
  $('mapCardTitle').textContent=place.label[getLanguage()];
  const station=stations.find(s=>s.id===place.station);
  const ctx=timedContext();
  const info=station&&(getLanguage()==='en'?englishStation(station,profile,ctx):resolveStation(station,profile,ctx));
  $('mapCardCopy').textContent=placeCopy[place.id]?.[getLanguage()==='en'?1:0]??info?.where??'';
  $('mapCardOpen').hidden=!station;
  $('mapCard').hidden=false;
}
function positionPlace(){
  const card=$('mapCard');
  if(!selectedPlace||card.hidden||innerWidth<=1050){card.style.left=card.style.top='';return;}
  const anchor=placeSource?.matches('[data-place]')?placeSource:
    $('viewport').querySelector('[data-place="'+selectedPlace.id+'"]');
  if(!anchor?.checkVisibility({visibilityProperty:true})){card.style.left=card.style.top='';return;}
  const rect=anchor.getBoundingClientRect();
  const room=innerWidth;
  const left=rect.left-card.offsetWidth-12;
  const right=rect.right+12;
  card.style.left=clamp(left>14?left:right,14,room-card.offsetWidth-12)+'px';
  card.style.top=clamp(rect.top-card.offsetHeight*.35,100,innerHeight-card.offsetHeight-160)+'px';
}
function selectPlace(id,{focus=false,source=null}={}){
  if(!followingUpdate&&presenter?.following())return;
  const place=placesById.get(id);
  if(!place)return;
  placeSource=source;
  selectedPlace=place;
  if(phase()==='dashboard'&&source===$('mapPlaces')&&world&&!textMode){
    const marker=$('labels').querySelector('[data-place="'+id+'"]');
    if(!marker?.checkVisibility({visibilityProperty:true}))centerMap(place);
  }
  renderPlace();
  if(focus)$('closeMapCard').focus({preventScroll:true});
  publishTour(phase()==='tour'?stops[travel.inspect().target].key:recommendation().stationId);
  schedule();
}
function closePlace(focus=true){
  selectedPlace=null;
  $('mapCard').hidden=true;
  if(focus)placeSource?.focus({preventScroll:true});
  placeSource=null;
  schedule();
}
function placeDirectory(){
  const title=t('places');
  openPanel('map-places',title,'',()=>{
    body.append(...CAMPUS_MARKERS.map(place=>button(place.label[getLanguage()],()=>{
      closePanel(false);
      selectPlace(place.id,{focus:true,source:$('mapPlaces')});
    })));
  });
}
function resetWalk(){
  if(!panel.open&&!document.hidden)travel.resume();
}
function applyPresenterState(next){
  followingUpdate=true;
  try{
    if(next.phase==='dashboard')showDashboard();
    else{
      const changed=phase()!=='tour';
      setPhase('tour');
      if(next.stop!==current().key||changed)seek(next.stop,{source:'presenter'});
    }
    if(next.poi){
      if(phase()==='tour')interactiveStop(stops[byKey(next.stop)]??current());
      selectPlace(next.poi);
    }else closePlace(false);
  }finally{followingUpdate=false;}
}
function openPanel(panelMode,title,metaLine,render){
  release();stageRevealAt=null;mode=panelMode;
  if(!panel.open)panelSource=document.activeElement;
  $('panelTitle').textContent=title;$('panelMeta').textContent=metaLine;
  body.replaceChildren();body.scrollTop=0;render();
  if(!panel.open)panel.showModal();
  body.scrollTop=0;
}
function closePanel(focus=true){
  if(panel.open)panel.close();
  mode='';
  if(focus&&panelSource instanceof HTMLElement)panelSource.focus({preventScroll:true});
}
const fact=(name,value) => [node('dt',name),node('dd',value)];
function instructions(){
  const stop=current(),info=readStop(stop);
  openPanel('instructions',info.title,'تعليمات المحطة · '+arNumber(info.order),()=>{
    body.append(node('p',info.action,'kicker'));
    const facts=node('dl');
    [['المكان',info.where],['الوقت',info.when],['ما تحضره',info.bring],['تعيينك',info.personal],['التالي',info.next]].forEach(([label,value])=>{
      if(value)facts.append(...fact(label,value));
    });
    if(stop.aisle)facts.append(...fact('تغطية الممر',stop.aisle.coverageLabel));
    body.append(facts);
    if(info.steps?.length){
      const list=node('ol');for(const step of info.steps)list.append(node('li',step));body.append(list);
    }
    for(const notice of info.notice??[])body.append(node('p',notice,'note'));
    if(stop.order>=8)body.append(node('p','حركة الكاميرا والأسهم الأرضية معاينة مكانية. اتبع تعليمات الحفل واللوحات الميدانية.','muted'));
    if(stop.order===1){
      const checked=context.completed.has(stop.station);
      body.append(button(checked?'إلغاء التأكيد التجريبي':'تأكيد الحضور (تجريبي)',()=>{
        if(checked)context.completed.delete(stop.station);else context.completed.add(stop.station);
        store();instructions();
      },'primary'));
    }
    if(stop.order===9)body.append(button('مقعدي وخريطة الجلوس',seatDirectory));
    if(stop.key==='diploma'){
      const views=node('div',undefined,'pair');
      for(const key of ['lineup','north-arch','stage-approach']){
        const view=stops[byKey(key)];
        views.append(button(readStop(view).title,()=>{closePanel(false);seek(key,{focus:true,history:true});}));
      }
      const returnView=stops[byKey('return')];
      views.append(button(readStop(returnView).title,()=>{
        closePanel(false);
        seek('return',{animated:true,focus:true,history:true,source:'return-preview'});
      }));
      body.append(views);
    }
    body.append(button('المرافق قرب هذه المحطة',directory));
    body.append(node('p',info.sources?.join(' · '),'muted'));
  });
}
function listStations(){
  openPanel('stations','محطات رحلتك','١١ محطة · التحضير والوصول والحفل',()=>{
    const rec=recommendation();
    const today=stations.find(s=>s.id===rec.stationId);
    body.append(button('محطة اليوم التجريبي · '+today.title,()=>{closePanel(false);seek(today.id,{instant:true,focus:true,history:true});},'primary'));
    const list=node('div',undefined,'list');body.append(list);
    for(const s of stations){
      const b=button('',()=>{closePanel(false);seek(s.id,{instant:true,focus:true,history:true});},'entry');
      b.append(node('b',arNumber(s.order)+'  ·  '+s.title));
      if(s.id===current().station)b.setAttribute('aria-current','step');
      list.append(b);
    }
  });
}
function profilePanel(){
  openPanel('profile','الملف التجريبي','تظهر بياناتك داخل هذه الجولة',()=>{
    body.append(node('p',profile.name+' · '+profile.college+' · '+profile.degree,'kicker'));
    const q=node('input');q.type='search';q.placeholder='الاسم أو رقم الملف أو الكلية';
    const select=node('select');
    const fill=()=>{
      const query=fold(q.value);
      const list=profiles.filter(p=>fold([p.name,p.graduate_id,p.college,p.degree,p.college_code,english(p.college),english(p.degree)].join(' ')).includes(query));
      select.replaceChildren(...list.map(p=>{
        const opt=node('option',p.name+' · '+p.college_code+' · '+p.graduate_id);
        opt.value=p.graduate_id;opt.selected=p.graduate_id===profile.graduate_id;return opt;
      }));
      apply.disabled=!list.length;
    };
    const apply=button('استخدم هذا الملف',()=>{
      const chosen=profiles.find(p=>p.graduate_id===select.value);
      if(!chosen)return;
      chooseProfile(chosen);
      closePanel();
    },'primary');
    body.append(...labeled('ابحث في الملفات التجريبية',q,'profileQuery'),...labeled('اختر ملفًا',select,'profilePicker'),apply);
    q.addEventListener('input',fill);fill();
    body.append(node('p','الملفات مأخوذة من عيّنة المنظمين للتجربة.','muted'));
  });
}
for(const [ar,en] of [
  ['مقعدي وخريطة الجلوس','My seat and seating map'],
  ['التعيين التجريبي','Demo assignment'],
  ['منطقة الكلية','College zone'],
  ['الصف','Row'],
  ['المقعد','Seat'],
  ['عرض منطقتي في الجولة','Show my section in the tour'],
  ['موقع القسم على المخطط التاريخي. رقم الصف والمقعد من ملفك التجريبي. يؤكد المنظّم موقع الكرسي.','The historical plan shows the section. Your demo profile gives the row and seat. An organizer confirms the chair location.'],
  ['مخطط الاستاد. تحدّد الدائرة نقطة الوصول إلى القسم المحدّد.','Stadium plan. The circle marks the approach to the selected section.'],
  ['الخط المتصل يوضّح طريق الوصول إلى القسم، والخط المتقطّع يوضّح مسار المسيرة إلى المنصة.','The solid line leads to your section. The dashed line shows the procession to the stage.'],
  ['تكبير خريطة الجلوس','Zoom in on seating map'],
  ['تصغير خريطة الجلوس','Zoom out on seating map'],
  ['تدوير خريطة الجلوس','Rotate seating map'],
  ['عرض الشهادة','View certificate'],
  ['المدخل الشرقي','East entry'],
  ['معاينة الرسم التاريخي والمقاعد التدريبية','Browse historical sections and practice chairs'],
  ['حركة الكاميرا والأسهم الأرضية معاينة مكانية. اتبع تعليمات الحفل واللوحات الميدانية.','The camera movement and ground chevrons illustrate the route. Follow event instructions and signs at the venue.'],
])registerTranslation(ar,en);

function seatingDiagram(select,assignment){
  const svg=(name,attributes={})=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,value] of Object.entries(attributes))el.setAttribute(key,value);
    return el;
  };
  const figure=node('figure',undefined,'seat-figure');
  const description='مخطط الاستاد. تحدّد الدائرة نقطة الوصول إلى القسم المحدّد.';
  registerTranslation('المنصة','Stage');
  const fullView=[-79,-48,180,96];
  const element=svg('svg',{viewBox:fullView.join(' '),class:'seating-diagram',role:'img','aria-label':description});
  const diagram=svg('g');
  element.append(diagram);
  const frame=node('div',undefined,'seating-map-frame');
  const controls=node('div',undefined,'seating-map-controls');
  const zoomOut=button('−',()=>zoomBy(-.5),'surface');
  const zoomIn=button('+',()=>zoomBy(.5),'surface');
  const rotate=button('',()=>{
    heading=(heading+90)%360;
    diagram.setAttribute('transform',`rotate(${heading} 11 0)`);
    for(const label of [a,b,code])label.setAttribute('transform',`rotate(${-heading} ${label.getAttribute('x')} ${label.getAttribute('y')})`);
    zoomBy(0);
  },'surface');
  const rotateIcon=node('span',undefined,'icon');
  rotateIcon.innerHTML=icon('replay');
  rotate.append(rotateIcon);
  rotate.setAttribute('aria-label','تدوير خريطة الجلوس');
  rotate.title='تدوير خريطة الجلوس';
  zoomIn.setAttribute('aria-label','تكبير خريطة الجلوس');
  zoomOut.setAttribute('aria-label','تصغير خريطة الجلوس');
  controls.append(rotate,zoomOut,zoomIn);
  frame.append(element,controls);
  figure.append(frame,node('figcaption','الخط المتصل يوضّح طريق الوصول إلى القسم، والخط المتقطّع يوضّح مسار المسيرة إلى المنصة.'));
  diagram.append(svg('rect',{x:-75,y:-44,width:166,height:88,rx:26,class:'seating-field'}));
  diagram.append(svg('rect',{x:-67,y:-10,width:14,height:20,rx:2,class:'seating-stage'}));
  const chairById=new Map(stadium.seats.map(seat=>[seat.id,seat]));
  const boxes=[];
  for(const bank of stadium.banks){
    const points=bank.seatIds.map(id=>chairById.get(id).sourcePx);
    const xs=points.map(([x])=>x),zs=points.map(([,z])=>z);
    const [x,,z]=toVenue([Math.min(...xs)-5,Math.min(...zs)-4]);
    const [xx,,zz]=toVenue([Math.max(...xs)+5,Math.max(...zs)+4]);
    const rect=svg('rect',{x,y:z,width:xx-x,height:zz-z,rx:.35,class:'seating-bank'});
    diagram.append(rect);
    boxes.push([bank.sectionId,rect]);
  }
  const a=svg('text',{x:-60,y:1,'text-anchor':'middle',fill:'#0a1020','font-size':4});
  a.textContent='المنصة';
  const b=svg('text',{x:55,y:38,'text-anchor':'start',fill:'#f8f9fd','font-size':3.9});
  b.textContent='المدخل الشرقي';
  const entry=svg('polyline',{class:'seating-entry'});
  const procession=svg('polyline',{class:'seating-procession'});
  const target=svg('g',{class:'seating-target'});
  target.append(svg('circle',{r:2.15}),svg('circle',{r:.69}));
  const code=svg('text',{x:0,y:-6,'text-anchor':'middle',class:'seating-zone-label'});
  target.append(code);
  diagram.append(procession,entry,target,a,b);
  let zoom=1,heading=0,focus=[11,0];
  function zoomBy(amount){
    zoom=Math.max(1,Math.min(3,zoom+amount));
    const sideways=heading%180!==0;
    const [left,top,width,height]=sideways?[-37,-90,96,180]:fullView;
    const radians=heading*Math.PI/180;
    const [x,y]=[focus[0]-11,focus[1]];
    const focusX=11+x*Math.cos(radians)-y*Math.sin(radians);
    const focusY=x*Math.sin(radians)+y*Math.cos(radians);
    const w=width/zoom,h=height/zoom;
    element.setAttribute('viewBox',[
      clamp(focusX-w/2,left,left+width-w),clamp(focusY-h/2,top,top+height-h),w,h,
    ].join(' '));
    zoomOut.disabled=zoom===1;
    zoomIn.disabled=zoom===3;
  }
  const points=legs=>legs.flatMap(leg=>leg.points.map(point=>{
    const [x,,z]=remap(point);
    return x.toFixed(1)+','+z.toFixed(1);
  })).join(' ');
  return {element:figure,update(){
    for(const [id,box] of boxes)box.classList.toggle('selected',id===select.value);
    const route=getSeatRoute(select.value);
    entry.setAttribute('points',route?points(route.entry):'');
    procession.setAttribute('points',route?points(route.procession):'');
    target.style.display=route?'':'none';
    if(route){
      const [x,,z]=remap(route.point);
      focus=[x,z];
      target.setAttribute('transform',`translate(${x} ${z})`);
      code.textContent=route.sectionId===assignment?.sectionId?assignment.fixtureZone:route.sectionId;
    }
    zoomBy(0);
  }};
}
function seatDirectory(){
  const assigned=seatForProfile(profile);
  openPanel('seats','مقعدي وخريطة الجلوس','مخطط الجلوس التاريخي · الرموز تدريبية',()=>{
    if(assigned){
      const summary=node('section',undefined,'seating-assignment');
      summary.append(node('h3','التعيين التجريبي'));
      const facts=node('dl');
      for(const [label,value] of [['منطقة الكلية',assigned.fixtureZone],['الصف',assigned.row],['المقعد',assigned.seat]]){
        if(!value)continue;
        const [name,valueNode]=fact(label,value);
        const cell=node('div');
        valueNode.setAttribute('dir','ltr');
        cell.append(name,valueNode);facts.append(cell);
      }
      summary.append(facts,node('p','موقع القسم على المخطط التاريخي. رقم الصف والمقعد من ملفك التجريبي. يؤكد المنظّم موقع الكرسي.'));
      if(!textMode)summary.append(button('عرض منطقتي في الجولة',()=>{
        practice=null;stops=makeStops(profile);
        closePanel(false);seek('seat',{instant:true,focus:true});setStopUI(true);schedule();
      },'primary'));
      body.append(summary);
    }
    const select=node('select');
    const all=node('option','جميع الأقسام');all.value='';select.append(all);
    for(const s of stadium.sections){
      const option=node('option',s.id+' · '+s.label);option.value=s.id;select.append(option);
    }
    select.value=practice?.sectionId??assigned?.sectionId??'';
    const plan=seatingDiagram(select,assigned);
    const q=node('input');q.type='search';q.placeholder='رمز الصف أو المقعد';
    const list=node('div',undefined,'list');
    const aisleList=node('details');
    const more=button('مزيد من المقاعد',()=>fill(false));
    const locate=button('معاينة القسم عن قرب',()=>{
      const s=stadium.sections.find(section=>section.id===select.value);
      if(!s||textMode)return;
      const at=remap(s.point,.2);
      const box=s.boundsPx;
      const span=Math.max(10,(box[2]-box[0])*.0625,(box[3]-box[1])*.054);
      const portrait=innerWidth/innerHeight<.95;
      const eye=[at[0]+span*.51,span*(portrait?1.64:1.25),at[2]+span*.59];
      const labels=stadium.rows.filter(row=>row.sectionId===s.id).filter((_,i)=>i%Math.max(1,Math.floor(s.rowIds.length/5))===0)
        .slice(0,6).map(row=>({point:remap(row.point,1.2),name:row.rowId,style:'seat'}));
      detour={...current(),key:'section-'+s.id,view:'معاينة قسم',labels:[{point:withHeight(at,2),name:s.collegeName,sub:s.id,style:'gold'},...labels],
        route:null,pose:{eye,look:at,fov:51},section:s.id};
      closePanel(false);showReturnControl();
    });
    let offset=0;
    function fill(reset=true){
      if(reset){offset=0;list.replaceChildren();}
      if(reset)plan.update();
      const rows=searchSeats(searchArabic(q.value),{sectionId:select.value,offset,limit:22});
      for(const seat of rows){
        const b=button('',()=>{
          practice=seat;stops=makeStops(profile,practice);
          closePanel(false);seek('seat',{instant:true,focus:true});setStopUI(true);schedule();
        },'entry');
        b.append(node('b',seat.id),node('small','معاينة الكرسي التدريبي'));list.append(b);
      }
      if(!rows.length&&reset)list.append(node('p','لا توجد مقاعد تطابق البحث.','muted'));
      offset+=rows.length;
      more.hidden=rows.length<22;
      if(reset){
        locate.disabled=!select.value||textMode;
        aisleList.replaceChildren(node('summary','الممرات والأقسام التي تخدمها'));
        const scope=stadium.sections.find(s=>s.id===select.value);
        const ids=new Set(scope?.aisleIds??stadium.aisles.map(a=>a.id));
        const listed=stadium.aisles.filter(a=>ids.has(a.id));
        const ul=node('ul');
        for (const a of listed) ul.append(node('li',a.label+' · '+a.coverageLabel));
        aisleList.append(ul);
      }
    }
    const practicePanel=node('details',undefined,'seating-practice');
    practicePanel.open=Boolean(practice);
    practicePanel.append(node('summary','معاينة الرسم التاريخي والمقاعد التدريبية'),
      ...labeled('القسم',select,'seatSection'),...labeled('ابحث عن صف أو كرسي تدريبي',q,'seatQuery'),locate,aisleList,list,more);
    body.append(plan.element,practicePanel);
    select.addEventListener('change',()=>fill());q.addEventListener('input',()=>fill());fill();
    if(practice)body.append(button('الرجوع إلى تعييني',()=>{
      practice=null;stops=makeStops(profile);closePanel(false);seek('seating',{instant:true});setStopUI(true);schedule();
    }));
  });
}
function showReturnControl(){
  document.body.setAttribute('data-scene-detour','');
  $('viewName').textContent='العودة إلى الجولة';
  $('recenter').setAttribute('aria-label','العودة إلى الجولة');
  $('recenter').focus({preventScroll:true});
  schedule();
}
async function directory(){
  openPanel('facilities','المرافق','معاينة من محطة الجولة',()=>body.append(node('p','جارٍ تحميل دليل المرافق…','muted')));
  try{
    facilityModule??=await import('./facilities.mjs');
    if(mode!=='facilities')return;
    openPanel('facilities','المرافق','معاينة من محطة الجولة',()=>facilityModule.renderFacilities(body,{
      stop:current(),profile,previewAvailable:!textMode,
      onPreview:place=>{
        const model=place.preview;
        if(!model)return;
        detour={...current(),key:'facility-'+place.id,view:'معاينة مرفق',labels:[{point:model.anchor,name:place.title,sub:'معاينة من الجولة',style:'gold'}],
          route:model.route,pose:{eye:model.eye,look:model.look,fov:model.fov??54}};
        closePanel(false);$('viewName').textContent='العودة إلى الجولة';
        $('recenter').focus({preventScroll:true});
        $('recenter').setAttribute('aria-label','العودة إلى الجولة');
        schedule();
      }
    }));
  }catch{
    if(mode==='facilities'){ body.replaceChildren(node('p','تعذّر تحميل دليل المرافق. حاول فتحه مرة أخرى.','note')); }
  }
}
function settings(){
  openPanel('settings','خيارات الجولة','التنقل وطريقة العرض',()=>{
    const options=node('div',undefined,'pair');
    options.append(button('فهرس المحطات',listStations),button('تعليمات المحطة',instructions),button('الملف التجريبي',profilePanel));
    body.append(options);
    const motion=node('select');
    [['system','حسب إعداد الجهاز'],['reduce','حركة مخفّضة'],['full','حركة كاملة']].forEach(([value,label])=>{
      const opt=node('option',label);opt.value=value;opt.selected=value===preference;motion.append(opt);
    });
    motion.addEventListener('change',()=>{preference=motion.value;settleMotion();store();schedule();});
    const date=node('input');date.type='datetime-local';date.value=riyadhNow(context);
    date.addEventListener('change',()=>{if(date.value){context.mode='demo';context.now=date.value;setStopUI(true);arrival?.refreshDashboard();store();}});
    const transport=node('select');
    [['','حسب دليل الفئة'],['shuttle','الحافلة'],['walk','المشي']].forEach(([value,label])=>{
      const opt=node('option',label);opt.value=value;opt.selected=value===(context.transport??'');transport.append(opt);
    });
    transport.addEventListener('change',()=>{context.transport=transport.value;store();});
    body.append(...labeled('الحركة',motion,'motionSetting'),...labeled('التاريخ والوقت التجريبي · الرياض',date,'demoClock'),
      ...labeled('خيار التنقل',transport,'transportSetting'));
    const textToggle=button(textMode?'العودة إلى العرض ثلاثي الأبعاد':'العرض النصي والتعليمات',()=>{
      setText(!textMode);if(textMode)instructions();else closePanel();
    });
    textToggle.disabled=fallbackOnly;
    body.append(textToggle);
    const report=node('div',undefined,'note');
    report.append(node('p','معاينة إرشادية محلية تعتمد على خطط تاريخية وملفات تجريبية.'));
    const osm=node('a','© OpenStreetMap contributors');osm.href='https://www.openstreetmap.org/copyright';osm.target='_blank';osm.rel='noopener noreferrer';report.append(osm);
    body.append(report);
  });
}
function finished(){
  openPanel('complete','اكتملت الجولة','انتهت معاينة رحلة الخريج',()=>{
    body.append(node('p','راجع مخرج مجموعتك وتعليمات العودة قبل المغادرة.'));
    body.append(button('تعليمات المغادرة',instructions),button('فهرس المحطات',listStations));
  });
}
$('next').addEventListener('click',()=>step(1,{source:'next-button'}));
$('language').addEventListener('click',()=>{setLanguage(getLanguage()==='ar'?'en':'ar');store();});
$('panelLanguage').addEventListener('click',()=>{setLanguage(getLanguage()==='ar'?'en':'ar');store();});
document.addEventListener('journeylanguagechange',()=>{
  const language=getLanguage();
  for(const control of [$('language'),$('panelLanguage')]){
    control.textContent=language==='ar'?'English':'العربية';control.lang=language==='ar'?'en':'ar';
    control.setAttribute('aria-label',language==='ar'?'Switch to English':'التبديل إلى العربية');
  }
  // No navigation or panel rebuild: retain fields, focus, detour and personal state.
  localizeDOM();
  stage.sync();
  if(phase()==='dashboard')$('viewName').textContent=t('overview');
  renderJourneyProgress();
  positionTourGuide();revealTimelineStation();renderPlace();schedule();
});
$('back').addEventListener('click',()=>step(-1));
$('stations').addEventListener('click',listStations);
$('dashboardStations').addEventListener('click',listStations);
$('nextStation').addEventListener('click',()=>seek(recommendation().stationId,{instant:true,focus:true,history:true}));
$('profile').addEventListener('click',profilePanel);
$('more').addEventListener('click',settings);
$('details').addEventListener('click',instructions);
$('directory').addEventListener('click',directory);
$('seats').addEventListener('click',seatDirectory);
$('recenter').addEventListener('click',()=>{
  if(phase()==='dashboard'){centerMap(liveLocation);return;}
  $('recenter').setAttribute('aria-label','أعد ضبط مشهد المحطة');
  if(closeCampusPlan()){ $('plan').focus({preventScroll:true}); return; }
  const previous=detour;
  detour=null;seek(index,{instant:true});setStopUI(true);
  if(previous)$('directory').focus({preventScroll:true});
});
$('aim').addEventListener('click',()=>{zoom=0;$('recenter').click();});
function zoomScene(direction){
  if(phase()==='dashboard')mapGoal.zoom=clamp(mapGoal.zoom+direction,-2,5);
  else zoom=clamp(zoom+direction*6,-12,16);
  schedule();
}
$('zoomIn').addEventListener('click',()=>zoomScene(1));
$('zoomOut').addEventListener('click',()=>zoomScene(-1));
function closeCampusPlan(){
  if(detour?.key!=='dashboard-map')return false;
  detour=null;
  delete document.body.dataset.overhead;
  resetWalk();
  setStopUI(true);schedule();
  return true;
}
function toggleCampusPlan(){
  if(closeCampusPlan())return;
  travel.pause();
  const point=current().eye;
  const [x,,z]=world?.overviewPoint(point)??point;
  detour={...dashboardStop,pose:current().vignette?overviewPose(innerWidth/innerHeight<.95):{
    eye:[x+62,291,z+164],look:[x,0,z],fov:53
  }};
  document.body.dataset.overhead='true';
  showReturnControl();
}
$('plan').addEventListener('click',()=>{
  if(phase()==='dashboard'){mapGoal.tilt=mapGoal.tilt?0:93;schedule();}
  else if(current().order>=9)seatDirectory();
  else toggleCampusPlan();
});
$('closeMapCard').addEventListener('click',()=>{
  closePlace();publishTour(phase()==='tour'?stops[travel.inspect().target].key:recommendation().stationId);
});
$('mapCardOpen').addEventListener('click',()=>{
  const station=selectedPlace?.station;
  if(station){closePlace(false);seek(station,{instant:true,focus:true});}
});
function inDashboardMap(event) {
  const rect=$('dashboardMapSpace').getBoundingClientRect();
  return event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom;
}
$('world').addEventListener('pointerdown',e=>{
  if(phase()!=='dashboard'||e.button!==0||!inDashboardMap(e))return;
  e.target.setPointerCapture(e.pointerId);
  mapPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
});
$('world').addEventListener('pointermove',e=>{
  if(mapPointer?.id!==e.pointerId)return;
  mapGoal.yaw+=.006*(e.clientX-mapPointer.x);
  mapGoal.tilt=clamp(mapGoal.tilt+e.clientY-mapPointer.y,-75,150);
  mapPointer={id:e.pointerId,x:e.clientX,y:e.clientY};schedule();
});
$('world').addEventListener('wheel',e=>{
  if(phase()!=='dashboard'||e.ctrlKey||!e.deltaY||!inDashboardMap(e)||document.documentElement.scrollHeight>innerHeight+1)return;
  e.preventDefault();
  zoomScene(e.deltaY<0?1:-1);
},{passive:false});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('world').addEventListener(type,()=>{mapPointer=null;});
$('replay').addEventListener('click',()=>stage.replay());
$('closePanel').addEventListener('click',()=>closePanel());
panel.addEventListener('cancel',()=>{mode='';});
panel.addEventListener('click',event=>{if(event.target===panel)closePanel();});
window.addEventListener('resize',relayout);
const guideLayout=new ResizeObserver(()=>{positionTourGuide();schedule();});
guideLayout.observe(tourHeader);
guideLayout.observe(tourDock);
window.addEventListener('scroll',()=>{
  if(phase()==='dashboard')schedule();
},{passive:true});
const guideScroll=$('guideScroll');
const guideScrolls=()=>guideScroll.scrollHeight>guideScroll.clientHeight+1;
for(const type of ['wheel','touchstart']){
  guideScroll.addEventListener(type,event=>{if(guideScrolls())event.stopPropagation();},{passive:true});
}
attachScrollGestures({step},{isBlocked:isTravelBlocked});
window.addEventListener('keydown',e=>{
  if(phase()!=='tour'||panel.open||celebration.open||$('presenter-dialog')?.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input, select, textarea'))return;
  if(e.key==='Escape'&&closeCampusPlan()){ $('plan').focus({preventScroll:true});return; }
  if(e.target.closest('[contenteditable="true"]')||(e.key===' '&&e.target.closest('button,a,summary')))return;
  if(guideScrolls()&&guideScroll.contains(e.target)&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageDown','PageUp','Home','End',' '].includes(e.key)){
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')seek(e.key==='Home'?0:stops.length-1,{instant:true,focus:true});
    else if(!e.repeat)step(['PageDown','ArrowDown',' '].includes(e.key)||e.key===(document.dir==='rtl'?'ArrowLeft':'ArrowRight')?1:-1);
  }
});
window.addEventListener('hashchange',()=>{if(phase()==='tour'&&location.hash)seek(location.hash.slice(1),{instant:true});});
mql.addEventListener('change',()=>{settleMotion();schedule();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stageRevealAt=null;travel.pause();}else if(!detour)resetWalk();schedule();});
panel.addEventListener('close',()=>{if(!detour)resetWalk();schedule();});
for(const s of stations){
  const b=button('',()=>seek(s.id,{instant:true,focus:true,history:true}));
  b.append(node('span',arNumber(s.order),'station-index'),node('span',s.title,'station-label'));
  b.title=s.title;b.setAttribute('aria-label',arNumber(s.order)+' '+s.title);
  $('timeline').append(b);chapterLinks.push(b);
}
history.scrollRestoration='manual';
const initial=byKey(recommendation().stationId);
index=Math.max(0,initial);
travel.seek(index,{instant:true,source:'initial'});
relayout();setStopUI(true);setText(textMode);settleMotion();
startLocalization(schedule);setLanguage(saved.language==='en'?'en':'ar');
arrival=mountArrival({profiles,sample:profiles.find(p=>p.graduate_id===DEFAULT_PROFILE_ID),
  readDashboard:dashboardInfo, chooseProfile,getLanguage,changeLanguage:()=>$('language').click(),reduced:reduce,
  startTour,showDashboard,mapReady:()=>!!world&&!textMode,changeClock:()=>{
    const live=context.mode!=='demo';
    context.mode=live?'demo':'live';
    if(live)context.now=(meta.ceremony?.date??DEFAULT_DEMO_NOW.slice(0,10))+'T15:30';
    setStopUI(true);store();
  },onLocation:position=>{
    if(Boolean(position)!==Boolean(liveLocation))centerMap(position);
    liveLocation=position;schedule();
  },placeList:placeDirectory,resetWalk});
mountWelcomeQr($('welcomeQr'));
mountChecklist($('dashboardAgenda'),{reduced:reduce});
const openWelcome = new URLSearchParams(location.search).get('view') === 'welcome';
if(signedIn&&!openWelcome)showDashboard();
else arrival.showWelcome();
arrival.translate();
// Live presenter sync is off for the hosted demo; add ?presenter to the URL to enable it.
const presenterQuery=new URLSearchParams(location.search);
const presenterEnabled=presenterQuery.has('presenter')||presenterQuery.has('join');
$('presenter').hidden=$('welcomePresenter').hidden=!presenterEnabled;
if(presenterEnabled)presenter=mountPresenter({button:$('presenter'),alternateButton:$('welcomePresenter'),getLanguage,applyState:applyPresenterState,
  getState:()=>({phase:phase()==='tour'?'tour':'dashboard',
    stop:phase()==='tour'?stops[travel.inspect().target].key:recommendation().stationId,poi:selectedPlace?.id??null})});
let worldReady=false;
window.kfupmTour={
  seek:(id,instant=true)=>seek(id,{instant}),
  setLanguage:value=>{setLanguage(value);store();},untranslated:untranslatedDOM,
  getState:()=>({id:current().key,station:current().station,phase:phase(),point:selectedPlace?.id,location:!!liveLocation,language:getLanguage(),panel:mode,context:{now:riyadhNow(context),transport:context.transport,completed:[...context.completed]},stops:stops.map(s=>({key:s.key,station:s.station,order:s.order})),scroll:travel.progress,scrollOffset:travel.offset(),travel:travel.inspect(),worldReady,textMode,stationProgress,reduce:reduce(),foreground:foreground.inspect(),
    profile:profile.graduate_id,hero:heroProgress,practice:practice?.id,detour:detour?.key,cam:world?.camera.position.toArray(),callCount:world?.renderer.info.render.calls,triangles:world?.renderer.info.render.triangles}),
  inspectGate:()=>world?.inspectGate(),
  programs:()=>world?.renderer.info.programs.map(program=>program.cacheKey)??[],
  exportScene:()=>world?.venue
};
try{
  const {createWorld}=await import('./world.mjs');
  world=await createWorld($('world'),$('labels'),()=>{fallbackOnly=true;setText(true);if(phase()==='tour')instructions();},
    (id,source)=>selectPlace(id,{source,focus:source.matches(':focus-visible')}));
  world.resize();worldReady=true;
  if(phase()==='welcome'&&!textMode){
    const idle=window.requestIdleCallback??(fn=>setTimeout(fn,250));
    idle(()=>world.warm(()=>{
      if(phase()!=='welcome')return;
      drawDashboard();
      world.inset(sampleRail(stops,byKey('gate'),innerWidth/innerHeight<.95),{left:0,bottom:240,width:360,height:240});
    }).catch(error=>console.warn('Scene warm-up skipped',error)),{timeout:1500});
  }
}catch(error){
  console.warn('WebGL fallback',error);fallbackOnly=true;setText(true);if(phase()==='tour')instructions();
}
$('mapStatus').hidden=true;
$('startTour').disabled=false;
schedule();

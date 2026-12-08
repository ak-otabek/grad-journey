import {toRiyadhMinute} from './journey-data.mjs';
import {geoToCampus,campusContains,accuracyToCampus} from './campus-geo.mjs';
import {arrivalFrame,DESCENT_START,INTRO_LENGTH} from './arrival-motion.mjs';

const copy = {
  university:['جامعة الملك فهد للبترول والمعادن','King Fahd University of Petroleum & Minerals'],
  journey:['رحلة الخريج','Graduate Journey'],
  description:['استكشف طريقك من الحرم الجامعي إلى منصة التخرّج.','Find your way from campus to the graduation stage.'],
  idLabel:['الرقم الجامعي التجريبي','Demo student ID'], continue:['متابعة','Continue'],
  sample:['استخدم ملفًا تجريبيًا','Use a sample profile'], skip:['تخطَّ المقدمة','Skip intro'],
  invalid:['لم نجد هذا الرقم في الملفات التجريبية. جرّب s202077581 أو استخدم ملفًا تجريبيًا.','That ID isn’t in the demo. Try s202077581 or use a sample profile.'],
  match:['هذا الرقم التجريبي مشترك بين ملفّين. اختر ملفك.','This demo ID matches two profiles. Choose a profile.'],
  hello:['مرحبًا بك','Welcome'], profileLabel:['ملف الخريج','Graduate profile'],
  assignedZone:['منطقة الجلوس','Seating zone'], assignedSeat:['الصف والمقعد','Row and seat'], entrance:['البوابة الشرقية ٣','East Gate 3'], venue:['الاستاد الرياضي · مبنى ٣٦','Sports Stadium · Building 36'], start:['ابدأ الجولة','Start tour'], text:['الجولة النصية','Text tour'], fromStart:['من البداية','From the start'],
  available:['خطوتك التالية','Your next step'], preview:['معاينة المحطة القادمة','Preview the next station'], archive:['أرشيف الرحلة','Journey archive'],
  demo:['معاينة يوم الحفل','Preview arrival day'], live:['العودة إلى توقيت الرياض','Return to Riyadh time'],
  demoClock:['توقيت تجريبي · الرياض','Demo time · Riyadh'], liveClock:['توقيت الرياض الآن','Live Riyadh time'],
  upcoming:['الوقت المتبقي للحفل التجريبي','Countdown to the demo ceremony'],
  'in-progress':['الحفل جارٍ في المحاكاة','The demo ceremony is underway'],
  ended:['انتهى الحفل في المحاكاة','The demo ceremony has ended'],
  locate:['استخدم موقعي','Use my location'], clearLocation:['أوقف مشاركة الموقع','Stop using location'],
  mapLoading:['جارٍ تحميل خريطة الحرم…','Loading the campus map…'],
  mapFallback:['افتح الأماكن لعرض إرشادات الحرم.','Open Places for campus directions.'],
  locating:['جارٍ تحديد موقعك…','Finding your location…'],
  located:['موقع الجهاز · الدقّة ±{m} م','Device location · accuracy ±{m} m'],
  outside:['أنت خارج نطاق الخريطة. يمكنك متابعة الجولة.','You’re outside the mapped campus. You can still take the tour.'],
  denied:['لم يُمنح إذن الموقع. يمكنك متابعة الجولة.','Location permission was declined. You can still take the tour.'],
  unavailable:['تعذّر تحديد الموقع. تحقق من إعدادات جهازك أو تابع الجولة.','Location is unavailable. Check your device settings or continue the tour.'],
  secure:['يتطلّب الموقع اتصال HTTPS أو فتح المعاينة على الجهاز نفسه. يمكنك متابعة الجولة.','Location requires HTTPS or opening the preview on this device. The tour is available.'],
  allStations:['المحطات','Stations'], places:['الأماكن','Places'], map:['الخريطة','Map'], overview:['نظرة على الحرم','Campus overview'],
  home:['الرئيسية','Home'], schedule:['المواعيد','Schedule'], dashboardNavigation:['التنقل في لوحة الخريج','Graduate dashboard navigation'],
  pause:['إيقاف المشي','Pause walk'], resume:['متابعة المشي','Resume walk'], close:['إغلاق','Close'],
  view:['عرض المحطة','View station'], tilt:['غيّر زاوية الخريطة','Change map tilt']
};

export const arrivalText = (key,language) => copy[key]?.[language==='en'?1:0] ?? key;
const $ = id => document.getElementById(id);
const arrivalPhase = () => document.body.dataset.phase;
const normalizeId = value => String(value ?? '').trim().toLowerCase()
  .replace(/[٠-٩]/g, n => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)))
  .replace(/[۰-۹]/g, n => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(n))).replace(/^s(?=\d)/,'');

export function mountArrival({profiles,sample,readDashboard,chooseProfile,getLanguage,changeLanguage,reduced,
  startTour,showDashboard,mapReady,changeClock,onLocation,placeList,resetWalk}) {
  let globe;
  let transition = null;
  let message = '';
  let matches = [];
  let watch = null;
  let watchRevision = 0;
  let locationState = '';
  let accuracy = 0;
  const t = key => arrivalText(key,getLanguage());
  const regionalCredit = document.querySelector('.imagery-credit').cloneNode(true);
  regionalCredit.className = 'earth-credit';
  $('arrivalTransition').append(regionalCredit);
  function translate() {
    for (const el of document.querySelectorAll('#welcome [data-copy],#dashboard [data-copy],.dashboard-only [data-copy],#arrivalTransition [data-copy],#mapCard [data-copy],#tourCard [data-copy]')) el.textContent = t(el.dataset.copy);
    document.querySelector('.dashboard-nav').setAttribute('aria-label',t('dashboardNavigation'));
    $('signInMessage').textContent = message ? t(message) : '';
    $('studentId').setAttribute('aria-invalid',String(message==='invalid'));
    $('welcomeLanguage').textContent = getLanguage()==='en' ? 'العربية' : 'English';
    $('welcomeLanguage').lang = getLanguage()==='en' ? 'ar' : 'en';
    $('welcomeLanguage').setAttribute('aria-label',getLanguage()==='en'?'التبديل إلى العربية':'Switch to English');
    $('campusMap').querySelector('.map-caption').textContent = t('map');
    $('campusMap').setAttribute('aria-label',t('map'));
    $('closeMapCard').setAttribute('aria-label',t('close'));
    $('pauseWalk').textContent = t($('pauseWalk').dataset.paused==='true'?'resume':'pause');
    if (arrivalPhase()==='dashboard') $('plan').setAttribute('aria-label',t('tilt'));
    refreshDashboard();
    renderLocation();
    globe?.refresh?.();
  }
  function refreshDashboard() {
    const info = readDashboard();
    $('graduateNameValue').textContent = info.name;
    document.querySelector('.graduate-monogram').textContent = info.name.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join('');
    $('graduateZone').textContent = info.zone || '—';
    const number = new Intl.NumberFormat(getLanguage()==='en'?'en':'ar-SA');
    $('graduateSeat').textContent = info.row != null && info.seat != null ? [info.row,info.seat].map(value=>number.format(value)).join(' · ') : '—';
    $('graduateCollege').textContent = [info.degree,info.major,info.college].filter(Boolean).join(' · ');
    $('nextLabel').textContent = t(info.status);
    $('nextStation').textContent = info.title;
    $('nextSchedule').textContent = info.when;
    let duration = info.clock.countdownLabel;
    if (duration && getLanguage()==='en') {
      const minutes = info.clock.countdownMinutes;
      duration = `${Math.floor(minutes/1440)}d ${Math.floor(minutes%1440/60)}h ${minutes%60}m`;
    }
    $('graduationCountdown').textContent = [t(info.clock.state),duration].filter(Boolean).join(' · ');
    const instant = new Date(info.now+':00+03:00');
    const locale = getLanguage()==='en'?'en-GB':'ar-SA';
    $('riyadhClock').dateTime = info.now+':00+03:00';
    const stamp = new Intl.DateTimeFormat(locale,{
      dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Riyadh',calendar:'gregory'
    }).format(instant);
    $('riyadhClock').textContent = t(info.demo?'demoClock':'liveClock')+' · '+stamp;
    $('demoDate').textContent = t(info.demo?'live':'demo');
  }
  function showWelcome() {
    document.body.dataset.phase = 'welcome';
    $('welcome').hidden = false;
    $('welcome').inert = false;
    import('./globe.mjs').then(({createGlobe})=>{
      if(globe||!['welcome','transition'].includes(arrivalPhase()))return;
      globe=createGlobe($('earth'),reduced);
      if(transition) {
        if(globe.available) startFlight();
        else finishIntro();
      }
    }).catch(()=>{
      globe={available:false};
      if(transition)finishIntro();
    });
  }
  function resetIntro() {
    if (document.body.hasAttribute('data-arrival-map')) {
      delete document.body.dataset.arrivalMap;
      document.querySelector('.shell').inert = false;
      $('labels').inert = false;
    }
    $('earth').style.removeProperty('opacity');
    $('lockup').style.removeProperty('opacity');
    $('lockup').style.removeProperty('transform');
    regionalCredit.style.removeProperty('opacity');
    delete $('arrivalTransition').dataset.elapsed;
    $('arrivalTransition').removeAttribute('data-regional');
  }
  function finishIntro({focus=true}={}) {
    if(transition)performance.mark('kfupm-arrival-end');
    transition = null;
    showDashboard({focus});
  }
  function syncPhase(phase,{focus=false}={}) {
    transition = null;
    document.body.dataset.phase = phase;
    $('welcome').hidden = true;
    $('arrivalTransition').hidden = true;
    $('dashboard').hidden = phase!=='dashboard';
    $('tourCard').hidden = phase!=='dashboard';
    globe?.dispose?.();
    globe = null;
    resetIntro();
    refreshDashboard();
    if (phase==='dashboard' && focus) $('graduateName').focus({preventScroll:true});
  }
  function startFlight() {
    globe.start();
    transition.last=performance.now();
    performance.mark('kfupm-arrival-start');
  }
  function signIn(profile) {
    chooseProfile(profile,{signedIn:true});
    if (reduced() || globe?.available===false) { finishIntro(); return; }
    $('welcome').inert = true;
    $('dashboard').hidden = false;
    $('tourCard').hidden = false;
    $('dashboardMapControls').append($('spatial'));
    $('tourCard').append(document.querySelector('.imagery-credit'));
    document.querySelector('.shell').inert = true;
    $('labels').inert = true;
    document.body.dataset.arrivalMap = '';
    $('arrivalTransition').hidden = false;
    transition = {last:0,elapsed:0,prepared:false};
    document.body.dataset.phase = 'transition';
    $('skipArrival').focus({preventScroll:true});
    if(globe?.available) startFlight();
  }
  function renderMatches() {
    const buttons = matches.map(profile => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'surface'; button.textContent = profile.name;
      button.dir = 'auto';
      button.addEventListener('click',()=>signIn(profile));
      return button;
    });
    $('matchingProfiles').replaceChildren(...buttons);
    buttons[0]?.focus();
  }
  function renderLocation() {
    $('locate').textContent = t(watch===null?'locate':'clearLocation');
    $('locationStatus').textContent = locationState ? t(locationState).replace('{m}',accuracy) : '';
  }
  function stopLocation() {
    watchRevision++;
    if (watch!==null) navigator.geolocation.clearWatch(watch);
    watch = null;
    onLocation(null);
  }
  function toggleLocation() {
    if (watch!==null) { stopLocation(); locationState=''; renderLocation(); return; }
    if (!window.isSecureContext || !navigator.geolocation) {
      locationState = window.isSecureContext ? 'unavailable' : 'secure';
      renderLocation(); return;
    }
    locationState = 'locating';
    const revision = ++watchRevision;
    watch = navigator.geolocation.watchPosition(({coords}) => {
      if (revision!==watchRevision) return;
      const point = geoToCampus(coords.latitude,coords.longitude);
      accuracy = Math.round(coords.accuracy);
      const inside = point && campusContains(point);
      locationState = inside ? 'located' : 'outside';
      onLocation(inside ? {point,accuracy:accuracyToCampus(coords.accuracy)} : null);
      renderLocation();
    },error => {
      if (revision!==watchRevision) return;
      if (error.code===1) stopLocation();
      else onLocation(null);
      locationState = error.code===1?'denied':'unavailable';
      renderLocation();
    },{enableHighAccuracy:true,maximumAge:3500,timeout:12000});
    renderLocation();
  }
  $('studentId').addEventListener('input',()=>{message='';matches=[];renderMatches();translate();});
  $('signIn').addEventListener('submit',event=>{
    event.preventDefault();
    const id = normalizeId($('studentId').value);
    matches = profiles.filter(profile=>id && normalizeId(profile.student_id)===id);
    if (matches.length===1) { signIn(matches[0]); return; }
    message = matches.length ? 'match' : 'invalid';
    renderMatches();translate();
  });
  $('sampleProfile').addEventListener('click',()=>signIn(sample));
  $('continueSignIn').disabled=$('sampleProfile').disabled=false;
  $('welcomeLanguage').addEventListener('click',changeLanguage);
  $('skipArrival').addEventListener('click',()=>finishIntro());
  $('campusMap').addEventListener('click',()=>{resetWalk();showDashboard({focus:true});});
  $('startTour').addEventListener('click',()=>startTour(false));
  $('entranceShot').addEventListener('click',()=>$('startTour').click());
  $('fromStart').addEventListener('click',()=>startTour(false,{fromStart:true}));
  $('dashboardHome').addEventListener('click',()=>{
    window.scrollTo(0,0);
    $('graduateName').focus({preventScroll:true});
  });
  $('dashboardCalendar').addEventListener('click',()=>$('nextStation').focus());
  $('demoDate').addEventListener('click',()=>{changeClock();refreshDashboard();});
  $('locate').addEventListener('click',toggleLocation);
  $('mapPlaces').addEventListener('click',placeList);
  document.addEventListener('journeylanguagechange',translate);
  const clock = setInterval(()=>{ if (arrivalPhase()==='dashboard') refreshDashboard(); },5000);
  window.addEventListener('pagehide',event=>{ if(!event.persisted){ clearInterval(clock); stopLocation(); } });
  function update(timestamp) {
    if (!transition) return null;
    if (reduced()) { finishIntro(); return null; }
    if (!transition.last) return arrivalFrame(0);
    // Keep a slow compositor or a suspended tab from skipping the blend.
    transition.elapsed += Math.min(100, Math.max(0,timestamp-transition.last));
    transition.last=timestamp;
    const elapsed=transition.elapsed;
    if (elapsed >= INTRO_LENGTH) { finishIntro(); return null; }
    const state = arrivalFrame(elapsed);
    // Let the globe visibly start its descent before warming up the dashboard
    // under the opaque Earth layer.
    if (!transition.prepared && elapsed >= DESCENT_START + 850 && state.world === 0 && mapReady()) {
      transition.prepared=true;
      state.prepare=true;
    }
    if (state.world < 1) globe?.sample(elapsed,state.smear);
    $('earth').style.opacity=String(1-state.world);
    regionalCredit.style.opacity=String(1-state.world);
    $('lockup').style.opacity=String(state.logo);
    $('lockup').style.transform='scale('+state.logoScale+')';
    $('arrivalTransition').dataset.elapsed=elapsed.toFixed(1);
    $('arrivalTransition').toggleAttribute('data-regional',state.regional);
    return state;
  }
  return {showWelcome,syncPhase,translate,refreshDashboard,update,finishIntro};
}

export function riyadhNow(context) {
  return context.mode==='demo' ? context.now : toRiyadhMinute(new Date());
}

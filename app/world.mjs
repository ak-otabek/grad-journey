import * as THREE from './assets/three.module.js';


import { buildGateRoute } from './gate-route.mjs';
import { buildGateDestination } from './gate-destination.mjs';
import { getSceneStyle } from './scene-style.mjs';
import { registerRedraw } from './register-redraw.mjs';
import { createMapGrade } from './map-grade.mjs';
import { renderCampusCutout } from './campus-cutout.mjs';
import { createPhotoCampus, redrawPoint } from './photo-campus.mjs';
import { buildStationVignettes } from './station-vignettes.mjs';
import { createLocationTrail } from './location-trail.mjs';
import { ARRIVAL_WALK, campusGround } from './campus-geo.mjs';

// The arrival walk reaches East Gate 3 at [90, 32].
const GATE_INDEX=ARRIVAL_WALK.findIndex(([x,z])=>x===90&&z===32);
const BEACON_STOPS=new Set(['entrance','seating','aisle']);



const cameraVector = new THREE.Vector3();
const target = new THREE.Vector3();

// Point and spot lights only reach part of the scene (they have a range, a
// cone, or are switched off), yet every lit pixel runs the full lighting model
// for each of them. Skip a light where it contributes exactly nothing: its
// colour is zero there, so the result is identical and phone GPUs do far less.
(function skipUnlitPixels(){
  const chunk=THREE.ShaderChunk.lights_fragment_begin;
  const start=chunk.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )');
  const end=chunk.indexOf('#if ( NUM_SUN_LIGHTS > 0 )')>start?chunk.indexOf('#if ( NUM_SUN_LIGHTS > 0 )'):chunk.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  const call='\t\tRE_Direct( directLight,';
  if(start<0||end<start)return;
  const section=chunk.slice(start,end);
  if(section.split(call).length!==3)return;
  THREE.ShaderChunk.lights_fragment_begin=chunk.slice(0,start)+section.replaceAll(call,'\t\tif ( directLight.visible ) RE_Direct( directLight,')+chunk.slice(end);
})();


function skyDome(){
  const sky = new THREE.Mesh(new THREE.SphereGeometry(530,36,20), new THREE.ShaderMaterial({
    // Drawn after the opaque scene at the far plane, so the sky shader only
    // runs on pixels where the sky is actually visible.
    side:THREE.BackSide, depthTest:true, depthFunc:THREE.LessEqualDepth, depthWrite:false, fog:false,
    uniforms:{night:{value:0}, entrance:{value:0}, horizon:{value:new THREE.Color(0x93897e)}},
    vertexShader:`
      varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}
    `,
    fragmentShader:`
      varying vec3 v; uniform float night, entrance; uniform vec3 horizon;
      float hash(vec2 p){return fract(sin(dot(p,vec2(128.7,361.9)))*43758.5453);}
      float cloudNoise(vec2 x){
        vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 p=normalize(v);
        float h=max(0.,p.y);
        vec3 dusk=mix(vec3(.20,.28,.42),vec3(.033,.063,.128),pow(clamp(h*1.65,0.,1.),.59));
        vec3 navy=mix(vec3(.10,.18,.31),vec3(.014,.025,.062),pow(clamp(h*1.7,0.,1.),.48));
        float sun=max(0.,dot(normalize(vec3(-.79,.04,.6)),p));
        float skyLight=pow(sun,14.)*exp(-h*2.0);
        vec2 grid=vec2(11.*p.z+7.*p.x,h*31.); float wideCloud=.62*cloudNoise(grid)+.25*cloudNoise(grid*2.1)+.13*cloudNoise(grid*4.6);
        float cloud=smoothstep(.48,.86,wideCloud)*exp(-abs(h-.21)*6.)*.10;
        vec3 col=mix(dusk,navy,night)+skyLight*mix(vec3(.075,.10,.16),vec3(.028,.049,.089),night)+cloud;
        float lowGlow=exp(-abs(p.y+.006)*8.)*(.59+.41*pow(max(0.,dot(p,normalize(vec3(-.88,0.,.55)))),2.));
        vec2 layer=vec2(6.*p.x+10.*p.z, (h+.018)*23.);
        vec2 twist=vec2(cloudNoise(layer*.8),cloudNoise(layer*.93+7.));
        layer+=twist*.47;
        float density=.46*cloudNoise(layer)+.26*cloudNoise(layer*2.09)+.17*cloudNoise(layer*4.42)+.11*cloudNoise(layer*9.3);
        float lip=max(0.,density-(.46*cloudNoise(layer+vec2(.17,-.36))+.26*cloudNoise((layer+vec2(.17,-.36))*2.09)+.123));
        vec3 gateSky=mix(vec3(.134,.201,.315),vec3(.025,.045,.105),smoothstep(.004,.46,h));
        gateSky+=vec3(.12,.145,.217)*lowGlow;
        float leftBreak=pow(max(0.,dot(p,normalize(vec3(-.996,.11,.055)))),19.);
        leftBreak*=exp(-pow((h-.109)*8.7,2.));
        float opening=.71+.29*smoothstep(.30,.68,1.-density);
        gateSky+=vec3(.16,.18,.24)*leftBreak*opening;
        gateSky-=smoothstep(.30,.78,density)*vec3(.038,.043,.049);
        gateSky+=smoothstep(.041,.22,lip)*vec3(.085,.114,.16)*exp(-abs(h-.096)*7.);
        col=mix(col,mix(gateSky,navy,night*.80),entrance);
        col=mix(col,horizon,1.-smoothstep(.0,.065,p.y));
        gl_FragColor=vec4(col,1.);
      }
    `
  }));
  sky.name='Atmosphere';
  // After the regular opaque objects (0), before route overlays and markers (1+).
  sky.renderOrder=.5;
  return sky;
}
function gateLighting() {
  const group=new THREE.Group();
  group.name='East Gate evening light';

  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=128;glowCanvas.height=128;
  const glowContext=glowCanvas.getContext('2d');
  const radial=glowContext.createRadialGradient(64,64,0,64,64,64);
  radial.addColorStop(0,'#fff4e6ee');
  radial.addColorStop(.12,'#ffdbb4a0');
  radial.addColorStop(.40,'#da976a2a');
  radial.addColorStop(1,'#da976a00');
  glowContext.fillStyle=radial;
  glowContext.fillRect(0,0,128,128);
  const glowMap=new THREE.CanvasTexture(glowCanvas);
  glowMap.colorSpace=THREE.SRGBColorSpace;
  const groundMaterial=new THREE.MeshBasicMaterial({map:glowMap,transparent:true,opacity:.72,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending});
  const glowMaterial=new THREE.SpriteMaterial({map:glowMap,transparent:true,opacity:.58,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending});
  const poolGeometry=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function accent(offset,depth,height,size,pool){
    const x=90+.471*offset+.882*depth;
    const z=32-.882*offset+.471*depth;
    const light=new THREE.Sprite(glowMaterial);
    light.position.set(x,height,z);
    light.scale.set(size,size,1);
    group.add(light);
    const plane=new THREE.Mesh(poolGeometry,groundMaterial);
    plane.position.set(x,.065,z);
    plane.scale.set(pool,1,pool);
    group.add(plane);
  }
  for(const side of [-1,1]){
    for(let index=0;index<12;index++)accent(5.45*side,2.6+index*2.65,.132,.34,2.65);
    accent(5.2*side,3.45,3.95,1.38,5.6);
    accent(4.55*side,-1.7,1.10,.5,6.9);
  }
  const threshold=new THREE.Mesh(poolGeometry,groundMaterial);
  const thresholdDepth=2.2;
  threshold.position.set(90+.882*thresholdDepth,.068,32+.471*thresholdDepth);
  threshold.scale.set(10,1,7);
  group.add(threshold);

  group.visible=false;
  return group;
}

function lightWorld(scene){
  const hemi = new THREE.HemisphereLight(0xd5e4ff,0x404f65,2.0);
  const sun = new THREE.DirectionalLight(0xffe4c8,2.85);
  sun.position.set(126,90,65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{near:1,far:430,left:-157,right:157,top:157,bottom:-157});
  sun.shadow.bias=-.00013;
  sun.shadow.normalBias=.18;
  sun.shadow.radius=2.0;
  const fill=new THREE.DirectionalLight(0x8faee9,.53);
  fill.position.set(-55,32,-100);
  scene.add(hemi,sun,fill,sun.target);
  return {hemi,sun,fill};
}
function clearGroup(group) {
  while(group.children.length){
    const child=group.children[0];
    group.remove(child);
    child.traverse(obj=>{
      obj.geometry?.dispose();
      if(Array.isArray(obj.material))obj.material.forEach(material=>material.dispose());
      else obj.material?.dispose();
    });
  }
}
function buildRoute(group,stop){
  clearGroup(group);
  if(stop.route?.length>1){
    group.add(buildGateRoute(THREE,stop.route,{campus:stop.routeScale==='campus',seatTarget:stop.seatTarget}));
  }
}
function createMarkers(container,onSelect){
  const set=[];
  function replace(list){
    container.replaceChildren();
    set.length=0;
    for(const marker of list??[]){
      const el=document.createElement(marker.id?'button':'div');
      if(marker.id){
        el.type='button';
        el.dataset.place=marker.id;
        el.addEventListener('click',()=>onSelect(marker.id,el));
      }
      el.className='marker '+(marker.style??'');
      const name=document.createElement('span');
      name.className='name';name.textContent=marker.name;
      if(marker.localized)el.dataset.noTranslate='';
      if(marker.sub){
        const sub=document.createElement('small');sub.textContent=marker.sub;name.append(sub);
      }
      el.append(name);
      if(!marker.floating){
        const line=document.createElement('span');line.className='leader';
        const dot=document.createElement('span');dot.className='dot';
        el.append(line,dot);
      }
      container.append(el);
      set.push({el,marker,name});
    }
  }
  function position(camera,w,h,safe,selected){
    const sorted=[...set].sort((a,b)=>Number(!!a.marker.style?.includes('section'))-Number(!!b.marker.style?.includes('section')) || (b.marker.priority??0)-(a.marker.priority??0));
    const occupied=[];
    const zones=safe.overlays??(safe.overlay?[safe.overlay]:[]);
    for(const {el,marker,name} of sorted){
      if(marker.localized){
        const title=marker.localized[document.documentElement.lang]??marker.name;
        if(name.textContent!==title)name.textContent=title;
      }
      target.fromArray(marker.point);
      cameraVector.copy(target).project(camera);
      const x=(cameraVector.x+1)*.5*w;
      const y=(1-cameraVector.y)*.5*h;
      const width=el.offsetWidth, height=el.offsetHeight;
      const r=[x-width*.5,y-height,x+width*.5,y];
      const covered=zones.some(o=>r[0]<o.right&&r[2]>o.left&&r[1]<o.bottom&&r[3]>o.top);
      const clipping=covered||cameraVector.z>1||cameraVector.z<0||r[0]<8||r[2]>w-8||r[1]<safe.top||r[3]>safe.bottom;
      const overlaps=occupied.some(q=>r[0]<q[2]+3&&r[2]>q[0]-3&&r[1]<q[3]+2&&r[3]>q[1]-2);
      const visible=!clipping&&!overlaps;
      el.style.visibility=visible?'visible':'hidden';
      if(marker.id){
        el.tabIndex=visible?0:-1;
        el.setAttribute('aria-pressed',String(selected===marker.id));
      }
      el.style.left=x+'px';el.style.top=y+'px';
      if(visible) occupied.push(r);
    }
  }
  return {replace,position};
}

// Hands the main thread back between heavy build steps so the welcome globe
// keeps animating while the campus is assembled.
const breathe=()=>new Promise(resolve=>setTimeout(resolve,0));

export async function createWorld(container,labelEl,onFailure,onSelect=()=>{}) {
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x0a1020,1);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.94;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  container.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onFailure();});
  const scene=new THREE.Scene();
  const stationVignettes=buildStationVignettes(THREE);
  scene.add(stationVignettes.group);
  scene.fog=new THREE.FogExp2(0x958e8b,.0038);
  const venue=new THREE.Group();venue.name='KFUPM Stadium and Campus';
  const sky=skyDome();
  const lights=lightWorld(scene);
  const gateLights=gateLighting();
  const destination=await buildGateDestination(THREE);
  scene.add(venue,sky,gateLights,destination.group);
  const fallback=new THREE.Mesh(new THREE.PlaneGeometry(860,860), new THREE.MeshStandardMaterial({color:0x827568,roughness:1}));
  fallback.rotation.x=-Math.PI/2;fallback.position.y=-.26;fallback.receiveShadow=true;fallback.name='Regional ground';
  scene.add(fallback);
  const route=new THREE.Group();route.name='Preview wayfinding';
  scene.add(route);
  const mapColor=createMapGrade();
  const camera=new THREE.PerspectiveCamera(51,1,.1,3150);
  const labelView=createMarkers(labelEl,onSelect);
  const gateHotspot=document.createElement('button');
  gateHotspot.id='gateHotspot';
  gateHotspot.dataset.place='gate';
  gateHotspot.type='button';
  gateHotspot.hidden=true;
  gateHotspot.addEventListener('click',()=>onSelect('gate',gateHotspot));
  labelEl.parentElement.append(gateHotspot);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),new THREE.MeshBasicMaterial({color:0xa8cafa,depthTest:false,toneMapped:false}));
  const dotEdge=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshBasicMaterial({color:0xf8f9fd,depthTest:false,toneMapped:false}));
  const accuracy=new THREE.Mesh(new THREE.CircleGeometry(1,52),new THREE.MeshBasicMaterial({color:0xa8cafa,transparent:true,opacity:.19,depthTest:false,depthWrite:false,side:THREE.DoubleSide}));
  dotEdge.renderOrder=20;dot.renderOrder=21;accuracy.renderOrder=19;
  accuracy.rotation.x=-Math.PI/2;
  scene.add(accuracy,dotEdge,dot);
  const trail=createLocationTrail(THREE);
  scene.add(trail.mesh);
  let seatBeacon=false;
  const parts=await Promise.allSettled([import('./approach.mjs'),import('./bowl.mjs'),import('./diploma.mjs')]);
  const aerial=parts[0].status==='fulfilled'
    ? await parts[0].value.loadCampusAerial(THREE).catch(error=>console.warn('Campus imagery unavailable',error))
    : undefined;
  fallback.visible=parts[0].status!=='fulfilled';
  let highlightSeating,sampleStage,sampleFloodlights;
  for (const [index,name] of [[0,'buildApproach'],[1,'buildBowl']]) {
    const module=parts[index];
    await breathe();
    if(module.status==='fulfilled'){
      const model=module.value[name](THREE,aerial);
      venue.add(model);
      if(name==='buildBowl')({highlightSeating,sampleStage,sampleFloodlights}=model.userData);
    }
    else console.warn('Scene module unavailable',name,module.reason);
  }
  await breathe();
  venue.add(registerRedraw(THREE));
  await breathe();
  const photo = createPhotoCampus();
  const overviewPoint = (point, id) => photo.landmarks.get(id) ?? redrawPoint(point);
  photo.group.visible = false;
  scene.add(photo.group);
  const pulse = new THREE.Mesh(
    new THREE.RingGeometry(.86,1,48),
    new THREE.MeshBasicMaterial({color:0xa8cafa,transparent:true,toneMapped:false,depthTest:false,depthWrite:false,side:THREE.DoubleSide})
  );
  pulse.rotation.x=-Math.PI/2;
  pulse.renderOrder=22;
  scene.add(pulse);
  const insetCamera=new THREE.PerspectiveCamera(51,1,.1,3200);
  const diploma=parts[2].status==='fulfilled'?parts[2].value.buildDiploma(THREE):null;
  if(diploma){ scene.add(diploma.group); diploma.group.visible=false; }
  let w=0,h=0,lastStop,lastPractice,lastSection,lastGuide,lastSeatMarker;
  function resize(){
    w=container.clientWidth;h=container.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w<690?1.4:1.65));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    mapColor.resize(renderer.domElement.width,renderer.domElement.height);
  }
  let seconds=0;
  function frame({pose,stop,routeGuide=stop,routeDistance=0,section,practice,hero=0,night=0,safe,time=0,stationProgress=.5,gateOpacity=1,lighting,location,selected,cutoutMap=false}){
    seconds=time;
    if(!w||!h)resize();
    if(!w||!h)return;
    if(routeGuide.route!==lastGuide?.route||routeGuide.seatTarget!==lastGuide?.seatTarget){
      buildRoute(route,routeGuide);
    }
    lastGuide=routeGuide;
    const showSeats=stop.order===9||stop.key==='return'||stop.key.startsWith('section-');
    const seatMarker=showSeats&&routeDistance>=(routeGuide.seatMarkerAt??Infinity);
    if(stop.order!==lastStop?.order||stop.key!==lastStop?.key||section!==lastSection||practice!==lastPractice){
      highlightSeating?.(showSeats?section:null,showSeats?practice?.id:null);
    }
    if(stop!==lastStop||section!==lastSection||practice!==lastPractice||seatMarker!==lastSeatMarker){
      const labels = stop.labels?.filter(label => !label.worldSpace && (seatMarker || !label.style?.includes('seat-arrival')));
      labelView.replace(stop.key === 'dashboard-map' ? labels?.map(label => ({
        ...label, point: overviewPoint(label.point, label.id),
      })) : labels);
      lastStop=stop;lastSection=section;lastPractice=practice;lastSeatMarker=seatMarker;
    }
    sky.material.uniforms.night.value=night*.73;
    const a=getSceneStyle(lighting?.a??stop.key,pose.eye[1]);
    const b=getSceneStyle(lighting?.b??stop.key,pose.eye[1]);
    const t=Math.max(0,Math.min(1,((lighting?.t??0)-.065)/.87));
    const u=t*t*t*(t*(t*6-15)+10);
    const blend=key=>a[key]+(b[key]-a[key])*u;
    const blendColor=(key,out)=>out.setHex(a[key]).lerp(new THREE.Color(b[key]),u);
    scene.fog.density=stop.key==='dashboard-map'?.00085*Math.min(1,510/(pose.eye[1]-pose.look[1])):blend('fog');
    blendColor('fogColor',scene.fog.color).lerp(new THREE.Color(0x25425f),night);
    scene.fog.color.getRGB(sky.material.uniforms.horizon.value,renderer.outputColorSpace);
    sky.material.uniforms.entrance.value=blend('dusk');
    gateLights.visible=(a.gateAccent?1-u:0)+(b.gateAccent?u:0)>.01;
    destination.group.visible=stop.key==='gate'&&gateOpacity>0;
    const editorial=stationVignettes.sample(stop,document.documentElement.lang,stationProgress);
    venue.visible=sky.visible=!editorial;
    lights.sun.intensity=blend('sun')-night*blend('sunNight');
    blendColor('sunColor',lights.sun.color);
    lights.hemi.intensity=blend('hemi')-night*blend('hemiNight');
    blendColor('groundColor',lights.hemi.groundColor);
    lights.fill.intensity=.52+night*.42;
    const stageBeats={'north-arch':0,'stage-approach':.42,diploma:.76,return:1};
    const stageA=stageBeats[lighting?.a??stop.key];
    const stageB=stageBeats[lighting?.b??stop.key];
    const stageProgress=THREE.MathUtils.lerp(stageA??stageB??0,stageB??stageA??0,u);
    const stageLight=Math.sin(Math.PI*stageProgress);
    sampleStage?.(stageProgress,stageLight);
    sampleFloodlights?.(Math.max(night,stageLight*.9));
    if(diploma){
      diploma.group.visible=!cutoutMap&&!editorial;
      diploma.sample(hero);
    }
    camera.position.set(...pose.eye);camera.fov=pose.fov;
    camera.far=cutoutMap?14000:3150;
    if(pose.shiftX||pose.shiftY)camera.setViewOffset(w,h,w*(pose.shiftX??0),h*(pose.shiftY??0),w,h);
    else if(camera.view?.enabled)camera.clearViewOffset();
    camera.near=cutoutMap?Math.max(12,pose.eye[1]*.13):.1+1.9*Math.min(1,Math.max(0,(pose.eye[1]-15)/25));
    // Keep the atmosphere inside the far plane from every campus viewpoint.
    sky.position.copy(camera.position);
    camera.lookAt(...pose.look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // Once through the gate, a large beacon hovers over the graduate's seat
    // area until the regular seat marker takes over at the aisle.
    seatBeacon=!seatMarker&&!editorial&&!!routeGuide.seatTarget&&BEACON_STOPS.has(stop.key);
    route.children[0]?.userData.faceDestination?.(camera,seatMarker||seatBeacon,seatBeacon);
    dot.visible=dotEdge.visible=accuracy.visible=pulse.visible=!!location&&!editorial;
    trail.sample(null);
    if(location){
      const [x,y,z]=cutoutMap?redrawPoint(location.point):location.point;
      const size=Math.max(.4,Math.min(12,camera.position.distanceTo(new THREE.Vector3(x,y,z))*.012));
      if(cutoutMap&&!editorial){
        // Join the mapped arrival walk at its nearest point, then follow it to the gate.
        const [lx,,lz]=location.point;
        let nearest=0;
        ARRIVAL_WALK.slice(0,GATE_INDEX+1).forEach(([wx,wz],i)=>{
          if(Math.hypot(wx-lx,wz-lz)<Math.hypot(ARRIVAL_WALK[nearest][0]-lx,ARRIVAL_WALK[nearest][1]-lz))nearest=i;
        });
        const lift=1;
        const points=[[x,y+lift,z],...ARRIVAL_WALK.slice(nearest,GATE_INDEX+1).map(([wx,wz])=>{
          const [px,py,pz]=redrawPoint([wx,campusGround(wx,wz),wz]);
          return [px,py+lift,pz];
        })];
        trail.sample(points,camera.position.distanceTo(dot.position)*.0042,time);
      }
      accuracy.position.set(x,y+.35,z);
      accuracy.scale.setScalar(Math.min(location.accuracy,240));
      dot.position.set(x,y+size,z);
      dotEdge.position.copy(dot.position);
      dot.scale.setScalar(size);
      dotEdge.scale.setScalar(size*1.34);
      const wave = (time % 2.2) / 2.2;
      pulse.position.set(x,y+.4,z);
      pulse.scale.setScalar(size*(2.25+wave*3.25));
      pulse.material.opacity=.64*(1-wave);
    }
    gateHotspot.hidden=true;
    if(destination.group.visible){
      destination.sample(time,camera,w,h,gateOpacity);
      const [left,top,right,bottom]=destination.getBounds().label;
      const covered=safe.overlays?.some(rect=>left<rect.right&&right>rect.left&&top<rect.bottom&&bottom>rect.top);
      gateHotspot.hidden=gateOpacity<.4||left<0||right>w||top<safe.top||bottom>safe.bottom||covered;
      if(!gateHotspot.hidden){
        gateHotspot.style.left=left+'px';
        gateHotspot.style.top=top+'px';
        gateHotspot.style.width=right-left+'px';
        gateHotspot.style.height=bottom-top+'px';
        gateHotspot.setAttribute('aria-pressed',String(selected==='gate'));
        gateHotspot.setAttribute('aria-label',document.documentElement.lang==='en'?'East Gate 3':'البوابة الشرقية ٣');
      }
    }
    // Shared, deterministic scene time freezes all voluntary activity together.
    for(const child of venue.children) child.userData.sampleWind?.(time);
    const activeRoute=route.children[0];
    activeRoute?.userData.sampleMotion?.(routeDistance);
    if(activeRoute)activeRoute.userData.motion.distance=routeDistance;
    if(cutoutMap)renderCampusCutout(scene,renderer,{photo:photo.group,venue,sky,fallback},
      ()=>mapColor.render(renderer,scene,camera));
    else renderer.render(scene,camera);
    labelView.position(camera,w,h,safe,selected);
  }
  function inset(pose,rect){
    if(!w||!h||!rect.width||!rect.height)return;
    const x=rect.left,y=h-rect.bottom;
    insetCamera.position.set(...pose.eye);
    insetCamera.aspect=rect.width/rect.height;
    insetCamera.fov=pose.fov;
    insetCamera.lookAt(...pose.look);
    insetCamera.updateProjectionMatrix();
    const fog=scene.fog.density;
    const gateVisible=destination.group.visible;
    const seatArrow=route.children[0]?.userData.faceDestination;
    const previousSky=sky.position.clone();
    const locationMeshes=[dot,dotEdge,accuracy,pulse,trail.mesh];
    const locationVisible=dot.visible;
    const previousLighting=[lights.sun.intensity,lights.hemi.intensity,sky.material.uniforms.entrance.value,gateLights.visible];
    const colors=[scene.fog.color,lights.sun.color,lights.hemi.groundColor,sky.material.uniforms.horizon.value];
    const previousColors=colors.map(color=>color.clone());
    locationMeshes.forEach(mesh=>{mesh.visible=false;});
    const gate=getSceneStyle('gate');
    scene.fog.density=gate.fog;
    lights.sun.intensity=gate.sun;
    lights.hemi.intensity=gate.hemi;
    scene.fog.color.setHex(gate.fogColor);
    scene.fog.color.getRGB(sky.material.uniforms.horizon.value,renderer.outputColorSpace);
    lights.sun.color.setHex(gate.sunColor);
    lights.hemi.groundColor.setHex(gate.groundColor);
    sky.material.uniforms.entrance.value=gate.dusk;
    gateLights.visible=true;
    sky.position.copy(insetCamera.position);
    destination.group.visible=false;
    seatArrow?.(camera,false);
    renderer.setScissorTest(true);
    renderer.setViewport(x,y,rect.width,rect.height);
    renderer.setScissor(x,y,rect.width,rect.height);
    renderer.render(scene,insetCamera);
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,w,h);
    scene.fog.density=fog;
    locationMeshes.forEach(mesh=>{mesh.visible=locationVisible;});
    [lights.sun.intensity,lights.hemi.intensity,sky.material.uniforms.entrance.value,gateLights.visible]=previousLighting;
    colors.forEach((color,index)=>color.copy(previousColors[index]));
    destination.group.visible=gateVisible;
    seatArrow?.(camera,lastSeatMarker||seatBeacon,seatBeacon);
    sky.position.copy(previousSky);
  }
  // Compile every shader and upload the dashboard's textures and geometry while
  // the sign-in screen is idle. Otherwise the first dashboard frame stalls the
  // arrival animation for several seconds.
  async function warm(draw){
    camera.position.set(1035,3990,3463);camera.lookAt(-305,0,-287);camera.updateMatrixWorld();
    // Three.js builds a separate shader for each visible light count and fog
    // type. Compile the combinations the app renders: the tour (venue and
    // diploma lights), the dashboard's gate inset (venue only), editorial
    // stations (neither) and the fog-free campus cutout.
    // Each setup compiles only the objects that setup actually draws.
    const setups=[
      {venue:true,diploma:true,fog:true,objects:scene},
      {venue:true,diploma:false,fog:true,objects:scene},
      {venue:false,diploma:false,fog:true,objects:stationVignettes.group},
      {venue:false,diploma:false,fog:false,objects:photo.group}
    ];
    const pending=[];
    for(const setup of setups){
      const fog=scene.fog,venueVisible=venue.visible,diplomaVisible=diploma?.group.visible;
      try{
        venue.visible=setup.venue;
        if(diploma)diploma.group.visible=setup.diploma;
        scene.fog=setup.fog?fog:null;
        // Builds the programs synchronously; the promise waits for parallel linking.
        pending.push(renderer.compileAsync(setup.objects,camera,scene));
      }finally{
        scene.fog=fog;venue.visible=venueVisible;
        if(diploma)diploma.group.visible=diplomaVisible;
      }
      await breathe();
    }
    await Promise.all(pending);
    await breathe();
    const sized=w&&h;
    if(!sized){
      const width=innerWidth,height=innerHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio,width<690?1.4:1.65));
      renderer.setSize(width,height,false);camera.aspect=width/height;
      mapColor.resize(renderer.domElement.width,renderer.domElement.height);
      w=width;h=height;
    }
    try{draw();}finally{if(!sized)w=h=0;}
  }
  return {resize,frame,inset,warm,overviewPoint,venue,renderer,camera,scene,THREE,diploma,inspectGate:()=>({seconds,visible:destination.group.visible,...destination.getBounds(),windBatches:venue.children[0]?.children.filter(child=>child.geometry?.getAttribute('plantWind')).length,route:route.children[0]?.userData.motion})};
}

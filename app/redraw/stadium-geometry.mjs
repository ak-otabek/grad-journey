import * as THREE from './assets/three.module.js';
import { a5ToWorld, floorY, stageY, stadium, v5ToWorld } from './stadium-data.mjs';

export const stadiumColors = {
  concourse: '#b8c5bd', trackSurface: '#a38e82', trackLine: '#dfdacb',
  upperWalk: '#b5c3be', aisleStep: '#b9c8c1', aisleRiser: '#778f8b',
  seatTreadAlternate: '#7b9296',
  stageBase: '#294742', stageDeck: '#557069', stageEdge: '#d8c59e',
  screenCase: '#183a36', screenFace: '#72aba1', screenFlank: '#65968b',
  screenMotif: '#9dc9ad', processionArch: '#387766', threshold: '#526e67',
};

// Ordered clockwise. Each pair marks an apron edge and the outer limit of an
// A5 stair seam, in original 1600 × 893 pixels. Source portions under the
// procession labels are interpolated against the inherited illustrated shell.
export const standControls = [
  ['North central steps', [736, 127], [739, 25]],
  ['North central east cheek', [874, 128], [895, 24]],
  ['North east central block', [935, 113], [950, 22]],
  ['North east long block', [1002, 113], [1051, 33]],
  ['North east long end', [1128, 127], [1191, 60]],
  ['North east curve start', [1193, 150], [1264, 88]],
  ['North east curve 1', [1235, 175], [1300, 117]],
  ['North east curve 2', [1286, 221], [1354, 163]],
  ['East curve north', [1319, 268], [1395, 208]],
  ['East curve upper', [1345, 315], [1421, 272]],
  ['East curve upper-middle', [1357, 371], [1440, 344]],
  ['East straight', [1359, 430], [1449, 418]],
  ['East curve lower-middle', [1352, 492], [1443, 489]],
  ['Southeast upper cut', [1329, 550], [1420, 563]],
  ['Southeast lower cut', [1284, 641], [1370, 628]],
  ['Southeast curve 1', [1255, 674], [1325, 690]],
  ['Southeast curve 2', [1206, 705], [1280, 741]],
  ['Southeast curve 3', [1155, 726], [1216, 781]],
  ['South curve end', [1107, 742], [1142, 814]],
  ['South east long block', [1003, 750], [1018, 883]],
  ['South east central block', [912, 751], [930, 883]],
  ['South central east recess', [840, 750], [833, 883]],
  ['South central west recess', [773, 750], [805, 883]],
  ['South west central block', [691, 753], [701, 883]],
  ['South west long block', [599, 753], [618, 886]],
  ['Southwest curve start', [468, 747], [516, 835]],
  ['Southwest curve 1', [422, 736], [452, 807]],
  ['Southwest curve 2', [380, 714], [403, 792]],
  ['Southwest curve 3', [326, 678], [337, 760]],
  ['Southwest upper cut', [265, 614], [269, 644]],
  ['West south of straight', [242, 572], [232, 593]],
  ['West lower curve', [221, 514], [204, 520]],
  ['West straight', [213, 467], [182, 461]],
  ['West upper curve', [215, 423], [181, 414]],
  ['West north of straight', [232, 355], [194, 335]],
  ['Northwest lower bend', [248, 299], [224, 280]],
  ['Northwest outer bend', [276, 255], [253, 244]],
  ['Northwest curve 3', [311, 215], [286, 195]],
  ['Northwest curve 2', [357, 180], [333, 142]],
  ['Northwest curve 1', [404, 154], [381, 108]],
  ['Northwest curve end', [469, 128], [436, 77]],
  ['Northwest long block', [566, 113], [542, 46]],
  ['Northwest long inner block', [615, 112], [615, 21]],
  ['North central west cheek', [681, 112], [694, 22]],
];

const flat = ([x,,z]) => [x,z];
const xyz = ([x,z],y) => [x,y,z];
const between = (a,b,t) => a.map((value,i) => value + (b[i] - value) * t);
const minus = (a,b) => a.map((value,i) => value - b[i]);
const cross = ([x,z],[u,v]) => x*v-z*u;
const normalize = ([x,z]) => { const length=Math.hypot(x,z); return [x/length,z/length]; };
const pitchCenter = stadium.pitchBasis.center;
const east = normalize(stadium.pitchBasis.east);
const south = normalize(stadium.pitchBasis.south);
const fromLocal = ([x,z],u,v) => [x+u*east[0]+v*south[0],z+u*east[1]+v*south[1]];
const oval = ([x,y],halfStraight,rx,rz) =>
  [1,-1].flatMap(sign=>Array.from({length:33},(_,i)=>{
    const angle=(i/32-.5)*Math.PI;
    return [x+sign*(halfStraight+rx*Math.cos(angle)),y+sign*rz*Math.sin(angle)];
  }));

function fitRay(point,outline) {
  const ray=minus(point,pitchCenter);
  for (let i=0;i<outline.length;i++) {
    const origin=outline[i];
    const edge=minus(outline[(i+1)%outline.length],origin);
    const relative=minus(origin,pitchCenter);
    const divisor=cross(ray,edge);
    if (Math.abs(divisor)<1e-8) continue;
    const t=cross(relative,edge)/divisor;
    const u=cross(relative,ray)/divisor;
    if (t>0&&u>=-1e-8&&u<=1+1e-8) return between(pitchCenter,point,t);
  }
  throw Error('A5 stand ray does not reach the campus rim');
}

export function registeredStandControls(outline) {
  return standControls.map(([name,innerPx,outerPx])=>{
    const outer=fitRay(flat(a5ToWorld(outerPx)),outline);
    const rawInner=flat(a5ToWorld(innerPx));
    const innerLimit=fitRay(rawInner,outline);
    const radialRatio=Math.hypot(...minus(rawInner,pitchCenter))/Math.hypot(...minus(innerLimit,pitchCenter));
    const inner=radialRatio>.89 ? between(pitchCenter,innerLimit,.89) : rawInner;
    return {name,inner,outer,innerPx,outerPx};
  });
}

function sampleSpan(a,b,start,end) {
  const pieces=Math.max(1,Math.ceil(Math.hypot(...minus(b.outerPx,a.outerPx))*(end-start)/28));
  return Array.from({length:pieces+1},(_,i)=>{
    const t=start+(end-start)*i/pieces;
    return [between(a.inner,b.inner,t),between(a.outer,b.outer,t)];
  });
}

function sweptStrip(Geometry,name,track,profile,extras={}) {
  const geo=new Geometry();
  const position=([a,b],[t,y])=>xyz(between(a,b,t),y);
  for (let k=0;k<profile.length;k++) {
    const a=profile[k],b=profile[(k+1)%profile.length];
    for (let i=0;i<track.length-1;i++) {
      const first=track[i],next=track[i+1];
      geo.quad(b[2],position(first,a),position(next,a),position(next,b),position(first,b));
    }
  }
  const points=profile.map(([t,y])=>new THREE.Vector2(t,y));
  const endTriangles=THREE.ShapeUtils.triangulateShape(points,[]);
  for (const [index,adjacent] of [[0,1],[track.length-1,track.length-2]]) {
    const end=track[index];
    const tangent=minus(end[0],track[adjacent][0]);
    for (const indices of endTriangles) {
      const [a,b,c]=indices.map(i=>position(end,profile[i]));
      const u=minus(b,a),v=minus(c,a);
      const direction=tangent[0]*(u[1]*v[2]-u[2]*v[1])+tangent[1]*(u[0]*v[1]-u[1]*v[0]);
      geo.triangle('stadiumWall',a,...(direction>0?[b,c]:[c,b]));
    }
  }
  const mesh=geo.mesh(name,{closed:true});
  Object.assign(mesh.userData,extras);
  return mesh;
}

function stepProfile(from,to,startHeight,endHeight,count,tread,riser,{base=.104,cap='stadiumRim',alternate=tread}={}) {
  const profile=[[from,base,'stadiumWall']];
  for (let index=0;index<count;index++) {
    const left=from+(to-from)*index/count;
    const progress=index/(count-1);
    const height=startHeight+(endHeight-startHeight)*(progress-.035*progress*(1-progress));
    const right=index===count-1 ? to : from+(to-from)*(index+1)/count;
    const surface=index===count-1 ? cap : index%2===0 ? tread : alternate;
    profile.push([left,height,riser],[right,height,surface]);
  }
  profile.push([to,base,'stadiumWall']);
  return profile;
}

function solidPolygon(Geometry,name,outline,bottom,top,side,face,extras={}) {
  const geo=new Geometry();
  geo.solid(outline,bottom,top,side,face);
  const mesh=geo.mesh(name,{closed:true,shadow:extras.shadow!==false});
  Object.assign(mesh.userData,extras);
  return mesh;
}

function xzQuad(center,depth,width) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>fromLocal(center,u*depth/2,v*width/2));
}

function turfAndTrack(Geometry,outline,field,stroke) {
  const group=new THREE.Group();
  group.name='Stadium 36 · playing field and circulation apron';
  group.add(solidPolygon(Geometry,'Stadium apron aggregate',outline,.035,.112,'stadiumWall','concourse',
    {source:'Campus editable trace and A5 aerial apron silhouette',shadow:false}));
  const turf=new Geometry();
  turf.cap('pitch',[field],floorY,true);
  stroke(turf,field,.035,floorY+.003,'pitchLine',true);
  group.add(turf.mesh('Stadium 36 · illustrated pitch and touchline',{shadow:false}));

  const track=new Geometry();
  const lane=t=>oval([819,446],225,176+55*t,196+54*t).map(point=>flat(a5ToWorld(point)));
  track.cap('trackSurface',[lane(1),lane(0)],.122,true);
  for (let line=0;line<=6;line++) stroke(track,lane(line/6),line===0||line===6?.021:.014,.125,'trackLine',true);
  group.add(track.mesh('Athletics oval · A5 lane pattern',{shadow:false}));
  return group;
}

function tiers(Geometry,outline,topY) {
  const group=new THREE.Group();
  group.name='Stadium 36 · permanent seating banks and apertures';
  const controls=registeredStandControls(outline);
  const upperTier=new Set([1,2,3,19,20,22,23,24,41,42,43]);
  const open=new Set([0,13,21,29]);
  for (const [index,a] of controls.entries()) {
    if (open.has(index)) continue;
    const b=controls[(index+1)%controls.length];
    const width=Math.hypot(...minus(b.inner,a.inner));
    const boundary=Math.min(.18,.064/width);
    const source={source:'A5 aerial · pitch-registered radial seam',controlsPx:[a.innerPx,a.outerPx,b.innerPx,b.outerPx]};
    const track=sampleSpan(a,b,boundary,1-boundary);
    const raised=upperTier.has(index);
    group.add(sweptStrip(Geometry,'Lower stand · '+a.name,track,
      stepProfile(0,raised?.74:1,topY*.16,topY*(raised?.73:1),index===1||index===43?8:11,
        'seatTread','seats',{alternate:'seatTreadAlternate'}),
      source));
    if (raised) {
      group.add(sweptStrip(Geometry,'Upper stand · '+a.name,track,
        stepProfile(.765,1,topY*.76,topY,4,'seatTread','seats',{alternate:'seatTreadAlternate'}),source));
    }
    if (open.has((index+1)%controls.length)) continue;
    const c=controls[(index+2)%controls.length];
    const endBoundary=Math.min(.18,.064/Math.hypot(...minus(c.inner,b.inner)));
    const aisleTrack=[
      sampleSpan(a,b,1-boundary,1)[0],
      [b.inner,b.outer],
      sampleSpan(b,c,0,endBoundary).at(-1),
    ];
    group.add(sweptStrip(Geometry,'Radial steps · '+b.name,aisleTrack,
      stepProfile(.005,.995,topY*.11,topY*.92,16,'aisleStep','aisleRiser',{cap:'upperWalk'}),source));
  }
  for (const index of [0,21]) {
    const track=sampleSpan(controls[index],controls[index+1],.07,.93);
    const north=index===0;
    group.add(sweptStrip(Geometry,north?'North central broad staircase':'South recessed landing and outer steps',track,
      stepProfile(north?.07:.48,north?.86:.97,topY*(north?.13:.26),topY*(north?.94:.91),north?13:9,
        'aisleStep','aisleRiser',{cap:'upperWalk'}),
      {source:'A5 aerial · visible central recess and tread texture',schematic:true}));
  }
  const portal=sampleSpan(controls[13],controls[14],.17,.83);
  group.add(sweptStrip(Geometry,'Southeast aperture · schematic sloping apron',portal,
    [[.04,.033,'stadiumWall'],[.04,.125,'stadiumWall'],[1,.113,'upperWalk'],[1,.033,'stadiumWall']],
    {source:'A5 southeast opening and V5 diagonal passage',schematic:true}));
  return group;
}

function thresholds(Geometry,group) {
  const {anchors}=stadium;
  for (const [anchor,width,inner] of [
    [anchors.interiorEntrance,.63,true],[anchors.outerEntrance,.89,false],
  ]) {
    const point=flat(anchor.point);
    const name=inner?'Field-level student entrance':'Separate southeast threshold';
    const source={schematic:true,source:anchor.source};
    const direction=inner?south:normalize(minus(flat(anchors.outerEntrance.point),flat(anchors.outerEntryArrow.point)));
    const crosswise=inner?south:[-direction[1],direction[0]];
    for (const end of [-1,1]) {
      const pier=between(point,[point[0]+crosswise[0],point[1]+crosswise[1]],end*width/2);
      group.add(solidPolygon(Geometry,name+(end===-1?' · left pier':' · right pier'),
        xzQuad(pier,.068,.068),floorY,.65,'threshold','stadiumRim',source));
    }
    const box=[[.04,-1],[.04,1],[-.04,1],[-.04,-1]].map(([u,v])=>
      [point[0]+u*crosswise[1]+v*(width+.075)/2*crosswise[0],
        point[1]-u*crosswise[0]+v*(width+.075)/2*crosswise[1]]);
    group.add(solidPolygon(Geometry,name+' · header',box,.65,.73,'threshold','stadiumRim',source));
  }
}

function arch(Geometry,group) {
  const pivot=flat(stadium.anchors.northArch.point),centerY=floorY+.54;
  const thickness=.10;
  const loops=[.51,.39].map(radius=>[
    [-radius,floorY],
    ...Array.from({length:13},(_,i)=>{
      const theta=Math.PI*(1-i/12);
      return [radius*Math.cos(theta),centerY+radius*Math.sin(theta)];
    }),
    [radius,floorY],
  ]);
  const section=[...loops[0],...loops[1].reverse()];
  const faces=THREE.ShapeUtils.triangulateShape(section.map(point=>new THREE.Vector2(...point)),[]);
  const geo=new Geometry();
  const position=([v,y],d)=>xyz(fromLocal(pivot,d,v),y);
  for (const [i,j,k] of faces) {
    const tri=[section[i],section[j],section[k]];
    if (cross(minus(tri[1],tri[0]),minus(tri[2],tri[0]))>0) tri.reverse();
    geo.triangle('processionArch',...tri.map(p=>position(p,thickness)));
    geo.triangle('processionArch',...tri.reverse().map(p=>position(p,-thickness)));
  }
  for (const [i,p] of section.entries()) {
    const q=section[(i+1)%section.length];
    geo.quad('processionArch',position(q,-thickness),position(q,thickness),position(p,thickness),position(p,-thickness));
  }
  const node=geo.mesh('North procession arch · schematic form',{closed:true});
  Object.assign(node.userData,{schematic:true,source:stadium.anchors.northArch.source});
  group.add(node);
}

function stage(Geometry) {
  const group=new THREE.Group();
  group.name='Stadium 36 · west ceremony stage and displays';
  const source={source:'S V5 stage outline and A2 front composition',schematicHeight:true};
  group.add(solidPolygon(Geometry,'Stage platform · V5 outer outline',stadium.stageOutline.map(flat),
    floorY,stageY,'stageBase','stageDeck',source));
  // The CAD establishes the front edge. The field connection and step count
  // are illustrative. The stage board is preserved as a separate object.
  const stairs=[1293,1163].map(y=>[flat(v5ToWorld([1029,y])),flat(v5ToWorld([980,y]))]);
  group.add(sweptStrip(Geometry,'Stage front stair concept',stairs,
    stepProfile(0,1,.188,stageY-.007,5,'stageDeck','stageBase',{base:floorY,cap:'stageEdge'}),
    {...source,schematic:true}));
  const center=flat(v5ToWorld([772,1228]));
  const make=(label,u,v,depth,width,bottom,top,edge,face=edge)=>
    group.add(solidPolygon(Geometry,label,xzQuad(fromLocal(center,u,v),depth,width),bottom,top,edge,face,source));
  const screen=(name,v,width,tall,face)=>{
    const base=stageY+.085;
    make(name+' · housing',0,v,.10,width+.074,base,base+tall+.075,'screenCase');
    make(name+' · surround',.053,v,.015,width+.035,base+.026,base+tall+.049,'stageEdge');
    make(name+' · panel',.065,v,.014,width,base+.038,base+tall+.037,face);
  };
  const centerWidth=1.17,flank=.73,offset=(centerWidth+flank)/2+.15;
  screen('Central panorama',0,centerWidth,.69,'screenFace');
  screen('North flank display',-offset,flank,.62,'screenFlank');
  screen('South flank display',offset,flank,.62,'screenFlank');
  for (const side of [-1,1]) {
    make((side<0?'North':'South')+' stage wing',0,side*1.55,.15,.14,stageY,stageY+.96,'screenCase','stageEdge');
    make('Stage wing accent',.078,side*1.55,.014,.065,stageY+.11,stageY+.82,'screenMotif');
  }
  make('Stage overhead beam',0,0,.12,3.28,stageY+.935,stageY+.997,'screenCase','stageEdge');
  // Original geometric screen accents keep all three temporary displays legible.
  for (let band=0;band<3;band++) {
    const height=stageY+.30+band*.087;
    make('Panorama graphic accent',.074,-.025+band*.022,.008,.34-band*.073,height,height+.008,'screenMotif');
  }
  return group;
}

function chairs() {
  const group=new THREE.Group();
  group.name='Stadium 36 · historical V5 graphic chairs';
  const palette={
    CPG:'#945c68',CCH:'#bd8d56',CDB:'#9f815e',KBS:'#558eac',CCM:'#8aaba9',CEP:'#9e7180',
  };
  // Connected L profile avoids overlapping coplanar seat and back solids.
  const profile=[[-.014,0],[.051,0],[.051,.082],[.018,.082],[.018,.048],[-.014,.048]];
  const shape=new THREE.Shape(profile.map(([x,y])=>new THREE.Vector2(x,y)));
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.078,bevelEnabled:false,curveSegments:1});
  geometry.scale(1,1,.4);
  geometry.translate(0,0,-.0156);
  const pose=new THREE.Object3D();
  pose.rotation.y=-Math.atan2(east[1],east[0]);
  const materials=Object.fromEntries(Object.entries(palette).map(([college,color])=>
    [college,new THREE.MeshStandardMaterial({name:'V5 '+college+' chair',color,roughness:.83})]));
  for (const section of stadium.sections) {
    const records=stadium.seats.filter(seat=>seat.sectionId===section.id);
    if (!records.length) continue;
    const batch=new THREE.InstancedMesh(geometry,materials[section.college],records.length);
    batch.name='V5 seats · '+section.id;
    batch.userData={
      closedShell:true,source:section.source,authority:'practice-only',sectionId:section.id,
      seatIds:records.map(record=>record.id),
    };
    records.forEach(({point},index)=>{
      pose.position.fromArray(point);
      pose.updateMatrix();
      batch.setMatrixAt(index,pose.matrix);
    });
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    batch.receiveShadow=false;
    group.add(batch);
  }
  return group;
}

function fieldFixtures(Geometry,stroke) {
  const group=new THREE.Group();
  group.name='Stadium 36 · V5 field fixtures';
  const screens=new Geometry();
  for (const y of [725,1733]) {
    for (const x of [1522,1707,1892,2076,2261,2446]) {
      const center=flat(v5ToWorld([x,y]));
      screens.solid(xzQuad(center,.27,.06),floorY+.18,floorY+.424,'screenCase','screenFace');
      screens.solid(xzQuad(center,.037,.037),floorY,floorY+.179,'threshold','stageEdge');
    }
  }
  const fixtureScreens=screens.mesh('Perimeter support screens · 12 V5 diagram marks',{closed:true,shadow:false});
  fixtureScreens.userData.source='S V5 north and south perimeter marks';
  group.add(fixtureScreens);
  const pads=new Geometry();
  for (const [name,points] of [
    ['VIP 75',[[1134,1034],[1214,1081],[1214,1357],[1134,1410]]],
    ['Guest 300',[[1126,1554],[1319,1313],[1443,1418],[1427,1640],[1322,1719]]],
  ]) {
    const boundary=points.map(point=>flat(v5ToWorld(point)));
    stroke(pads,boundary,.022,floorY+.004,'pitchLine',true);
    group.userData[name]='V5 marked area only; distinct from searchable graduate chairs';
  }
  group.add(pads.mesh('Official and guest seating blocks · V5 approximate boundaries',{shadow:false}));
  arch(Geometry,group);
  thresholds(Geometry,group);
  return group;
}

export function createStadiumGeometry({Geometry,outline,field,stroke,topY}) {
  const node=new THREE.Group();
  node.name='Stadium 36';
  node.add(turfAndTrack(Geometry,outline,field,stroke),tiers(Geometry,outline,topY),stage(Geometry),chairs(),
    fieldFixtures(Geometry,stroke));
  node.userData={
    source:'Illustrated campus trace, organizer A5 aerial, S V5 seating diagram, and A2 ceremony photograph',
    precision:'Illustrated registration. Stands, opening geometry and stage access are schematic.',
  };
  return node;
}

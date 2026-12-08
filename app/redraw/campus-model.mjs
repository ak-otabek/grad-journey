import * as THREE from './assets/three.module.js';
import { createStadiumGeometry, stadiumColors } from './stadium-geometry.mjs';
import {
  boundary, buildings, ringRoadEdges, ringRoadMedian, streets, inkRoads, greens, lots, stadiumOutline,
  pitchOutline, roundabouts, treeRows, sportSurfaces, sportLines, siteLines, roofSigns,
} from './campus-trace.mjs';

const scale = 1 / 6;
const roofAxes = [
  [[654,248],[680,225],[754,255]],
  [[565,363],[592,337],[633,351]],
  [[845,423],[882,386],[931,405]],
  [[1147,420],[1176,367],[1232,376]],
  [[1215,399],[1240,420],[1271,398]],
];
const estimates = roofAxes.map(([a,b,c]) => {
  const first = [b[0]-a[0],b[1]-a[1]], second = [c[0]-b[0],c[1]-b[1]];
  return -(first[1]*second[1])/(first[0]*second[0]);
}).sort((a,b)=>a-b);

export const cameraFit = {
  type: 'orthographic', nativeSize: [4032,3024], traceSize: [1344,1008],
  elevation: Math.asin(Math.sqrt(estimates[2])),
  principalPoint: [672,504], worldUnitsPerTracePixel: scale, roofAxes,
  orthogonalAxisEstimates: estimates,
};
const sin = Math.sin(cameraFit.elevation);
const cos = Math.cos(cameraFit.elevation);
export const rise = height => height * scale / cos;

export function lift([x,y], height=0) {
  return [(x-672)*scale,height,((y-504)*scale+height*cos)/sin];
}
export function projectReference([x,y,z]) {
  return [672+x/scale,504+(z*sin-y*cos)/scale];
}
export function referenceCamera() {
  const {traceSize:[w,h]}=cameraFit;
  const camera = new THREE.OrthographicCamera(-w*scale/2,w*scale/2,h*scale/2,-h*scale/2,.1,1500);
  camera.position.set(0, sin*420, cos*420);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  return camera;
}

const colors = {
  academic:'#163c3f', blue:'#337c98', garage:'#39849d', green:'#24704f',
  gold:'#c38b3b', neutral:'#b9c4c4', purple:'#565c96', red:'#b94d56', bridge:'#84978c',
  academicWall:'#a8b8bb', blueWall:'#a6b4b7', garageWall:'#a2b2b6', greenWall:'#b0b9b3',
  goldWall:'#b9b6a8', neutralWall:'#9dadae', purpleWall:'#a7b3b9', redWall:'#aeb6b5', bridgeWall:'#9aa294',
  plinth:'#9daa9a', site:'#c9d6d6', lawn:'#7caa78', street:'#b2c1c4', curb:'#e1e6db',
  ring:'#c9a574', ringCurb:'#e6cca3', ringside:'#745f46', lot:'#b0c1c4', stripe:'#e0e5d9',
  inkStreet:'#b8c8c9', inkEdge:'#4b6263', inkStripe:'#354b44',
  court:'#80a67e', courtLine:'#c5d6bb', stone:'#b4a287', cap:'#dacea9', capShade:'#c2ac89',
  stadiumWall:'#7f979f', stadiumRim:'#bacbcd', seats:'#354e56', seatTread:'#899fa4',
  track:'#5f895e', pitch:'#6e9a65', pitchStripe:'#8aa879', pitchLine:'#bad3a6',
  window:'#3b5a61', recess:'#5c716a', sill:'#d3d0b6',
  signFace:'#edf4e8', signInk:'#193e44', roofInk:'#23454c', fountain:'#dcefe8',
  foliage:'#668967', foliageLight:'#80a078', bark:'#8a8070', water:'#99b6b3',
  ...stadiumColors,
};
const materials = Object.fromEntries(Object.entries(colors).map(([name,color])=>[name,
  new THREE.MeshStandardMaterial({name,color,roughness:.86,metalness:0})]));
for(const name of ['screenFace','screenFlank','screenMotif']){
  materials[name].emissive.copy(materials[name].color);
  materials[name].emissiveIntensity=.35;
}
function signed(loop) {
  return loop.reduce((area,p,i)=>{const q=loop[(i+1)%loop.length];return area+p[0]*q[1]-q[0]*p[1];},0);
}
function order(loop, positive) {
  return (signed(loop)>0)===positive ? loop : [...loop].reverse();
}
const v2 = p => new THREE.Vector2(...p);
const ground = p => {const [x,,z]=lift(p);return [x,z];};
const planAt = (points,height) => points.map(p=>{const [x,,z]=lift(p,height);return [x,z];});
const xyz = (p,y) => [p[0],y,p[1]];
const mix = (a,b,t)=>[THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t)];
const centroid = loop => loop.reduce((c,p)=>[c[0]+p[0]/loop.length,c[1]+p[1]/loop.length],[0,0]);
const closeEdges = loop => loop.map((a,i)=>[a,loop[(i+1)%loop.length]]);
function inside([u,v],poly){
  let result=false;
  for(const [[x,y],[X,Y]] of closeEdges(poly)){
    if((y>v)!==(Y>v) && u < (X-x)*(v-y)/(Y-y)+x) result=!result;
  }
  return result;
}

class Geometry {
  constructor(){this.faces=new Map();}
  triangle(material,a,b,c){
    if(!this.faces.has(material))this.faces.set(material,[]);
    this.faces.get(material).push(...a,...b,...c);
  }
  quad(material,a,b,c,d){
    this.triangle(material,a,b,c);
    this.triangle(material,a,c,d);
  }
  cap(material,loops,y,up){
    // Flattened font contours may repeat their first point. Remove it before
    // building the vertex array, since Earcut removes that duplicate as well.
    loops=loops.map(loop=>{
      const clean=loop.filter((p,i)=>!i||Math.hypot(p[0]-loop[i-1][0],p[1]-loop[i-1][1])>1e-8);
      if(clean.length>2&&Math.hypot(clean[0][0]-clean.at(-1)[0],clean[0][1]-clean.at(-1)[1])<1e-8)clean.pop();
      return clean;
    });
    const [outline,...holes]=loops;
    const vertices=loops.flat();
    for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(outline.map(v2),holes.map(h=>h.map(v2)))){
      const tri=[vertices[i],vertices[j],vertices[k]];
      if ((signed(tri)<0)!==up) tri.reverse();
      this.triangle(material,...tri.map(p=>xyz(p,y)));
    }
  }
  walls(material,lower,low,upper,high){
    for(let i=0;i<lower.length;i++){
      const j=(i+1)%lower.length;
      this.quad(material,xyz(lower[i],low),xyz(upper[i],high),xyz(upper[j],high),xyz(lower[j],low));
    }
  }
  solid(outline,bottom,top,wall,roof,holes=[]){
    const loops=[order(outline,true),...holes.map(h=>order(h,false))];
    this.cap(roof,loops,top,true);
    this.cap(wall,loops,bottom,false);
    for(const loop of loops)this.walls(wall,loop,bottom,loop,top);
  }
  mesh(name,{closed=false,shadow=true}={}){
    const positions=[],mats=[];
    const geometry=new THREE.BufferGeometry();
    for(const [key,buffer] of this.faces){
      geometry.addGroup(positions.length/3,buffer.length/3,mats.length);
      for(const value of buffer)positions.push(value);
      mats.push(materials[key]);
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,mats);
    mesh.name=name;
    mesh.userData.closedShell=closed;
    mesh.castShadow=shadow;
    mesh.receiveShadow=true;
    return mesh;
  }
}

function smooth(loop,closed,count){
  const curve=new THREE.CatmullRomCurve3(loop.map(p=>new THREE.Vector3(p[0],0,p[1])),closed,'centripetal');
  const samples=curve.getPoints(count).map(v=>[v.x,v.z]);
  if(closed)samples.pop();
  return samples;
}
function circle(center, rx, rz=rx, sides=24){
  return Array.from({length:sides},(_,i)=>[center[0]+rx*Math.cos(i*2*Math.PI/sides),center[1]+rz*Math.sin(i*2*Math.PI/sides)]);
}
function offsetPath(path,width,closed){
  return path.map((p,i)=>{
    const prev=path[i-1]??(closed?path.at(-1):p), next=path[i+1]??(closed?path[0]:p);
    const tangent = v2(next).sub(v2(prev)).normalize();
    return [p[0]-tangent.y*width,p[1]+tangent.x*width];
  });
}
function stroke(geo,path,width,y,material,closed=false){
  if(path.length>2&&Math.hypot(path[0][0]-path.at(-1)[0],path[0][1]-path.at(-1)[1])<1e-7){path=path.slice(0,-1);closed=true;}
  const left=offsetPath(path,width/2,closed),right=offsetPath(path,-width/2,closed);
  for(let i=0;i<path.length-(closed?0:1);i++){
    const j=(i+1)%path.length;
    geo.quad(material,xyz(left[i],y),xyz(left[j],y),xyz(right[j],y),xyz(right[i],y));
  }
}

export function createCampusModel() {
  const root=new THREE.Group(); root.name='KFUPM Graduate Journey | campus';
  const landscape=new THREE.Group();landscape.name='Ground, circulation and sports grounds';
  const architecture=new THREE.Group();architecture.name='Individual campus buildings';
  root.add(landscape,architecture);
  const staged=[], verification=new Map();

  const land=new Geometry();
  land.solid(boundary.map(ground),-.95,0,'plinth','site');
  landscape.add(land.mesh('Campus plinth',{closed:true,shadow:false}));
  verification.set('Campus boundary',boundary.map(ground).map(p=>xyz(p,0)));
  const gardens=new Geometry();
  for(const patch of greens) gardens.cap('lawn',[patch.map(ground)],.018,true);
  gardens.cap('water',[[[450,484],[458,473],[469,466],[480,463],[488,455],[506,454],[506,465],[492,476],[486,484],[461,491]].map(ground)],.026,true);
  landscape.add(gardens.mesh('Lawns and academic fountain',{shadow:false}));

  const roadbeds=new Geometry(), curbs=new Geometry(), markings=new Geometry();
  const roadHeight=.12;
  const [outer,inner]=ringRoadEdges.map(edge=>planAt(edge,roadHeight));
  const outlines=[outer,inner].sort((a,b)=>Math.abs(signed(b))-Math.abs(signed(a)));
  for(const [id,[width,trace]] of streets.entries()){
    const road = smooth(trace.map(ground),false,Math.max(8,trace.length*5)), w=width*scale*.72;
    const y=.04+id*.00011;
    stroke(curbs,road,w+.34,y,'curb');
    stroke(roadbeds,road,w,y+.018,'street');
  }
  for(const [id,road] of inkRoads.entries()){
    const y=.075+id*.00019, plan=planAt(road.points,y);
    const surface=new Geometry();
    surface.cap('inkStreet',[plan],y,true);
    stroke(surface,plan,.105,y+.005,'inkEdge',true);
    landscape.add(surface.mesh(road.name+' · ink outline',{shadow:false}));
    verification.set(road.name,plan.map(p=>xyz(p,y)));
  }
  for(const trail of [[[246,684],[350,758]],[[306,655],[405,715]]]){
    stroke(curbs,trail.map(ground),.46,.041,'curb');
  }
  const mainRoad=new Geometry();
  mainRoad.solid(outlines[0],.07,roadHeight,'ringCurb','ring',[outlines[1]]);
  landscape.add(curbs.mesh('Street curbs',{shadow:false}),roadbeds.mesh('Street network',{shadow:false}),mainRoad.mesh('Academic Belt ring road',{closed:true,shadow:false}));
  stroke(markings,planAt(ringRoadMedian,roadHeight),.068,roadHeight+.009,'ringside',true);
  verification.set('Academic Belt inner curb',outlines[1].map(p=>xyz(p,roadHeight)));
  verification.set('Academic Belt outer curb',outlines[0].map(p=>xyz(p,roadHeight)));

  const siteInk=new Geometry();
  for(const {points,data} of siteLines){
    const y=.146,plan=planAt(points,y),width=Number(data['data-width'])*scale;
    if(data['data-material']!=='curb')stroke(siteInk,plan,width+.16,y-.002,'curb');
    stroke(siteInk,plan,width,y,data['data-material']);
  }
  landscape.add(siteInk.mesh('Photo traced kerbs, islands and garden paths',{shadow:false}));
  const beltInk=new Geometry();
  for(const outline of ringRoadEdges)stroke(beltInk,planAt(outline,.141),.068,.141,'ringside',true);
  landscape.add(beltInk.mesh('Academic Belt edge ink',{shadow:false}));
  const islands=new Geometry();
  for(const [x,y,r] of roundabouts){
    const center=ground([x,y]);
    const size=r*scale;
    const perimeter=circle(center,size,.89*size,40);
    islands.cap('street',[perimeter],.09,true);
    const green=circle(center,size*.37,size*.32,30);
    islands.solid(green,.091,.14,'curb','lawn');
    stroke(markings,perimeter,.12,.097,'curb',true);
    if(x===1097) verification.set('Housing roundabout',perimeter.map(p=>xyz(p,.09)));
  }
  landscape.add(islands.mesh('Roundabouts and plazas',{shadow:false}));

  for(const lot of lots){
    const geometry=new Geometry(), stripes=new Geometry();
    const y=.096,markY=.112,plan=planAt(lot.outline,y);
    if(lot.layout!=='island'){
      geometry.solid(plan,.078,y,'inkEdge','lot');
      stroke(stripes,planAt(lot.outline,markY),.16,markY,'curb',true);
      stroke(stripes,planAt(lot.outline,markY+.003),.068,markY+.003,'inkEdge',true);
      landscape.add(geometry.mesh(lot.name,{closed:true,shadow:false}));
    }
    for(const {points,data} of lot.marks){
      const plan=planAt(points,markY+.007);
      const width=Number(data['data-width']??.42)*scale;
      if(data['data-role']==='island') stroke(stripes,plan,width+.13,markY+.006,'curb');
      stroke(stripes,plan,width,markY+.007,'inkStripe');
    }
    landscape.add(stripes.mesh(lot.name+' · reconstructed SVG markings',{shadow:false}));
    verification.set(lot.name,plan.map(p=>xyz(p,y)));
  }
  const sportMarks=new Geometry();
  for(const feature of sportSurfaces){
    const court=new Geometry();
    court.solid(planAt(feature.points,.083),.064,.083,'inkEdge',feature.data['data-material']);
    landscape.add(court.mesh(feature.name,{closed:true,shadow:false}));
    verification.set(feature.name,planAt(feature.points,.083).map(p=>xyz(p,.083)));
  }
  for(const feature of sportLines){
    stroke(sportMarks,planAt(feature.points,.093),Number(feature.data['data-width'])*scale,.093,feature.data['data-material']);
  }
  landscape.add(sportMarks.mesh('SVG soccer and court markings',{shadow:false}),markings.mesh('Road and roundabout markings',{shadow:false}));
  ['3','2','1'].forEach((gate,i)=>{
    const entry=[[975,779],[757,214],[852,630]][i];
    const point=ground(entry);
    root.userData['Gate '+gate]=[point[0],0,point[1]];
  });

  for(const spec of buildings){
    const {name,height,family,roof,courtyards}=spec;
    const top=rise(height), bottom=family==='bridge'?top*.58:.032;
    const loops=[planAt(roof,top),...courtyards.map(h=>planAt(h,top))];
    const geo=new Geometry();
    geo.solid(loops[0],bottom,top,family+'Wall',family,loops.slice(1));
    const shell=geo.mesh(name+' shell',{closed:true});
    shell.userData={closedShell:true,sourceRoof:roof,sourceWallRise:height,courtyards:courtyards.length};
    const detail=new Geometry();
    for(const loop of loops)stroke(detail,loop,.045,top+.007,'roofInk',true);
    for(const sign of roofSigns.filter(sign=>sign.name===name)){
      const height=top+(sign.data['data-id'].startsWith('disc')?.018:.024);
      detail.cap(sign.data['data-material'],[order(planAt(sign.points,height),true),...sign.holes.map(h=>order(planAt(h,height),false))],height,true);
    }
    for(const [i,loop] of loops.entries()) facade(detail,order(loop,i===0),bottom,top,family);
    const label=/^\d/.test(name)?'Building '+name:name;
    const group=stageObject(architecture,label,[shell,detail.mesh(name+' façade',{shadow:false})],centroid(loops[0]),staged);
    group.userData={kind:'building',sourceWallRise:height,courtyards:courtyards.length};
    verification.set(label,loops[0].map(p=>xyz(p,top)));
  }

  addTower(architecture,staged,verification);
  addStadium(architecture,staged,verification);
  landscape.add(trees());
  const jets=new Geometry();
  for(const [i,p] of [[457,486],[464,480],[471,473],[480,470],[489,463],[499,460]].entries()){
    const c=ground(p),radius=.055,y=.45+(i%3)*.18;
    jets.solid(circle(c,radius,radius,8),.028,y,'fountain','fountain');
  }
  landscape.add(jets.mesh('Academic fountain jets',{closed:true}));
  return {
    root, staged, verification,
    anchors:{stadium:lift([859,748],.33),gate:lift([981,781],.16),parking:lift([765,810],.16),
      tower:lift([518,425],rise(53)),housing:lift([971,367],rise(8))},
    stadiumTarget:new THREE.Vector3(...lift([858,753],.25)),
  };
}

function stageObject(parent,name,meshes,center,staged){
  const group=new THREE.Group();
  group.name=name;
  group.position.set(center[0],0,center[1]);
  for(const mesh of meshes){
    mesh.geometry.translate(-center[0],0,-center[1]);
    group.add(mesh);
  }
  parent.add(group);
  staged.push(group);
  return group;
}

function facade(geo,loop,bottom,top,family){
  const height=top-bottom;
  if(height<.6)return;
  const isGarage=family==='garage';
  for(const [a,b] of closeEdges(loop)){
    const ab=v2(b).sub(v2(a)), length=ab.length();
    if(length<1.8)continue;
    const offset=new THREE.Vector2(ab.y,-ab.x).normalize().multiplyScalar(.016);
    const slots=Math.max(1,Math.floor(length/(isGarage?1.18:1.05)));
    const rows=height>2.0?3:height>1.15?2:1;
    for(let row=0;row<rows;row++) for(let col=0;col<slots;col++){
      const start=(col+(isGarage?.11:.25))/slots, end=(col+(isGarage?.89:.70))/slots;
      const left=v2(mix(a,b,start)).add(offset).toArray(), right=v2(mix(a,b,end)).add(offset).toArray();
      const base=bottom+height*(.25+row*.58/rows), head=base+height*(isGarage?.34:.31)/rows;
      geo.quad(isGarage?'recess':'window',xyz(left,base),xyz(left,head),xyz(right,head),xyz(right,base));
    }
  }
}

function addTower(parent,staged,verification){
  const capHeight=rise(53);
  const roof=[[505.5,422],[513,418.5],[522,418.5],[529.8,424],[529.8,431.8],[521.4,436.7],[512.4,436.7],[505.5,431.6]];
  const top=order(planAt(roof,capHeight),true);
  const c=centroid(top), size=top.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1]));
  const shape=factor=>top.map((p,i)=>mix(c,p,factor+(size[i]-.95)*.06));
  const levels=[[0,.61,'stone'],[rise(3),.63,'stone'],[rise(30),.61,'stone'],[rise(34),.67,'capShade'],[rise(41),.79,'capShade'],[rise(48),.92,'capShade'],[capHeight,1,'capShade']];
  const geo=new Geometry();
  geo.cap('stone',[shape(levels[0][1])],0,false);
  for(let i=1;i<levels.length;i++){
    const [y,r,mat]=levels[i], [prev,pr]=levels[i-1];
    geo.walls(mat,shape(pr),prev,shape(r),y);
  }
  geo.cap('cap',[shape(1)],capHeight,true);
  stageObject(parent,'Water tower',[geo.mesh('Water tower shaft and tank',{closed:true})],c,staged);
  verification.set('Water tower',shape(1).map(p=>xyz(p,capHeight)));
}

function addStadium(parent,staged,verification){
  const topY=rise(10);
  const rim=order(smooth(planAt(stadiumOutline,topY),true,104),true);
  const c=centroid(rim);
  const field=planAt(pitchOutline,.132);
  const stadium=createStadiumGeometry({Geometry,outline:rim,field,stroke,topY});
  const stagedStadium=stageObject(parent,'Stadium 36 · campus placement',[],c,staged);
  stadium.position.set(-c[0],0,-c[1]);
  stagedStadium.add(stadium);
  verification.set('Stadium outer rim',rim.map(p=>xyz(p,topY)));
  verification.set('Stadium pitch',field.map(p=>xyz(p,.132)));
}

function trees(){
  const geo=new Geometry();
  const occupied=buildings.map(({roof,height,courtyards})=>[roof,...courtyards].map(loop=>planAt(loop,rise(height))));
  const site=boundary.map(ground);
  for(const [i,point] of treeRows.entries()){
    const c=ground(point), r=.37+(i%7)*.042, y=.48+(i%5)*.105;
    const clearance=circle(c,r+.18,r+.18,8);
    if(clearance.some(p=>!inside(p,site)||occupied.some(([footprint,...holes])=>inside(p,footprint)&&!holes.some(h=>inside(p,h)))))continue;
    geo.solid(circle(c,r*.14,r*.14,6),.03,y,'bark','bark');
    const low=order(circle(c,r*.68,r*.66,8),true), mid=order(circle(c,r,r*.93,8),true), upper=order(circle(c,r*.48,r*.43,8),true);
    geo.cap('foliage',[low],y*.72,false);
    geo.walls('foliage',low,y*.72,mid,y*1.13);
    geo.walls('foliageLight',mid,y*1.13,upper,y*1.60);
    geo.cap('foliageLight',[upper],y*1.60,true);
  }
  return geo.mesh('Campus planting');
}

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] ?? 'app');
const load = file => import(pathToFileURL(path.join(root,file)).href);
const THREE = await load('assets/three.module.js');
const {makeStops,sampleRail} = await load('rail.mjs');
const {buildApproach} = await load('approach.mjs');
const {buildBowl} = await load('bowl.mjs');
const {registerRedraw} = await load('register-redraw.mjs');
const {scrollOffsets} = await load('travel.mjs');
const profiles=JSON.parse(fs.readFileSync(path.join(root,'assets/graduate-fixtures.json'),'utf8'));
const scene=new THREE.Group(); scene.add(buildApproach(THREE),buildBowl(THREE),registerRedraw(THREE)); scene.updateWorldMatrix(true,true);
const meshes=scene.getObjectsByProperty('isMesh',true).filter(m=>!(m.isInstancedMesh || m.userData.nonSolid || m.name.toLowerCase().includes('contact')));
const grouped=new Map();
const cell = 4;
const p = new THREE.Vector3(), nearest = new THREE.Vector3(), corners = Array.from({length:3},()=>new THREE.Vector3());
for(const mesh of meshes){
  const attribute=mesh.geometry.getAttribute('position');
  const indexes=mesh.geometry.index;
  for(let i=0,n=indexes?.count??attribute.count;i+2<n;i+=3){
    corners.forEach((point,j)=>point.fromBufferAttribute(attribute,indexes?indexes.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld));
    const box=new THREE.Box3().setFromPoints(corners);
    if(box.max.y < .9 || Math.max(box.max.x-box.min.x,box.max.z-box.min.z)>250) continue;
    const record={triangle:new THREE.Triangle(...corners.map(v=>v.clone())),name:mesh.name||mesh.material.name||mesh.parent.name};
    for(let x=Math.floor((box.min.x-.4)/cell);x<=Math.floor((box.max.x+.4)/cell);x++){
      for(let z=Math.floor((box.min.z-.4)/cell);z<=Math.floor((box.max.z+.4)/cell);z++){
        const key=x+':'+z;
        if(!grouped.has(key))grouped.set(key,[]);
        grouped.get(key).push(record);
      }
    }
  }
}
const report={sceneUnits:'Approximately metres',radius:.34,profiles:profiles.length,samples:0,maximumCameraY:{},distanceWarnings:{}};
for(const profile of profiles){
  const stops=makeStops(profile);
  for(let i=0;i<stops.length;i++){
    const name=stops[i].key+' → '+(stops[i+1]?.key??'End');
    const samples=stops[i+1]?80:0;
    for(let j=0;j<=samples;j++){
      const pose=sampleRail(stops,i+(samples?j/samples:0));
      if(pose.fade>.99)continue;
      p.set(...pose.eye);
      report.samples++;
      report.maximumCameraY[name]=Math.max(report.maximumCameraY[name]??0,p.y);
      const nearby=grouped.get(Math.floor(p.x/cell)+':'+Math.floor(p.z/cell))??[];
      for(const {triangle,name:mesh} of nearby){
        if(Math.max(triangle.a.y,triangle.b.y,triangle.c.y)<p.y-.34 || Math.min(triangle.a.y,triangle.b.y,triangle.c.y)>p.y+.34) continue;
        const distance=triangle.closestPointToPoint(p,nearest).distanceTo(p);
        if(distance<=.34){
          const bucket=report.distanceWarnings[name]??={distinctProfiles:[],samples:0,nearest:null,examples:[]};
          bucket.samples++;
          if(!bucket.distinctProfiles.includes(profile.graduate_id))bucket.distinctProfiles.push(profile.graduate_id);
          if(bucket.examples.length<5&&(!bucket.examples.length||Math.abs(j/samples-bucket.examples.at(-1).fraction)>.02))bucket.examples.push({fraction:j/samples,point:p.toArray(),mesh});
          if(!bucket.nearest||bucket.nearest.distance>distance)bucket.nearest={distance,mesh,point:p.toArray(),fraction:j/samples,profile:profile.graduate_id};
          break;
        }
      }
    }
  }
}
for(const value of Object.values(report.distanceWarnings))value.distinctProfiles=value.distinctProfiles.length;
const demoStops=makeStops(profiles[0]);
const gate=demoStops.findIndex(stop=>stop.key==='gate');
const desktop=scrollOffsets(demoStops),phone=scrollOffsets(demoStops,true);
report.gateScrollPixels={desktop:desktop[gate+1]-desktop[gate],phone:phone[gate+1]-phone[gate]};
console.log(JSON.stringify(report,null,2));

if(Object.keys(report.distanceWarnings).length)process.exitCode=1;

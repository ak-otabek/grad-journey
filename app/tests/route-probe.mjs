import * as THREE from '../assets/three.module.js';
import { buildApproach } from '../approach.mjs';
import { buildBowl } from '../bowl.mjs';
import { makeStops, sampleRail } from '../rail.mjs';
import { readFileSync } from 'node:fs';
import { geoToCampus,campusToGeo,campusContains,CAMPUS_POINTS,CAMPUS_ROUTE } from '../campus-geo.mjs';
import { scrollOffsets } from '../travel.mjs';
import assert from 'node:assert/strict';
const profiles=JSON.parse(readFileSync(new URL('../assets/graduate-fixtures.json',import.meta.url),'utf8'));
const profile=profiles[0];
const stops = makeStops(profile);
const gate = stops.findIndex(s=>s.key==='gate');
const aisle = stops.findIndex(s=>s.key==='aisle');
const desktop=scrollOffsets(stops),phone=scrollOffsets(stops,true);
const output={gate,aisle,stops:stops.length,stationCount:new Set(stops.map(s=>s.order)).size,
  gateScrollPixels:{desktop:desktop[gate+1]-desktop[gate],phone:phone[gate+1]-phone[gate]}};
const scene=new THREE.Group(); scene.add(buildApproach(THREE),buildBowl(THREE)); scene.updateWorldMatrix(true,true);
const ray=new THREE.Raycaster();
const meshes=scene.getObjectsByProperty('isMesh',true).filter(m=>!(m.isInstancedMesh || m.userData.nonSolid || m.name.includes('contact')));
const vec=p=>new THREE.Vector3(...p);
const clamp=x=>Math.max(0,Math.min(1,x));
function routeDistance([x,,z]){
  const p=new THREE.Vector3(x,0,z);
  return Math.min(...CAMPUS_ROUTE.slice(1).map((b,i)=>{
    const a=vec(CAMPUS_ROUTE[i]); a.y=0; const axis=vec(b).sub(a);axis.y=0;
    const proj=p.clone().sub(a).dot(axis)/axis.lengthSq();
    return a.addScaledVector(axis,clamp(proj)).distanceTo(p);
  }));
}
const all=[];
for(const portrait of [false,true]) {
 let maxOffset=0,maxStep=0,maxLookTurn=0;
 let previous=sampleRail(stops,gate,portrait);
 let previousFace=vec(previous.look).sub(vec(previous.eye)).normalize();
 const hits=[];
 for(let i=0;i<=110;i++){
   const p=sampleRail(stops,gate+i/110,portrait);
   const {eye,look}=p;
   assert(Math.abs(1.74-eye[1])<.03);
   assert(eye.every(Number.isFinite)&&look.every(Number.isFinite));
   maxOffset=Math.max(maxOffset,routeDistance(eye));
   maxStep=Math.max(maxStep,vec(eye).distanceTo(vec(previous.eye)));
   const face=vec(look).sub(vec(eye)).normalize();
   maxLookTurn=Math.max(maxLookTurn,previousFace.angleTo(face)*180/Math.PI);
   previousFace=face;previous=p;
   for(const direction of [[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]) {
     ray.near=.005;ray.far=1.28;ray.set(vec(eye),vec(direction));
     const intersections=ray.intersectObjects(meshes,false);
     if(intersections.length)hits.push([i,direction,intersections[0].distance.toFixed(2),intersections[0].object.name]);
   }
 }
 assert.equal(hits.length,0);
 assert(maxOffset<.1);
 assert(maxLookTurn<8);
 all.push({portrait,maxOffset,maxStep,maxLookTurn,geometryHits:hits});
}
output.walk=all;output.points=CAMPUS_POINTS;
output.roundTrips=[[26.30800586,50.15288026],[26.307562494764284,50.15324304955012],[26.308446,50.142833],[24.7136,46.6753]].map(([lat,lon])=>{
  const point=geoToCampus(lat,lon); const {latitude,longitude}=campusToGeo(point[0],point[2]); assert(Math.abs(latitude-lat)+Math.abs(longitude-lon)<1e-10);
  return {latitude,longitude,point,inside:campusContains(point)};
});
assert(output.stationCount===11);
console.log(JSON.stringify(output,null,2));

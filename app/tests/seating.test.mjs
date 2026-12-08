import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../assets/three.module.js';
import {buildGateRoute,routeMarkLayout} from '../gate-route.mjs';
import {buildBowl} from '../bowl.mjs';
import {getSeatRoute,seatForProfile,stadium} from '../stadium-data.mjs';
import {makeStops,remap,sampleRail} from '../rail.mjs';
import {scrollOffsets} from '../travel.mjs';

const profiles=JSON.parse(readFileSync(new URL('../assets/graduate-fixtures.json',import.meta.url),'utf8'));
const fixtures=[profiles[0],profiles.find(p=>p.seat_zone==='CEP-MB')];
const close=(a,b)=>assert(Math.abs(a-b)<1e-8);

test('Ground chevrons follow the rounded corners at regular intervals',()=>{
  const marks=routeMarkLayout([[0,.2,0],[7,.2,0],[7.7,.2,.3],[8,.2,1],[8,.2,7]],{spacing:1});
  assert.deepEqual(marks[0].facing,[1,0]);
  assert(marks.some(mark=>mark.facing.every(axis=>axis>0)));
  assert.deepEqual(marks.at(-1).facing,[0,1]);
  assert(marks[0].distance>=.85);
  assert(7-marks.at(-1).point[2]>=.85);
  marks.slice(1).forEach((mark,i)=>close(mark.distance-marks[i].distance,1));
});

test('Every walking leg shares its rounded route with the arrow guide',()=>{
  for(const profile of fixtures){
    const stops=makeStops(profile);
    for(const stop of stops.filter(view=>view.walk)){
      const route=stop.incomingGuide.route;
      assert(stop.walk.every(([x,,z])=>route.some(([gx,,gz])=>gx===x&&gz===z)),stop.key);
    }
  }
});

test('The light pulse and chevrons move with distance and restore on reverse',()=>{
  const guide=buildGateRoute(THREE,[[0,.2,0],[12,.2,0],[15,.2,3],[15,.2,9]]);
  const brightness=()=>Array.from(guide.children[1].instanceColor.array);
  const start=brightness();
  guide.userData.sampleMotion(5);
  assert.notDeepEqual(brightness(),start);
  assert.equal(guide.children[0].material.uniforms.progress.value,5);
  guide.userData.sampleMotion(5);
  const held=brightness();
  guide.userData.sampleMotion(0);
  assert.deepEqual(brightness(),start);
  guide.userData.sampleMotion(5);
  assert.deepEqual(brightness(),held);
});

test('Distinct fixture zones keep exact row and seat labels and terminate at documented aisle access',()=>{
  const ends=[];
  for(const profile of fixtures){
    const assignment=seatForProfile(profile);
    const route=getSeatRoute(profile);
    assert.equal(route.precision,'section');
    assert.equal(route.seat,null);
    assert.equal(assignment.fixtureZone,profile.seat_zone);
    assert.equal(assignment.row,String(profile.seat_row));
    assert.equal(assignment.seat,String(profile.seat_number));
    const stops=makeStops(profile);
    const seat=stops.find(stop=>stop.key==='seat');
    assert.equal(seat.labels[0].sub,assignment.label);
    const [x,,z]=remap(route.point);
    assert.deepEqual(seat.seatTarget,{point:[x,0,z],practice:false});
    assert.equal(stops.find(stop=>stop.key==='gate').route,seat.route);
    close(seat.route.at(-1)[0],x);
    close(seat.route.at(-1)[2],z);
    ends.push([x,z]);
    for(const key of ['seating','aisle']){
      const start=stops.findIndex(stop=>stop.key===key);
      for(const fraction of [.1,.3,.5,.7,.9]){
        assert(Math.abs(sampleRail(stops,start+fraction,true).eye[1]-1.74)<.03);
      }
      assert.deepEqual(stops[start+1].walk[0],stops[start].eye);
      assert.deepEqual(stops[start+1].walk.at(-1),stops[start+1].eye);
    }
  }
  assert.notDeepEqual(ends[0],ends[1]);
});

test('A practice chair can be located explicitly without changing the official fixture values',()=>{
  const profile=fixtures[0];
  const practice=stadium.seats.find(seat=>seat.sectionId!==profile.seat_zone);
  const stop=makeStops(profile,practice).find(stop=>stop.key==='seat');
  const route=getSeatRoute(profile,{practiceSeatId:practice.id});
  assert.equal(route.precision,'practice-chair');
  assert.equal(route.assignment.fixtureZone,profile.seat_zone);
  assert.equal(stop.labels[0].sub,practice.id);
  const [x,,z]=remap(route.point);
  assert.deepEqual(stop.seatTarget,{point:[x,practice.point[1],z],practice:true});
  close(stop.route.at(-1)[0],x);
  close(stop.route.at(-1)[2],z);
});

test('Both assigned departure views follow an open stadium passage toward the organizer exit',()=>{
  const bowl=buildBowl(THREE);
  bowl.updateWorldMatrix(true,true);
  const solid=bowl.getObjectsByProperty('isMesh',true).filter(mesh=>!mesh.userData.nonSolid);
  for(const profile of fixtures){
    const exit=seatForProfile(profile).exit;
    const after=makeStops(profile).find(stop=>stop.key==='after');
    const destination=remap(exit.point);
    assert.equal(after.labels[0].name,exit.label);
    for(const axis of [0,2]){
      close(after.look[axis],destination[axis]);
      close(after.route.at(-1)[axis],destination[axis]);
    }
    const forward=new THREE.Vector3().fromArray(after.look).sub(new THREE.Vector3().fromArray(after.eye));
    forward.y=0;
    const distance=forward.length();
    forward.normalize();
    const across=new THREE.Vector3(-forward.z,0,forward.x);
    for(const offset of [-1,0,1]){
      const eye=new THREE.Vector3().fromArray(after.eye).addScaledVector(across,offset);
      const ray=new THREE.Raycaster(eye,forward,.05,distance);
      assert.equal(ray.intersectObjects(solid,false).length,0,exit.id);
    }
  }
});

test('The walk, procession and return do not flip heading between adjacent scroll positions',()=>{
  function direction({eye,look}) {
    const delta=look.map((value,axis)=>value-eye[axis]);
    const length=Math.hypot(...delta);
    return delta.map(value=>value/length);
  }
  const minimumDot=Math.cos(3*Math.PI/180);
  for(const profile of fixtures){
    const stops=makeStops(profile);
    const offsets=scrollOffsets(stops,true);
    for(let index=1;index<stops.length;index++){
      if(!stops[index].walk)continue;
      const span=offsets[index]-offsets[index-1];
      let previous=direction(sampleRail(stops,index-1,true));
      for(let pixel=1;pixel<=span;pixel++){
        const next=direction(sampleRail(stops,index-1+pixel/span,true));
        assert(next.reduce((dot,value,axis)=>dot+value*previous[axis],0)>=minimumDot,
          `${profile.seat_zone}: heading discontinuity in ${stops[index].key} at pixel ${pixel}`);
        previous=next;
      }
    }
  }
});

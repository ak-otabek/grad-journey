import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalFrame,DESCENT_START,INTRO_LENGTH} from '../arrival-motion.mjs';

test('Earth hands off to the same map pose and settles while the logo fades',()=>{
  let before=arrivalFrame(0);
  assert.equal(before.world,0);
  assert.equal(before.logo,0);
  for(let time=10;time<=INTRO_LENGTH;time+=10){
    const next=arrivalFrame(time);
    assert(next.world>=before.world);
    assert(next.localPush>=before.localPush);
    if(next.world>0&&next.world<1)assert(next.logo>0);
    before=next;
  }
  assert.equal(before.world,1);
  assert.equal(before.localPush,1);
  assert.equal(before.logo,0);
});

test('A readable lockup precedes descent and stays visible over the regional reveal',()=>{
  assert(DESCENT_START<=1000);
  assert.equal(arrivalFrame(DESCENT_START-200).logo,1);
  assert.equal(arrivalFrame(DESCENT_START).world,0);
  assert.equal(arrivalFrame(DESCENT_START).regional,false);
  const regional=arrivalFrame(DESCENT_START+1390);
  assert.equal(regional.regional,true);
  assert.equal(regional.logo,1);
  assert(arrivalFrame(DESCENT_START+1460).smear>regional.smear);
  assert.equal(arrivalFrame(DESCENT_START+2460).smear,0);
  assert(INTRO_LENGTH<=6000);
});

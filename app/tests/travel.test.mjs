import test from 'node:test';
import assert from 'node:assert/strict';
import {attachScrollGestures,createScrollTravel,scrollOffsets} from '../travel.mjs';

function harness(initialIndex=1) {
  const listeners=new Map(),landed=[];
  let blocked=false,reduced=false,clock=0;
  const target={
    innerHeight:600,
    addEventListener:(name,fn)=>listeners.set(name,fn),
    removeEventListener:name=>listeners.delete(name)
  };
  const travel=createScrollTravel({
    getOffsets:()=>[0,220,1080,1300],
    initialIndex,
    isReduced:()=>reduced,
    isBlocked:()=>blocked,
    transitionDuration:()=>600,
    onLand:(index,options)=>landed.push({index,source:options.source})
  });
  const cleanup=attachScrollGestures(travel,{target,isBlocked:()=>blocked,now:()=>clock});
  function event(name,data) {
    const event={...data,preventDefault(){this.defaultPrevented=true;}};
    listeners.get(name)(event);
    return event;
  }
  return {
    travel,landed,cleanup,listeners,
    wheel:(deltaY,options)=>event('wheel',{deltaY,deltaX:0,deltaMode:0,...options}),
    touch:(type,x,y)=>event(type,{touches:!['touchend','touchcancel'].includes(type)?[{clientX:x,clientY:y,identifier:1}]:[]}),
    setBlocked:value=>{blocked=value;},
    setReduced:value=>{reduced=value;},
    wait:milliseconds=>{clock+=milliseconds;travel.advance(clock);}
  };
}

test('scroll offsets scale the long gate walk by its authored distance',()=>{
  const stops=[{}, {}, {walkDistance:92}, {walkDistance:4}];
  assert.deepEqual(scrollOffsets(stops),[0,246,1258,1504]);
  assert.deepEqual(scrollOffsets(stops,true),[0,178,960,1138]);
});

test('a wheel burst snaps to one stop and holds the exact landed pose',()=>{
  const h=harness();
  assert(h.wheel(3).defaultPrevented);
  assert.equal(h.travel.inspect().moving,false);
  h.wheel(12);
  h.wait(0);
  assert.equal(h.travel.inspect().target,2);
  h.wait(150);
  h.wheel(1200);
  h.wait(150);
  assert.equal(h.travel.progress,1.5);
  h.wheel(1200);
  h.wait(150);
  h.wheel(1200);
  h.wait(150);
  assert.equal(h.travel.offset(),1080);
  for(let i=0;i<6;i++){h.wheel(1200);h.wait(150);}
  assert.equal(h.travel.progress,2);
  const held=h.travel.inspect();
  h.wait(8000);
  assert.deepEqual(h.travel.inspect(),held);
  h.wheel(-500);
  h.wait(0);
  h.wait(600);
  assert.equal(h.travel.progress,1);
  assert.equal(h.travel.inspect().direction,-1);
  assert.equal(h.travel.inspect().moving,false);
});

test('one swipe finishes at its destination after touchend',()=>{
  const h=harness();
  h.touch('touchstart',210,460);
  h.touch('touchmove',211,447);
  assert.equal(h.travel.inspect().moving,false);
  h.touch('touchmove',211,410);
  h.wait(0);
  h.wait(130);
  assert.equal(h.travel.inspect().target,2);
  h.touch('touchmove',213,430);
  h.touch('touchend');
  h.wait(3000);
  assert.equal(h.travel.offset(),1080);
  assert.equal(h.travel.inspect().moving,false);
});

test('keyboard steps and direct seeks are bounded and direct seeks cancel pending motion',()=>{
  const h=harness();
  assert(h.travel.step(1,{source:'keyboard'}));
  assert.equal(h.travel.step(1),false);
  h.wait(0);
  h.wait(700);
  assert.equal(h.travel.progress,2);
  assert.deepEqual(h.landed,[{index:2,source:'keyboard'}]);
  h.travel.seek(90);
  assert.equal(h.travel.progress,3);
  assert.equal(h.travel.step(1),false);
  h.travel.seek(-10);
  assert.equal(h.travel.progress,0);
  assert.equal(h.travel.step(-1),false);
});

test('a control pressed against an in-flight move reverses it; gestures do not',()=>{
  const h=harness(2);
  assert(h.travel.step(-1));
  h.wait(0);
  h.wait(300);
  assert(h.travel.progress>1&&h.travel.progress<2);
  assert.equal(h.travel.step(-1),false);
  assert(h.travel.step(1,{source:'next-button'}));
  assert.equal(h.travel.inspect().target,2);
  h.wait(0);
  h.wait(700);
  assert.equal(h.travel.progress,2);
  assert.equal(h.travel.inspect().moving,false);
  assert.equal(h.travel.inspect().direction,1);
  assert(h.travel.step(-1));
  h.wait(0);
  h.wait(300);
  assert.equal(h.travel.step(1,{source:'gesture'}),false);
  h.wait(700);
  assert.equal(h.travel.progress,1);
});

test('reduced motion keeps discrete station steps on both input types',()=>{
  const h=harness();
  h.setReduced(true);
  h.wheel(29);
  h.wheel(500);
  assert.equal(h.travel.progress,2);
  h.wait(230);
  h.wheel(-29);
  assert.equal(h.travel.progress,1);
  h.touch('touchstart',190,460);
  h.touch('touchmove',191,440);
  assert.equal(h.travel.progress,1);
  h.touch('touchmove',191,428);
  h.touch('touchmove',191,393);
  assert.equal(h.travel.progress,2);
  assert.equal(h.travel.inspect().moving,false);
});

test('dialogs, horizontal gestures, browser zoom, and paused controls retain their behavior',()=>{
  const h=harness();
  h.setBlocked(true);
  assert(!h.wheel(55).defaultPrevented);
  h.setBlocked(false);
  assert(!h.wheel(55,{ctrlKey:true}).defaultPrevented);
  h.touch('touchstart',190,460);
  assert(!h.touch('touchmove',229,459).defaultPrevented);
  assert.equal(h.travel.progress,1);
  assert(h.travel.step(1));
  h.travel.pause();
  assert.equal(h.travel.progress,2);
  assert.equal(h.travel.step(1),false);
  h.travel.resume();
  assert.equal(h.travel.step(1),true);
  h.cleanup();
  assert.equal(h.listeners.size,0);
});

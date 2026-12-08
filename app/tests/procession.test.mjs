import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { routeMarkLayout } from '../gate-route.mjs';
import { makeStops, nextRailIndex, remap, sampleRail } from '../rail.mjs';
import { stadium } from '../stadium-data.mjs';
import { createScrollTravel, scrollOffsets } from '../travel.mjs';

const profiles = JSON.parse(readFileSync(new URL('../assets/graduate-fixtures.json',import.meta.url),'utf8'));
const zones = [...new Map(profiles.map(profile => [profile.seat_zone,profile])).values()];
const ordered = ['gate','entrance','seating','aisle','seat','lineup','north-arch','stage-approach','diploma','after'];
const stops = makeStops(profiles[0]);
const indexOf = key => stops.findIndex(stop => stop.key === key);
const horizontal = ([x,,z]) => [x,z];

test('Travel snaps through the full procession, skips its optional return and holds at departure', () => {
  const landed = [];
  const boundaries = [];
  const offsets = scrollOffsets(stops);
  const travel = createScrollTravel({
    getOffsets: () => offsets,
    initialIndex: indexOf('gate'),
    nextIndex: (from, direction) => nextRailIndex(stops, from, direction),
    transitionDuration: (from, to) => Math.abs(from - to) === 1 ? 1000 : 0,
    onLand: to => landed.push(stops[to].key),
    onBoundary: (direction, from) => boundaries.push([direction,stops[from].key])
  });
  let clock = 0;
  function step(direction, key) {
    const from = travel.progress;
    const to = indexOf(key);
    assert(travel.step(direction));
    if (Math.abs(to - from) === 1) {
      travel.advance(clock);
      travel.advance(clock + 500);
      assert.equal(travel.progress,(to + from) / 2);
      travel.advance(clock + 1000);
      clock += 1000;
    }
    assert.equal(travel.progress,to);
    assert.equal(travel.offset(),offsets[to]);
    assert.equal(landed.at(-1),key);
  }

  for (const key of ordered.slice(1)) step(1,key);
  for (let input = 0; input < 4; input++) assert.equal(travel.step(1),false);
  assert.deepEqual(landed,ordered.slice(1));
  assert.deepEqual(boundaries,Array(4).fill([1,'after']));
  for (const key of ordered.slice(0,-1).reverse()) step(-1,key);
  assert(stops[indexOf('return')].optionalPreview);
  travel.seek(indexOf('diploma'));
  travel.seek(indexOf('return'),{ animated: true });
  travel.advance(clock);
  travel.advance(clock + 1000);
  clock += 1000;
  assert.equal(landed.at(-1),'return');
  step(1,'after');
});

test('Lineup walks north and west toward the arch, then through it and south to the stage', () => {
  const arch = stops[indexOf('north-arch')];
  const approach = stops[indexOf('stage-approach')];
  const stage = stops[indexOf('diploma')];
  const assertMonotone = (points, axis, direction) => points.slice(1).forEach((point,i) => {
    assert(direction * (point[axis] - points[i][axis]) >= -1e-8);
  });
  assertMonotone(arch.walk,0,-1);
  assertMonotone(arch.walk,2,-1);
  assertMonotone(approach.walk,0,-1);
  assertMonotone(approach.walk,2,1);
  const underArch = approach.walk.findIndex(point => point[0] < 4);
  assert(underArch > 0);
  assert.equal(approach.walk[underArch-1][2],-36);
  assert.equal(approach.walk[underArch][2],-36);
  assert(approach.eye[0] < -50 && approach.eye[2] === 0);
  const pitch = ([x,y,z]) => Math.atan2(y - approach.eye[1],Math.hypot(x - approach.eye[0],z - approach.eye[2]));
  assert(Math.abs(pitch(approach.labels[0].point) - pitch(approach.look)) < Math.PI / 12);
  assertMonotone(stage.walk,0,-1);
  assertMonotone(stage.walk,1,1);
  assert(stage.walk.every(point => point[2] === 0));
  assert(stage.eye[1] - approach.eye[1] > .75);
  assert(arch.route === approach.route && approach.route === stage.route);

  const marks = routeMarkLayout(stage.route);
  for (const [name, found] of [
    ['east touchline northbound', marks.some(({point,facing}) => point[0] > 50 && point[2] < 0 && facing[1] < -.99)],
    ['under the arch westbound', marks.some(({point,facing}) => Math.abs(point[0]-4) < 2 && point[2] === -36 && facing[0] < -.99)],
    ['west touchline southbound', marks.some(({point,facing}) => point[0] < -50 && point[2] < -7 && facing[1] > .99)]
  ]) assert(found,name);
});

test('Every distinct assigned zone turns at its seat, exits the aisle and keeps its assigned destination', () => {
  for (const profile of zones) {
    const route = makeStops(profile);
    const seat = route[indexOf('seat')];
    const lineup = route[indexOf('lineup')];
    const returnPreview = route[indexOf('return')];
    const after = route[indexOf('after')];
    const pivotEnd = sampleRail(route,indexOf('seat') + lineup.pivot - .001);
    const forward = horizontal(pivotEnd.look).map((value,axis) => value - horizontal(pivotEnd.eye)[axis]);
    const initialWalk = horizontal(lineup.walk[1]).map((value,axis) => value - horizontal(seat.eye)[axis]);
    const alignment = forward.reduce((dot,value,axis) => dot + value * initialWalk[axis],0);

    assert.deepEqual(lineup.walk[0],seat.eye);
    assert.deepEqual(pivotEnd.eye,seat.eye);
    assert(alignment >= .96 * Math.hypot(...forward) * Math.hypot(...initialWalk),profile.seat_zone);
    assert(lineup.walk.every(([, , z]) => z <= 26.5));
    assert(lineup.walk.at(-2)[2] > lineup.eye[2],profile.seat_zone);
    assert.deepEqual(returnPreview.eye,seat.eye);
    assert.deepEqual(returnPreview.route.at(-1).filter((_,i) => i!==1),horizontal(seat.seatTarget.point));
    const exit = profile.seat_zone.endsWith('-MB') || profile.seat_zone.endsWith('-MG') ? stadium.anchors.maleExit : stadium.anchors.femaleExit;
    assert.deepEqual(horizontal(after.route.at(-1)),horizontal(remap(exit.point)));
  }
});

test('Seat egress and the optional return stay in the aisles between the modeled chair banks', () => {
  const chairs = stadium.seats.map(chair => horizontal(remap(chair.point)));
  const clearance = .5;
  for (const profile of zones) {
    const route = makeStops(profile);
    for (const key of ['lineup','return']) {
      const walk = route[indexOf(key)].walk;
      walk.slice(1).forEach(([x,,z],index) => {
        const [startX,,startZ] = walk[index];
        const dx = x - startX;
        const dz = z - startZ;
        const spanSquared = dx*dx + dz*dz;
        for (const [chairX,chairZ] of chairs) {
          if (chairX < Math.min(startX,x)-clearance || chairX > Math.max(startX,x)+clearance ||
              chairZ < Math.min(startZ,z)-clearance || chairZ > Math.max(startZ,z)+clearance) continue;
          const offsetX = chairX - startX;
          const offsetZ = chairZ - startZ;
          const along = spanSquared ? Math.max(0,Math.min(1,(offsetX*dx + offsetZ*dz)/spanSquared)) : 0;
          assert(Math.hypot(offsetX - along*dx,offsetZ - along*dz) >= clearance,`${profile.seat_zone} ${key}`);
        }
      });
    }
  }
});

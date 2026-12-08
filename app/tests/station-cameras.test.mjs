import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../assets/three.module.js';
import { campusContains } from '../campus-geo.mjs';
import { makeStops, sampleRail } from '../rail.mjs';
import { buildStationVignettes } from '../station-vignettes.mjs';

const profiles = JSON.parse(readFileSync(new URL('../assets/graduate-fixtures.json', import.meta.url)));

test('online actions, appointments, and unlocated shuttle stops have independent views', () => {
  for (const profile of profiles) {
    const stops = makeStops(profile);
    const [status, schedule, pickup, invitations, rehearsal, parking, buses, gate, entrance] = stops;
    assert.equal(new Set(stops.slice(0,8).map(view => JSON.stringify([view.eye,view.look]))).size, 8);
    for (const stop of [status,schedule,invitations,buses]) {
      assert(stop.vignette);
      assert(!campusContains(stop.eye));
      assert(!stop.walk && !stop.route);
    }
    assert.equal(status.vignetteData.graduate, profile.name);
    assert.equal(schedule.vignetteData.date, profile.gown_pickup_date);
    assert.equal(schedule.vignetteData.room, profile.gown_pickup_location);
    assert.equal(invitations.vignetteData.tickets, profile.guest_tickets);
    const female = profile.gender === 'أنثى';
    assert.equal(buses.vignetteData.isFemale, female);
    assert.equal(pickup.labels[0].name, female ? 'مبنى ٦٨' : 'مبنى ٥٤');
    assert.equal(rehearsal.labels[0].sub, 'موقع التجمع بانتظار الإعلان');
    for (const stop of [pickup,rehearsal,parking,gate]) assert(campusContains(stop.eye));
    assert.equal(gate.walk, undefined);
    assert.deepEqual(sampleRail(stops, 7 - .5).eye, gate.eye);
    assert.deepEqual(sampleRail(stops, 7 - .5).look,gate.look);
    assert.deepEqual(entrance.walk[0], gate.eye);
    assert.deepEqual(entrance.walk.at(-1), entrance.eye);
  }
});

test('each editorial view shows its own Three.js set and hides it on campus', () => {
  const artwork = buildStationVignettes(THREE);
  assert.equal(artwork.group.visible, false);
  const fourTicketProfile = profiles.find(profile => profile.guest_tickets === 4);
  const smallestAllocation = profiles.find(profile => profile.guest_tickets === 2);
  for (const profile of [fourTicketProfile,smallestAllocation]) {
    const [status, schedule, pickup, invitations, , , buses] = makeStops(profile);
    for (const view of [status, schedule, invitations, buses]) {
      assert.equal(artwork.sample(view, 'ar'), true);
      const visibleSets = artwork.group.children.filter(node => node.isGroup && node.visible);
      assert.deepEqual(visibleSets.map(node => node.name), [view.vignette]);
      if (view === invitations) {
        assert.equal(visibleSets[0].children.filter(ticket => ticket.visible).length, profile.guest_tickets);
      }
    }
    assert.equal(artwork.sample(pickup, 'ar'), false);
    assert.equal(artwork.group.visible, false);
  }
});

test('each editorial station changes pose on scroll and restores it on reversal', () => {
  const artwork = buildStationVignettes(THREE);
  const [status, schedule, , invitations, , , buses] = makeStops(profiles[0]);
  const pose = view => {
    const transforms=[];
    artwork.group.getObjectByName(view.vignette).traverse(part=>{
      transforms.push([...part.position.toArray(),...part.rotation.toArray(),...part.scale.toArray()]);
    });
    return transforms;
  };
  for (const view of [status,schedule,invitations,buses]) {
    artwork.sample(view,'en',.22);
    const starting=pose(view);
    artwork.sample(view,'en',.77);
    assert.notDeepEqual(pose(view),starting);
    artwork.sample(view,'en',.22);
    assert.deepEqual(pose(view),starting);
  }
});

test('guest passes stay in separate depth planes throughout the fan', () => {
  const artwork = buildStationVignettes(THREE);
  const view = makeStops(profiles.find(profile=>profile.guest_tickets===4))[3];
  for(let sample=0;sample<=32;sample++){
    artwork.sample(view,'en',sample/32);
    const cards=artwork.group.getObjectByName('invitations').children;
    assert.equal(cards.length,4);
    for(const [index,card] of cards.entries()){
      assert(card.visible);
      assert.equal(card.rotation.y,0);
      if(index)assert(card.position.z-cards[index-1].position.z>.1);
    }
  }
});

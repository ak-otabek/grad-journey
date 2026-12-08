import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DEFAULT_PROFILE_ID, SPOTLIGHT_PROFILE_ID, loadJourneyData, describeClock, describeFormation,
  normalizeContext, toRiyadhMinute, resolveStation, resolveBeats, recommendStation, stationWindowStatus
} from '../journey-data.mjs';

const { stations, profiles, meta } = await loadJourneyData(async path => ({
  ok: true, json: async () => JSON.parse(await readFile(path, 'utf8'))
}));
const lookup = id => profiles.find(profile => profile.graduate_id === id);
const male = lookup(DEFAULT_PROFILE_ID);
const female = lookup(SPOTLIGHT_PROFILE_ID);
const recommendation = (now, extra = {}, profile = male) => recommendStation(stations, profile, { now, meta, ...extra });
const details = (id, p, extra = {}) => resolveStation(stations.find(s => s.id === id), p, { meta, ...extra });
const instructionalKeys = ['action', 'where', 'when', 'bring', 'personal', 'next'];
const sourceOrder = [
  'graduation-status', 'gown-schedule', 'gown-pickup', 'invitations', 'rehearsal', 'parking', 'buses',
  'gate', 'seating', 'certificate', 'after'
];
const routes = [
  ['CEP', 'CCM', 'KBS', 'CDB', 'CCH', 'CPG'],
  ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'],
  ['CCM', 'CEP', 'CCH', 'KBS', 'CPG', 'CDB']
];

test('Organizer station order, fictional sign-in IDs and 151 unique section/row/seat identities', () => {
  assert.deepEqual(stations.map(station => station.id), sourceOrder);
  assert.equal(profiles.length, 151);
  assert.equal(new Set(profiles.map(profile => profile.graduate_id)).size, 151);
  assert.equal(new Set(profiles.map(p => [p.seat_zone, p.seat_row, p.seat_number].join('/'))).size, 151);
  const codes = new Set(profiles.map(p => p.seat_zone));
  assert.equal(codes.size, 24);
  for (const college of routes[0]) for (const group of ['FB', 'FG', 'MB', 'MG']) assert(codes.has(`${college}-${group}`));
  assert(profiles.every(p=>/^s\d{9}$/.test(p.student_id)));
  assert.equal(new Set(profiles.map(profile=>profile.student_id)).size,150);
  assert.equal(profiles.filter(p => p.gender === 'أنثى').length, 32);
  assert.equal(profiles.filter(p => p.gender === 'ذكر').length, 119);
  const missingFields = ['arrival', 'ticket_delivery', 'residence', 'gathering_point'];
  for (const p of profiles) for (const field of missingFields) assert(!Object.hasOwn(p, field), field);
  assert.deepEqual([2, 3, 4].map(count => profiles.filter(p => p.guest_tickets === count).length), [88, 35, 28]);
});

test('All stations and all five ceremony beats return six readable instructions for all 151 profiles', () => {
  for (const profile of [...profiles, null]) {
    const instruction = [...stations.map(s => resolveStation(s, profile, { meta })), ...resolveBeats(profile, { meta })];
    for (const s of instruction) {
      for (const key of instructionalKeys) assert.match(s[key], /\S/u, `${s.id}/${key}`);
      assert(s.sources.length > 0);
      assert(Array.isArray(s.notice) && Array.isArray(s.steps));
      assert.doesNotMatch(JSON.stringify(s), /undefined|example\.com|تم استلام الشهادة|تم إرسال الدعو/u);
    }
    assert(!resolveBeats(profile, { meta })[3].completed);
    const seat = instruction[8];
    if (profile) {
      assert(seat.personal.includes(profile.seat_zone));
      assert(seat.personal.includes(`الصف ${new Intl.NumberFormat('ar-SA').format(profile.seat_row)}`));
      assert(seat.personal.includes(`المقعد ${new Intl.NumberFormat('ar-SA').format(profile.seat_number)}`));
      assert.match(seat.notice[0], /المطابقة.*غير متوفرة/u);
    }
  }
});

test('Paired graduate profiles follow distinct documented logistics and share Stadium East Gate 3', () => {
  assert.equal(male.seat_zone, 'CEP-MB');
  assert.equal(male.seat_row, 1);
  assert.equal(male.seat_number, 2);
  assert.equal(female.seat_zone, 'CCM-FB');
  assert.equal(female.seat_row, 1);
  assert.equal(female.seat_number, 1);
  assert.match(details('gown-pickup', male).where, /54.*004/u);
  assert.match(details('gown-pickup', female).where, /68.*1-002/u);
  assert.match(details('gown-pickup', male).when, /٦ أبريل.*٨:٣٠.*٥:٠٠/u);
  assert.match(details('gown-pickup', female).when, /٤ أبريل.*٩:٠٠.*٤:٠٠/u);
  assert.match(details('gown-pickup', male).steps.join(' '), /عقال الأسود.*الشماغ الأحمر/u);
  assert.match(details('gown-pickup', female).steps.join(' '), /حجاب أسود.*الكعب العالي/u);
  assert.match(details('invitations', male).personal, /٤/u);
  assert.match(details('invitations', female).personal, /٢/u);
  assert.match(details('gate', male).where, /54.*الشرقية \(3\)/u);
  assert.match(details('gate', female).where, /60.*الشرقية \(3\)/u);
  assert.match(details('after', male).personal, /مخرج الخريجين/u);
  assert.match(details('after', female).personal, /مخرج الخريجات/u);
  assert.match(details('rehearsal', female).where, /بانتظار/u);
  assert.doesNotMatch(details('rehearsal', female).where, /60/u);
  assert.match(details('parking', male, { residence: 'off-campus' }).personal, /P71/u);
  assert.match(details('parking', female, { residence: 'off-campus' }).notice[0], /P1.*للعائلات/u);
  assert.match(details('parking', male, { accessibleParking: true }).bring, /المستندات الداعمة/u);
  assert.match(details('buses', female).where, /مواقف مدارس الجامعة/u);
  assert.match(details('buses', male).where, /محطة 303/u);
});

test('Gown schedule shares pickup logistics and follows changes to the underlying organizer fixtures', () => {
  const gownSchedule = structuredClone(stations.find(station => station.id === 'gown-schedule'));
  const gownPickup = structuredClone(stations.find(station => station.id === 'gown-pickup'));
  const context = { gownSchedule, gownPickup, meta };
  const profile = { ...female, gown_pickup_date: '2027-04-05', gown_pickup_location: null };
  gownSchedule.female.window = 'من 10:15 صباحًا إلى 3:45 مساءً';
  gownPickup.female.location = 'مبنى 68، غرفة 1-023';
  const schedule = resolveStation(gownSchedule, profile, context);
  const pickup = resolveStation(gownPickup, profile, context);
  for (const key of ['date', 'hours', 'where', 'bring']) assert.equal(schedule[key], pickup[key]);
  assert.match(schedule.date, /٥ أبريل ٢٠٢٧/u);
  assert.match(schedule.hours, /١٠:١٥ صباحًا إلى ٣:٤٥ مساءً/u);
  assert.equal(schedule.where, 'مبنى 68، غرفة 1-023');
  assert.equal(schedule.bring, 'البطاقة الجامعية');
  assert.match(schedule.next, /استلام الزي/u);

  delete gownSchedule.female.window;
  delete gownPickup.female.location;
  const pending = resolveStation(gownSchedule, { ...profile, gown_pickup_date: null }, context);
  for (const key of ['date', 'hours', 'where']) assert.equal(pending[key], 'بانتظار تأكيد المنظمين');
});

test('The three historical formation order tables resolve correctly for all profile rows', () => {
  const byGroup = new Map([
    ['الخريجون', routes[0]], ['الخريجات دراسات عليا', routes[1]], ['الخريجات بكالوريوس', routes[2]]
  ]);
  const names = new Map(profiles.map(p => [p.college_code, p.college]));
  for (const profile of profiles) {
    const order = byGroup.get(profile.march_group);
    const expectedIndex = order.indexOf(profile.college_code);
    const resolved = describeFormation(profile);
    assert.equal(resolved.order, expectedIndex + 1);
    assert.equal(resolved.before, names.get(order[expectedIndex - 1]) ?? null);
    assert.equal(resolved.after, names.get(order[expectedIndex + 1]) ?? null);
  }
});

test('Riyadh normalization and exact countdown boundaries', () => {
  assert.equal(toRiyadhMinute(new Date('2027-04-14T21:00:59Z')), '2027-04-15T00:00');
  assert.equal(toRiyadhMinute('2027-04-15T05:00:00-07:00'), '2027-04-15T15:00');
  assert.equal(toRiyadhMinute('2027-04-15T17:00'), '2027-04-15T17:00');
  assert.equal(toRiyadhMinute('2027-02-31T17:00'), null);
  assert.equal(toRiyadhMinute('2027-04-15T24:00'), null);
  assert.equal(toRiyadhMinute('2027-04-15T17:00:00'), null);
  assert.equal(describeClock('2027-04-15T19:59').countdownMinutes, 1);
  assert.equal(describeClock('2027-04-15T20:00').state, 'in-progress');
  assert.equal(describeClock('2027-04-15T22:29').countdownMinutes, 0);
  assert.equal(describeClock('2027-04-15T22:30').state, 'ended');
  assert.equal(describeClock({ mode: 'live', now: new Date('2027-04-15T17:00:00Z') }).minute, '2027-04-15T20:00');
  assert.match(describeClock({ mode: 'live' }).label, /تجريبية/u);
});

test('Raw windows and recommended station have separate inclusive minute behavior', () => {
  const cases = [
    ['2027-03-21T07:59', 'graduation-status', []],
    ['2027-03-21T08:00', 'graduation-status', [1]],
    ['2027-04-01T07:59', 'graduation-status', [1, 2]],
    ['2027-04-01T10:00', 'graduation-status', [1, 2, 4]],
    ['2027-04-01T23:59', 'graduation-status', [1, 2, 4]],
    ['2027-04-02T00:00', 'gown-schedule', [2, 4]],
    ['2027-04-14T20:30', 'rehearsal', [4, 5, 6, 9]],
    ['2027-04-14T22:00', 'rehearsal', [4, 5, 6, 9]],
    ['2027-04-14T22:01', 'rehearsal', [4, 6, 9]],
    ['2027-04-14T22:30', 'rehearsal', [4, 6, 9]],
    ['2027-04-15T11:59', 'parking', [4, 6, 9]],
    ['2027-04-15T12:00', 'parking', [4, 6, 7, 9]],
    ['2027-04-15T14:59', 'parking', [4, 6, 7, 9]],
    ['2027-04-15T15:00', 'gate', [4, 6, 7, 8, 9]],
    ['2027-04-15T16:59', 'gate', [4, 6, 7, 8, 9]],
    ['2027-04-15T17:00', 'gate', [4, 6, 7, 8, 9]],
    ['2027-04-15T17:01', 'gate', [4, 6, 8, 9]],
    ['2027-04-15T19:00', 'gate', [4, 6, 8, 9]],
    ['2027-04-15T19:01', 'gate', [6, 9]],
    ['2027-04-15T20:00', 'certificate', [6, 9, 10]],
    ['2027-04-15T22:00', 'certificate', [9, 10, 11]],
    ['2027-04-15T22:29', 'certificate', [9, 10, 11]],
    ['2027-04-15T22:30', 'after', [9, 10, 11]],
    ['2027-04-30T23:59', 'after', [11]],
    ['2027-05-01T00:00', 'after', []]
  ];
  for (const [now, expected, openOrders] of cases) {
    const result = recommendation(now);
    assert.equal(result.stationId, expected, now);
    assert.deepEqual(result.openStationIds, openOrders.map(i => sourceOrder[i - 1]), now);
  }
  for (const station of stations) {
    assert.equal(stationWindowStatus(station, station.opens_at), 'open', station.id);
    assert.equal(stationWindowStatus(station, station.closes_at), 'open', station.id);
  }
  assert.equal(recommendation(cases[0][0]).status, 'preview');
  assert.equal(recommendation(cases.at(-1)[0]).status, 'archive');
});

test('Personal collection times, selected transport, arrival, views and update stay independent', () => {
  assert.equal(recommendation('2027-04-04T08:59', {}, female).stationId, 'gown-schedule');
  assert.equal(recommendation('2027-04-04T09:00', {}, female).stationId, 'gown-pickup');
  assert.equal(recommendation('2027-04-04T16:00', {}, female).stationId, 'gown-pickup');
  assert.equal(recommendation('2027-04-04T16:01', {}, female).stationId, 'gown-schedule');
  assert.equal(recommendation('2027-04-06T08:29').stationId, 'gown-schedule');
  assert.equal(recommendation('2027-04-06T08:30').stationId, 'gown-pickup');
  assert.equal(recommendation('2027-04-06T17:00').stationId, 'gown-pickup');
  assert.equal(recommendation('2027-04-06T17:01').stationId, 'gown-schedule');
  assert.equal(recommendation('2027-04-15T12:00', { transport: 'shuttle' }).stationId, 'buses');
  assert.equal(recommendation('2027-04-15T17:00', { arrived: true }).stationId, 'gate');
  assert.equal(recommendation('2027-04-15T17:01', { arrived: true }).stationId, 'seating');
  assert.equal(recommendation('2027-04-15T19:59', { arrived: true }).stationId, 'seating');
  assert.equal(recommendation('2027-04-15T19:59', { viewed: ['gate'] }).stationId, 'gate');
  assert.equal(recommendation('2027-04-15T19:59', { viewed: ['gate'] }).arrived, false);
  assert.equal(recommendation('2027-04-01T10:00', { completed: ['graduation-status'] }).stationId, 'gown-schedule');
  assert.equal(recommendation('2027-04-01T10:00', { update: true }).stationId, 'graduation-status');
  assert.equal(recommendation('2027-04-01T10:00', { update: true }).update.stationId, 'rehearsal');
  assert.equal(details('rehearsal', female, { update: true }).viewed, false);
  assert.equal(details('rehearsal', female, { update: true }).completed, false);
  assert.equal(details('invitations', female, { update: true }).update, null);
  assert.match(details('gate', female, { now: '2027-04-15T17:00' }).notice[0], /مرّ موعد التجمع/u);
  assert.equal(details('gate', female, { now: '2027-04-15T17:00', arrived: true }).notice.length, 0);
  assert.equal(normalizeContext({ now: '2027-04-15T20:00' }).arrived, false);
});

test('Station ten stays reversible and return/departure remain available with no simulated receipt', () => {
  const beats = resolveBeats(female);
  assert.deepEqual(beats.map(s => s.id), ['lineup', 'north-arch', 'stage-approach', 'diploma', 'return']);
  assert(beats.every(s => s.stationId === 'certificate'));
  assert.match(beats[3].summary, /مبارك التخرج/u);
  assert.match(beats[3].notice[0], /المحاكاة/u);
  assert.match(beats[4].personal, /CCM-FB/u);
  assert.match(details('after', female).next, /لا يوجد موعد تالٍ/u);
});

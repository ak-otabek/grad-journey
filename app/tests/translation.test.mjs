import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadJourneyData,resolveStation,resolveBeats} from '../journey-data.mjs';
import {english,registerTranslation} from '../i18n.mjs';
import {registerResolvedCopy,englishStation,englishBeats} from '../english-content.mjs';

const {stations,profiles,meta}=await loadJourneyData(async path=>({ok:true,json:async()=>JSON.parse(await readFile(path,'utf8'))}));
const contexts=[{now:'2027-04-15T15:30'},{now:'2027-04-15T14:00',transport:'walk',update:true},{now:'2027-04-15T18:00',residence:'off-campus'},{now:'2027-04-15T23:00',accessibleParking:true}];
const fields=['title','phase','summary','bring','action','where','when','personal','next','steps','notice','profileLabel'];
test('All151 demo profiles and four logistics contexts resolve local English end to end',()=>{
  const misses=[];let count=0;
  for(const p of profiles)for(const context of contexts){
    const c={...context,meta};registerResolvedCopy(stations,p,c,resolveStation,resolveBeats);
    const inspect=(value,key)=>{
      if(typeof value==='string'){
        count++;const translated=english(value),withoutName=translated.split(p.name).join('');
        if(/[\u0621-\u064a\u066e-\u06d3]/.test(withoutName))misses.push({profile:p.graduate_id,key,source:value,translated});
        assert(!/undefined|\[object Object\]/.test(translated));
      }else if(Array.isArray(value))value.forEach((v,i)=>inspect(v,key+'.'+i));
    };
    for(const info of [...stations.map(s=>resolveStation(s,p,c)),...resolveBeats(p,c)])for(const key of fields)inspect(info[key],info.id+'.'+key);
  }
  assert.equal(misses.length,0,JSON.stringify(misses.slice(0,8),null,2));
  assert(count>100000);
});
test('Translated assignments retain organizer identifiers and personalized logistics',()=>{
  for(const p of profiles){
    const c={meta,now:'2027-04-15T15:30'};
    const seat=englishStation(stations.find(s=>s.id==='seating'),p,c);
    assert(seat.personal.includes(p.seat_zone));assert(seat.personal.includes(String(p.seat_row)));assert(seat.personal.includes(String(p.seat_number)));
    const invitations=englishStation(stations.find(s=>s.id==='invitations'),p,c);assert(invitations.personal.includes(String(p.guest_tickets)));
    const gate=englishStation(stations.find(s=>s.id==='gate'),p,c);assert(gate.where.includes(p.gender==='أنثى'?'60':'54'));assert.match(gate.where,/3/);
    assert.match(englishBeats(p,c).find(b=>b.id==='return').notice.join(' '),/actual|mapping|unavailable|schematic/i);
  }
});
test('Every dashboard major supplied by the organizer fixtures has an English label',()=>{
  assert.equal(english(profiles.find(profile=>profile.graduate_id==='G57-0001').major),'Mathematics');
  for(const major of new Set(profiles.map(profile=>profile.major).filter(Boolean))){
    assert.match(english(major),/^[A-Za-z ]+$/u,major);
  }
});

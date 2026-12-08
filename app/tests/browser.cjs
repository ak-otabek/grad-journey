const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.KFUPM_TEST_URL || 'http://127.0.0.1:4771/';
const out = path.resolve(process.env.KFUPM_EVIDENCE_DIR || '../evidence');
const desktop = {width:1440,height:900};
const phone = {viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'};
const report = {started:new Date().toISOString(),url,checks:[],pageErrors:[],consoleErrors:[]};
const get = page => page.evaluate(()=>window.kfupmTour?.getState());
const by = (page,id) => page.locator('#'+id);
const click = (page,id) => by(page,id).click();
const bodyPhase = (page,phase) => page.waitForFunction(value=>document.body.dataset.phase===value,phase,{timeout:45000});
const stop = (page,key) => page.waitForFunction(value=>window.kfupmTour?.getState().id===value,key);
const contains = async (page,id,value) => {
  try{await page.waitForFunction(({id,value})=>document.getElementById(id).textContent.includes(value),{id,value});}
  catch{throw new Error(id+' expected '+value+'; saw '+await by(page,id).textContent());}
};
const idle = page => page.waitForFunction(()=>!window.kfupmTour.getState().travel.moving,null,{timeout:52000});
const ready = page => page.waitForFunction(()=>window.kfupmTour?.getState().worldReady,null,{timeout:45000});
const capture = async (page,name)=>{
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(out,name+'.png'),timeout:45000});
};
const gate = async page => {
  await ready(page);
  await click(page,'startTour');
  await bodyPhase(page,'tour');
  await page.evaluate(()=>window.kfupmTour.seek('gate'));
  await stop(page,'gate');
};
const wheelAtScene = async (page,delta) => {
  const {width,height}=page.viewportSize();
  await page.mouse.move(Math.round(width*.54),Math.round(height*.40));
  await page.mouse.wheel(0,delta);
};

async function main(){
  await fs.mkdir(out,{recursive:true});
  const edge=process.env.KFUPM_EDGE?{executablePath:process.env.KFUPM_EDGE}:{channel:'msedge'};
  const browser = await chromium.launch({...edge,headless:true,args:['--enable-unsafe-swiftshader']});
  report.browser=browser.version();
  async function test(name,options,fn,hash=''){
    if(process.env.KFUPM_CHECK&&!name.includes(process.env.KFUPM_CHECK))return;
    const context=await browser.newContext({viewport:desktop,...options});
    const page=await context.newPage(); page.setDefaultTimeout(Number(process.env.KFUPM_ACTION_TIMEOUT)||14000);
    page.on('pageerror',error=>report.pageErrors.push({name,error:error.message}));
    page.on('console',message=>{if(message.type()==='error')report.consoleErrors.push({name,error:message.text()});});
    try{
      await page.goto(url+hash,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!!window.kfupmTour);
      if(hash==='#gate'){
        await click(page,'sampleProfile');await bodyPhase(page,'dashboard');await ready(page);
        await gate(page);
      }
      const detail=await fn(page,context);report.checks.push({name,pass:true,detail});console.log('PASS',name);
    }catch(error){
      report.checks.push({name,pass:false,error:error.message});console.error('FAIL',name,error.message);
    }finally{await context.close();}
  }
  try {
    await test('Desktop invalid and valid ID, animated logo and descent, return session',{},async page=>{
      await click(page,'welcomeLanguage');
      await by(page,'studentId').fill('wrong');await by(page,'studentId').press('Enter');
      await contains(page,'signInMessage','isn’t');
      await page.waitForFunction(()=>document.getElementById('earth').dataset.texture==='loaded');
      await capture(page,'01-welcome-desktop-en');
      await by(page,'studentId').fill('٢٠٢٠٧٧٥٨١');await by(page,'studentId').press('Enter');
      await bodyPhase(page,'transition');
      await page.waitForFunction(()=>Number(getComputedStyle(document.getElementById('lockup')).opacity)>.97);
      const lockup=await by(page,'lockup').evaluate(el=>({
        image:el.querySelector('img').naturalWidth,
        background:getComputedStyle(el).backgroundColor,
        filter:getComputedStyle(el.querySelector('img')).filter
      }));
      assert(lockup.image>0);
      assert.equal(lockup.background,'rgba(0, 0, 0, 0)');
      assert.match(lockup.filter,/brightness\(0\) invert\(1\)/);
      await capture(page,'02-lockup-transition');
      await page.waitForFunction(()=>document.getElementById('earth').style.opacity!==''&&Number(document.getElementById('earth').style.opacity)<.85);
      const exposed=await page.evaluate(()=>['graduateName','dashboardMapSpace','startTour'].map(id=>{
        const rect=document.getElementById(id).getBoundingClientRect();
        return rect.width>0&&rect.height>0;
      }));
      assert(exposed.every(Boolean),'The globe dissolves over the personalized dashboard layout');
      await capture(page,'03-campus-descent');await bodyPhase(page,'dashboard');
      const elapsedMs=await page.evaluate(()=>performance.getEntriesByName('kfupm-arrival-end').at(-1).startTime-
        performance.getEntriesByName('kfupm-arrival-start').at(-1).startTime);
      await ready(page);await contains(page,'graduateCollege','Computing and Mathematics');
      assert.equal((await get(page)).profile,'G57-0001');await contains(page,'riyadhClock','Live Riyadh time');
      await contains(page,'graduationCountdown','Countdown to the demo ceremony');
      await capture(page,'04-dashboard-desktop-en');
      await page.reload({waitUntil:'domcontentloaded'});await bodyPhase(page,'dashboard');
      assert.equal((await get(page)).profile,'G57-0001');assert.equal(await page.locator('html').getAttribute('lang'),'en');
      return {elapsedMs,lockup,viewport:desktop};
    });
    await test('Tour URLs still show sign-in then the dashboard', {reducedMotion:'reduce'},async page=>{
      await page.goto(url+'#gate');
      await bodyPhase(page,'welcome');
      await click(page,'sampleProfile');
      await bodyPhase(page,'dashboard');
      await ready(page);
      await page.reload();
      await bodyPhase(page,'dashboard');
      await page.evaluate(()=>{location.hash='seating';});
      assert.equal((await get(page)).phase,'dashboard');
      await gate(page);
    });
    await test('Welcome preview link opens with a saved session', {reducedMotion:'reduce'},async page=>{
      await click(page,'sampleProfile');
      await bodyPhase(page,'dashboard');
      const profile=(await get(page)).profile;
      const preview=new URL(url);
      preview.searchParams.set('view','welcome');
      await page.goto(preview.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.kfupmTour?.getState().phase==='welcome');
      assert.equal(await by(page,'studentId').inputValue(),'');
      assert.equal(await by(page,'dashboard').isVisible(),false);
      await click(page,'sampleProfile');
      await bodyPhase(page,'dashboard');
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await bodyPhase(page,'dashboard');
      assert.equal((await get(page)).profile,profile);
    });
    await test('Duplicate ID selection and keyboard Skip',{},async page=>{
      const data=JSON.parse(await fs.readFile(path.join(__dirname,'../assets/graduate-fixtures.json')));
      await by(page,'studentId').fill(data.find(p=>p.graduate_id==='G57-0088').student_id);await by(page,'studentId').press('Enter');
      assert.equal(await by(page,'matchingProfiles').locator('button').count(),2);
      await by(page,'matchingProfiles').locator('button').last().click();await bodyPhase(page,'transition');
      await by(page,'skipArrival').press('Enter');await bodyPhase(page,'dashboard');
      assert.equal((await get(page)).profile,'G57-0088');
    });
    await test('Start Tour fades the fixed gate view in without moving the camera',{},async page=>{
      await ready(page);
      await click(page,'sampleProfile');
      await click(page,'skipArrival');
      await bodyPhase(page,'dashboard');
      const fade=await by(page,'startTour').evaluate(button=>{
        button.click();
        const animation=document.querySelector('#tourFade').getAnimations()[0];
        animation.pause();
        animation.currentTime=180;
        return animation.effect.getKeyframes().map(frame=>[frame.opacity,frame.transform??null]);
      });
      await bodyPhase(page,'tour');
      await stop(page,'gate');
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const initial=await get(page);
      assert.deepEqual(fade,[['1',null],['0',null]]);
      await capture(page,'04b-tour-fading-in');
      await by(page,'tourFade').evaluate(overlay=>overlay.getAnimations()[0].finish());
      const shown=await get(page);
      assert.deepEqual(shown.cam,initial.cam);
      assert.equal(shown.scroll,initial.scroll);
      await wheelAtScene(page,50);
      await stop(page,'entrance');await idle(page);
      const advanced=await get(page);
      await wheelAtScene(page,-50);
      await stop(page,'gate');await idle(page);
      const reversed=await get(page);
      assert(Math.abs(reversed.scroll-initial.scroll)<.005);
      return {initial:initial.scroll,advanced:advanced.scroll,reversed:reversed.scroll};
    });
    await test('Phone size, reduced motion, Arabic and English, place cards, all 11 text stations',phone,async page=>{
      await page.waitForFunction(()=>document.getElementById('earth').dataset.texture==='loaded');
      await capture(page,'05-welcome-phone-ar');await by(page,'sampleProfile').tap();await bodyPhase(page,'dashboard');
      assert.equal(await by(page,'arrivalTransition').isVisible(),false);
      assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
      await ready(page);await by(page,'demoDate').tap();
      await by(page,'dashboardHome').tap();await capture(page,'06-dashboard-phone-ar');
      await by(page,'language').tap();await by(page,'mapPlaces').tap();
      await by(page,'panel').getByRole('button',{name:'East Gate 3',exact:true}).tap();
      await contains(page,'mapCardCopy','Assemble at your assigned building');await capture(page,'07-place-card-phone-en');
      await click(page,'closeMapCard');
      await by(page,'dashboardHome').tap();
      // The first phone screen answers "what do I do now": profile, next step and Start Tour.
      // The campus map and its location control follow below and must not overflow sideways.
      const bounds=await page.evaluate(()=>['dashboard','nextStation','startTour','language','presenter','locate'].map(id=>{
        const b=document.getElementById(id).getBoundingClientRect();return [id,b.left,b.top,b.right,b.bottom];
      }));
      for(const b of bounds){
        assert(b[1]>=0&&b[3]<=391,String(b));
        if(b[0]!=='locate')assert(b[2]>=0&&b[4]<=845,String(b));
      }
      // "From the start" opens station 1; the text view now lives in the menu.
      await by(page,'fromStart').tap();await bodyPhase(page,'tour');await stop(page,'graduation-status');
      await by(page,'more').tap();
      await page.locator('#panelBody button').filter({hasText:/Text view and instructions|العرض النصي والتعليمات/}).tap();
      await page.waitForFunction(()=>window.kfupmTour.getState().textMode===true);
      if(await by(page,'panel').isVisible())await by(page,'closePanel').tap();
      const timeline=await page.locator('#timeline button').all();assert.equal(timeline.length,11);
      for(const item of timeline){
        await item.tap();
        if(await by(page,'celebration').isVisible())await page.keyboard.press('Escape');
      }
      await stop(page,'after');return {bounds};
    });
    await test('Tablet keeps the profile, campus map and tour card readable in both directions',{
      viewport:{width:820,height:1180},isMobile:true,hasTouch:true,reducedMotion:'reduce'
    },async page=>{
      await ready(page);
      await by(page,'sampleProfile').tap();await bodyPhase(page,'dashboard');
      const result=[];
      for(const direction of ['rtl','ltr']){
        assert.equal(await page.locator('html').getAttribute('dir'),direction);
        const [profile,map,start,dock]=await page.evaluate(()=>['#dashboard','#dashboardMapSpace','#startTour','.dashboard-nav'].map(selector=>{
          const rect=document.querySelector(selector).getBoundingClientRect();
          return {top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right,width:rect.width,height:rect.height};
        }));
        assert(profile.bottom<map.top&&map.bottom<start.top);
        assert(map.width>=600&&map.height>=330);
        const mapBackground=await by(page,'dashboardMapSpace').evaluate(el=>{
          const style=getComputedStyle(el);
          return [style.backgroundColor,style.borderWidth,getComputedStyle(document.querySelector('#world canvas')).clipPath];
        });
        assert.deepEqual(mapBackground,['rgba(0, 0, 0, 0)','0px','none']);
        assert(start.height>=44&&start.bottom<=dock.top);
        assert([profile,map,start].every(box=>box.left>=0&&box.right<=820));
        await capture(page,'07b-dashboard-tablet-'+direction);
        result.push({direction,profile,map,start});
        if(direction==='rtl')await by(page,'language').tap();
      }
      return result;
    });
    await test('Simulated GPS permission, accuracy updates, off-campus and denial',{
      geolocation:{latitude:26.30800586,longitude:50.15288026,accuracy:14},permissions:['geolocation'],reducedMotion:'reduce'
    },async (page,context)=>{
      await click(page,'welcomeLanguage');await click(page,'sampleProfile');await bodyPhase(page,'dashboard');await ready(page);
      await click(page,'locate');await contains(page,'locationStatus','±14 m');
      assert.equal((await get(page)).location,true);await capture(page,'08-location-simulated-desktop-en');
      await context.setGeolocation({latitude:26.308200,longitude:50.152700,accuracy:29});await contains(page,'locationStatus','±29 m');
      await context.setGeolocation({latitude:24.72,longitude:46.67,accuracy:19});await contains(page,'locationStatus','outside');
      assert.equal((await get(page)).location,false);
      await context.setGeolocation(null);await contains(page,'locationStatus','unavailable');
      await click(page,'locate');await context.clearPermissions();await click(page,'locate');await contains(page,'locationStatus','declined');
      await click(page,'startTour');await bodyPhase(page,'tour');
    });
    await test('Riyadh date boundary with browser in Los Angeles',{timezoneId:'America/Los_Angeles',reducedMotion:'reduce'},async page=>{
      await page.clock.setFixedTime(new Date('2027-04-01T20:59:00Z'));
      await click(page,'welcomeLanguage');await click(page,'sampleProfile');await bodyPhase(page,'dashboard');
      assert.equal(await by(page,'riyadhClock').getAttribute('datetime'),'2027-04-01T23:59:00+03:00');
      const before=await by(page,'nextStation').textContent();
      await page.clock.setFixedTime(new Date('2027-04-01T21:00:00Z'));
      await page.reload({waitUntil:'domcontentloaded'});await bodyPhase(page,'dashboard');
      assert.equal(await by(page,'riyadhClock').getAttribute('datetime'),'2027-04-02T00:00:00+03:00');
      const after=await by(page,'nextStation').textContent();assert.notEqual(before,after);
      return {before,after};
    });
    await test('Edit temporary fixture files and verify a changed date and college in both languages',{reducedMotion:'reduce'},async (page,context)=>{
      const assets=path.join(__dirname,'../assets');
      const data=JSON.parse(await fs.readFile(path.join(assets,'stations.json')));
      const profiles=JSON.parse(await fs.readFile(path.join(assets,'graduate-fixtures.json')));
      const temp=await fs.mkdtemp(path.join(process.env.KFUPM_FIXTURE_TEMP || require('node:os').tmpdir(),'kfupm-fixtures-'));
      const from=data.meta.ceremony.date,to='2027-04-16';
      try{
        await click(page,'welcomeLanguage');await click(page,'sampleProfile');await bodyPhase(page,'dashboard');await click(page,'demoDate');
        await contains(page,'nextSchedule','15 April');const originalCollege=await by(page,'graduateCollege').textContent();
        data.meta.ceremony.date=to;
        for(const s of data.stations){
          for(const key of ['opens_at','closes_at'])s[key]=s[key].replace(from,to);
          if(s.next_deadline)s.next_deadline.at=s.next_deadline.at.replace(from,to);
        }
        Object.assign(profiles.find(p=>p.graduate_id==='G57-0034'),{college:'كلية الكيمياء والمواد',college_code:'CCH',ceremony_date:to});
        for(const [file,fixture] of [['stations.json',data],['graduate-fixtures.json',profiles]]){
          const local=path.join(temp,file);await fs.writeFile(local,JSON.stringify(fixture));
          await context.route('**/assets/'+file,route=>route.fulfill({path:local,contentType:'application/json'}));
        }
        await page.reload({waitUntil:'domcontentloaded'});await bodyPhase(page,'dashboard');
        await click(page,'demoDate');await click(page,'demoDate');
        await contains(page,'graduateCollege','College of Chemistry and Materials');await contains(page,'nextSchedule','16 April');
        assert.match(await by(page,'riyadhClock').getAttribute('datetime'),/2027-04-16/);
        await click(page,'language');await contains(page,'graduateCollege','كلية الكيمياء والمواد');await contains(page,'nextSchedule','١٦ أبريل');
        await capture(page,'09-edited-fixture-dashboard-ar');
      await gate(page);
        await page.evaluate(()=>window.kfupmTour.seek('lineup'));await stop(page,'lineup');
        await click(page,'details');await contains(page,'panel','كلية الكيمياء والمواد');
        await click(page,'panelLanguage');await contains(page,'panel','College of Chemistry and Materials');
        return {from,to,originalCollege};
      }finally{
        for(const filename of await fs.readdir(temp))await fs.unlink(path.join(temp,filename));
        await fs.rmdir(temp);
      }
    });
    await test('Scroll snaps once to each live waypoint and keeps stadium navigation available',{},async page=>{
      await ready(page);await click(page,'language');
      const before=await get(page);await capture(page,'10-gate-desktop-en');
      const routeDistance=()=>page.evaluate(()=>window.kfupmTour.inspectGate().route.distance);
      const startingDistance=await routeDistance();
      await wheelAtScene(page,1200);
      await wheelAtScene(page,900);
      await stop(page,'entrance');await idle(page);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const forward=await get(page);
      assert.notDeepEqual(forward.cam,before.cam);
      const forwardDistance=await routeDistance();
      assert(forwardDistance>startingDistance);
      await page.waitForTimeout(550);
      const held=await get(page);
      assert.equal(held.scroll,forward.scroll);
      assert.deepEqual(held.cam,forward.cam);
      assert.equal(held.hero,forward.hero);
      assert.equal(await routeDistance(),forwardDistance);
      assert.equal(forward.scroll,before.scroll+1);
      assert.equal(await by(page,'instruction').evaluate(guide=>getComputedStyle(guide,'::after').animationName),'none');
      await capture(page,'11-walk-held-desktop-en');
      await wheelAtScene(page,-76);
      await stop(page,'gate');await idle(page);
      await page.waitForFunction(distance=>window.kfupmTour.inspectGate().route.distance===distance,startingDistance);
      assert.equal((await get(page)).id,before.id);
      await page.evaluate(()=>window.kfupmTour.seek('gate'));
      await by(page,'plan').press('Enter');
      await page.waitForFunction(()=>window.kfupmTour.getState().detour==='dashboard-map');
      await capture(page,'11b-campus-overhead-from-gate');
      await page.keyboard.press('Escape');
      assert.equal((await get(page)).id,before.id);
      assert.equal((await get(page)).detour,undefined);
      await page.evaluate(()=>window.kfupmTour.seek('seating'));
      await stop(page,'seating');await capture(page,'12-stadium-desktop-en');
      await click(page,'seats');assert.equal(await page.locator('.seating-diagram').count(),1);
      assert.equal(await page.locator('.seating-diagram polyline[points=""]').count(),0);
      const stadiumMap=page.locator('.seating-diagram');
      const initialView=await stadiumMap.getAttribute('viewBox');
      await page.getByRole('button',{name:'Rotate seating map'}).press('Enter');
      assert.notEqual(await stadiumMap.getAttribute('viewBox'),initialView);
      assert.match(await stadiumMap.locator(':scope > g').getAttribute('transform'),/^rotate\(90 /);
      await page.getByRole('button',{name:'Zoom in on seating map'}).press('Enter');
      assert(await page.getByRole('button',{name:'Zoom out on seating map'}).isEnabled());
      await capture(page,'13-stadium-2d-desktop-en');await click(page,'closePanel');
      await click(page,'next');await stop(page,'aisle');await idle(page);await capture(page,'14-stadium-aisle-desktop-en');
      await click(page,'seats');
      await page.locator('.seating-practice > summary').click();
      await page.locator('.seating-practice .entry').first().click();
      await stop(page,'seat');
      assert((await get(page)).practice);
      return {before:{id:before.id,camera:before.cam},held:held.travel,forward:{id:forward.id,camera:forward.cam}};
    },'#gate');
    await test('The ceremony walks every procession stop before opening the certificate and continuing to departure',{},async page=>{
      await ready(page);await click(page,'language');
      assert.equal(await page.locator('#miniMap').count(),0);
      await page.locator('#timeline button').nth(9).press('Enter');
      await stop(page,'lineup');
      assert(!await by(page,'celebration').isVisible());
      await page.evaluate(()=>window.kfupmTour.seek('seat'));
      await stop(page,'seat');
      const bounds=()=>page.evaluate(()=>{
        const guide=document.querySelector('#instruction').getBoundingClientRect();
        const header=document.querySelector('.top').getBoundingClientRect();
        const timeline=document.querySelector('#timeline').getBoundingClientRect();
        const actions=document.querySelector('.instruction-actions').getBoundingClientRect();
        return {left:guide.left,top:guide.top,bottom:guide.bottom,header:header.bottom,gap:timeline.top-guide.bottom,actions:actions.bottom};
      });
      const english=await bounds();await click(page,'language');
      const arabic=await bounds();
      assert.equal(english.left,arabic.left);
      assert(Math.abs(english.top-arabic.top)<2);
      assert(arabic.top>=arabic.header&&arabic.top-arabic.header<30);
      assert(arabic.gap>=14&&arabic.actions<=arabic.bottom);
      await click(page,'language');
      assert(!await by(page,'celebration').isVisible());
      for(const key of ['lineup','north-arch','stage-approach','diploma']){
        await page.keyboard.press('ArrowDown');
        await stop(page,key);await idle(page);
        if(key!=='diploma')assert(!await by(page,'celebration').isVisible(),key);
      }
      await by(page,'celebration').waitFor({state:'visible'});
      assert.equal(await by(page,'celebration').getAttribute('data-reveal-state'),'sealed');
      assert.equal(await by(page,'celebrationOpen').evaluate(element=>element.matches(':focus')),true);
      await wheelAtScene(page,1200);
      await page.keyboard.press('ArrowDown');
      assert.equal((await get(page)).id,'diploma');
      await capture(page,'15a-sealed-envelope');
      await by(page,'celebrationOpen').press('Enter');
      await by(page,'celebrationNext').waitFor({state:'visible'});
      await contains(page,'celebrationTitle','Congratulations, graduate!');
      assert((await by(page,'celebrationName').innerText()).length>1);
      await capture(page,'15-celebration');
      await click(page,'celebrationReplay');
      await by(page,'celebrationNext').waitFor({state:'visible'});
      await by(page,'celebrationNext').press('Enter');
      await bodyPhase(page,'dashboard');
      assert(!await by(page,'celebration').isVisible());
      await page.evaluate(()=>window.kfupmTour.seek('after'));
      await stop(page,'after');
      for(let i=0;i<3;i++){
        await wheelAtScene(page,1000);
        await page.waitForTimeout(300);
      }
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(350);
      assert.equal((await get(page)).id,'after');
      assert(!await by(page,'celebration').isVisible());
      assert(!await by(page,'panel').isVisible());
      await capture(page,'16-exit');
      await page.keyboard.press('ArrowUp');await stop(page,'diploma');
      await click(page,'aim');
      assert(!await by(page,'celebration').isVisible());
      await click(page,'replay');await by(page,'celebration').waitFor({state:'visible'});
      await page.keyboard.press('Escape');
      await click(page,'details');
      await page.getByRole('button',{name:'Returning to your seat'}).press('Enter');
      await stop(page,'return');await idle(page);
      assert(!await by(page,'celebration').isVisible());
      await click(page,'next');await stop(page,'after');
      return {english,arabic};
    },'#gate');
    await test('Phone touch reaches the assigned departure and holds after forward swipes',phone,async (page,context)=>{
      await by(page,'studentId').fill('s202077581');
      await by(page,'studentId').press('Enter');
      await bodyPhase(page,'dashboard');await gate(page);
      await page.evaluate(()=>window.kfupmTour.seek('seat'));
      await stop(page,'seat');
      const touch=await context.newCDPSession(page);
      async function swipe(){
        const x=Math.round(page.viewportSize().width/2);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:590}]});
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:510}]});
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      for(const key of ['lineup','north-arch','stage-approach','diploma']){
        await swipe();await stop(page,key);
        if(key!=='diploma')assert(!await by(page,'celebration').isVisible(),key);
      }
      await by(page,'celebrationNext').waitFor({state:'visible'});
      assert.equal(await by(page,'celebration').getAttribute('data-reveal-state'),'revealed');
      assert(!await by(page,'celebrationReplay').isVisible());
      await by(page,'celebrationNext').press('Enter');await bodyPhase(page,'dashboard');
      await page.evaluate(()=>window.kfupmTour.seek('after'));await stop(page,'after');
      await contains(page,'guideProfile','رهف');
      for(let i=0;i<3;i++)await swipe();
      assert.equal((await get(page)).id,'after');
      assert(!await by(page,'celebration').isVisible());
      await capture(page,'16b-exit-phone-ar');
    });
    for(const [variant,options] of [['desktop',{reducedMotion:'reduce'}],['phone',phone]]){
      await test('All 18 authored shots render without horizontal overflow ('+variant+')',options,async (page,context)=>{
        await ready(page);
        if(variant==='desktop')await click(page,'language');
        const configured=(await get(page)).stops;
        const images=[];
        for(const {key} of configured){
          await page.evaluate(key=>{location.hash=key;},key);
          await stop(page,key);
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const [scroll,width]=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
          assert(scroll<=width+1,key+' overflow');
          assert((await get(page)).cam.every(Number.isFinite),key+' invalid camera');
          images.push({key,jpg:(await page.screenshot({type:'jpeg',quality:56})).toString('base64')});
        }
        const contact=await context.newPage({viewport:variant==='desktop'?{width:1350,height:1000}:{width:1020,height:1200}});
        await contact.setViewportSize(variant==='desktop'?{width:1350,height:1050}:{width:1020,height:1270});
        const width=variant==='desktop'?430:153;
        await contact.setContent('<style>body{margin:14px;background:#142622;color:#eee;font:14px system-ui}main{display:grid;grid-template-columns:repeat('+ (variant==='desktop'?3:6) +',1fr);gap:10px}figure{margin:0}img{display:block;height:auto;width:'+width+'px;max-width:100%}</style><main>'+
          images.map(({key,jpg})=>'<figure><figcaption>'+key+'</figcaption><img src="data:image/jpeg;base64,'+jpg+'"></figure>').join('')+'</main>');
        await contact.screenshot({path:path.join(out,'all-shots-'+variant+'.jpg'),fullPage:true,type:'jpeg',quality:80});
        return {shots:configured.length};
      },'#gate');
    }
    await test('Throttled cold reload renders the dashboard and runs the text tour',phone,async (page,context)=>{
      const network=await context.newCDPSession(page);
      await network.send('Network.enable');
      await network.send('Network.setCacheDisabled',{cacheDisabled:true});
      await network.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:187500,uploadThroughput:62500,connectionType:'cellular3g'});
      const since=Date.now();
      await page.reload({waitUntil:'domcontentloaded',timeout:50000});
      await page.locator('#sampleProfile').tap({timeout:45000});
      await page.waitForFunction(()=>document.body.dataset.phase==='dashboard',null,{timeout:45000});
      const textReadyMs=Date.now()-since;
      // Before the 3D campus is ready, "From the start" opens station 1 as text.
      await click(page,'demoDate');await click(page,'fromStart');
      try{await bodyPhase(page,'tour');await stop(page,'graduation-status');}
      catch{throw new Error('Expected the tour from station 1; got '+JSON.stringify(await get(page)));}
      await page.waitForFunction(()=>window.kfupmTour?.getState().worldReady,null,{timeout:45000});
      return {textReadyMs,mapReadyMs:Date.now()-since,downMbps:1.5,upMbps:.5,latencyMs:150};
    });
  }finally{await browser.close();}
  report.completed=new Date().toISOString();
  await fs.writeFile(path.join(out,'browser-results.json'),JSON.stringify(report,null,2));
  if(report.checks.some(c=>!c.pass)||report.pageErrors.length||report.consoleErrors.length)process.exitCode=1;
}
main().catch(error=>{console.error(error);process.exitCode=1;});

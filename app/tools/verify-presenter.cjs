const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE??'playwright');
const output=process.env.KFUPM_PRESENTER_EVIDENCE??'../presenter-evidence';
const base=new URL('?presenter',process.env.KFUPM_TEST_URL??'http://127.0.0.1:4771/').href;
const report={started:new Date().toISOString(),url:base,checks:[],pageErrors:[],consoleErrors:[],expectedNetworkErrors:[]};
const action=(p,name)=>p.locator('#presenter-dialog [data-action="'+name+'"]');
const phase=(p,value)=>p.waitForFunction(value=>document.body.dataset.phase===value,value);
const stop=(p,id)=>p.waitForFunction(id=>window.kfupmTour?.getState().id===id,id);
const isOpen=p=>p.locator('#presenter-dialog').evaluate(el=>el.open);
const status=(p,key)=>p.waitForFunction(key=>
  document.querySelector('#presenter')?.dataset.presenterStatus===key,key);
const card=(p,value)=>p.waitForFunction(value=>
  !document.querySelector('#mapCard').hidden&&document.querySelector('#mapCardTitle').textContent.includes(value),value);
const text=(p,selector,value)=>p.waitForFunction(({selector,value})=>
  document.querySelector(selector)?.textContent.includes(value),{selector,value});
const networkPayloads=[];

async function check(label,fn){
  try{
    const evidence=await fn();
    report.checks.push({label,pass:true,evidence});
    console.log('PASS '+label);
  }catch(error){
    report.checks.push({label,pass:false,error:error.stack});
    console.error('FAIL '+label+'\n'+error.stack);
    throw error;
  }
}

async function snap(p,name){
  await p.screenshot({path:output+'/'+name+'.png',animations:'disabled',timeout:30000});
}

async function run(){
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({
    ...(process.env.PLAYWRIGHT_BROWSER?{executablePath:process.env.PLAYWRIGHT_BROWSER}:{channel:'msedge'}),
    headless:true,args:['--use-angle=d3d11','--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
  });
  report.browser='Microsoft Edge '+browser.version()+' (headless)';
  const specs={
    host:{viewport:{width:1440,height:900}},
    judge:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'},
    late:{viewport:{width:1100,height:780}}
  };
  report.contexts=specs;
  async function page(name){
    const context=await browser.newContext(specs[name]);
    const p=await context.newPage();
    p.setDefaultTimeout(45000);
    p.on('pageerror',error=>report.pageErrors.push({name,error:String(error)}));
    p.on('console',message=>{
      if(message.type()!=='error')return;
      const event={name,message:message.text(),url:message.location().url};
      if(event.url.includes('/api/presenter')&&/404|INTERNET_DISCONNECTED/.test(event.message)){
        report.expectedNetworkErrors.push(event);
      }else report.consoleErrors.push(event);
    });
    if(name==='host'){
      p.on('request',request=>{
        if(request.url().includes('/api/presenter')&&['POST','PUT'].includes(request.method())){
          networkPayloads.push(request.postDataJSON());
        }
      });
    }
    if(name!=='late')await p.goto(base);
    return p;
  }
  async function open(p,id='#presenter'){
    await p.locator(id).click();
    assert.equal(await isOpen(p),true);
  }
  async function close(p){
    await action(p,'close').click();
    assert.equal(await isOpen(p),false);
  }
  const hasWorld=p=>p.waitForFunction(()=>window.kfupmTour?.getState().worldReady);
  let host,judge,late,joinLink,code;
  try{
    await check('Real app initialized with independent desktop and mobile sessions',async()=>{
      [host,judge,late]=await Promise.all([page('host'),page('judge'),page('late')]);
      await Promise.all([hasWorld(host),hasWorld(judge)]);
      await host.locator('#welcomeLanguage').click();
      await host.locator('#sampleProfile').click();
      const skip=host.locator('#skipArrival');
      await skip.click({timeout:5000}).catch(()=>{});
      await phase(host,'dashboard');
      await host.locator('#demoDate').click();
      assert.equal(await judge.locator('body').getAttribute('data-phase'),'welcome');
      assert.equal(await judge.locator('html').getAttribute('lang'),'ar');
    });
    await check('Presenter shares code and QR; reduced-motion Arabic judge joins from welcome',async()=>{
      await open(host);
      await action(host,'create').click();
      await status(host,'live');
      code=await host.locator('[data-view="host"] output').evaluate(el=>el.value);
      joinLink=await host.locator('[data-field="link"]').inputValue();
      assert.match(code,/^[2-9A-HJ-NP-Z]{6}$/);
      assert.equal(new URL(joinLink).searchParams.get('join'),code);
      assert.ok(await host.locator('.presenter-qr svg').isVisible());
      await snap(host,'host-share');
      await close(host);
      await open(judge,'#welcomePresenter');
      await judge.locator('#presenter-code').fill('ABCDEF');
      await judge.locator('#presenter-code').press('Enter');
      await text(judge,'.presenter-status','لم يُعثر');
      await judge.locator('#presenter-code').fill(code.toLowerCase());
      await judge.locator('#presenter-code').press('Enter');
      await phase(judge,'dashboard');
      await status(judge,'follow');
      assert.equal(await judge.evaluate(()=>window.kfupmTour.getState().reduce),true);
      return {codeLength:code.length,qrHost:new URL(joinLink).host,joinStartsAtDashboard:true};
    });
    await check('Building 36 selection syncs on the live 3D dashboard in both languages',async()=>{
      await host.locator('#mapPlaces').click();
      await host.locator('#panel').getByRole('button',{name:'Sports Stadium · Building 36'}).click();
      await card(host,'Building 36');
      await card(judge,'مبنى ٣٦');
      await snap(judge,'judge-ar-place');
      await host.locator('#closeMapCard').click();
      await judge.waitForFunction(()=>document.querySelector('#mapCard').hidden);
    });
    await check('Start Tour at the gate, Next to Building 36, and late QR link opens the current tour',async()=>{
      const begin=performance.now();
      await host.locator('#startTour').click();
      await Promise.all([phase(host,'tour'),phase(judge,'tour'),stop(host,'gate'),stop(judge,'gate')]);
      const startSyncMs=Math.round(performance.now()-begin);
      await host.locator('#next').click();
      await Promise.all([stop(host,'entrance'),stop(judge,'entrance')]);
      await late.goto(joinLink);
      await Promise.all([hasWorld(late),phase(late,'tour'),stop(late,'entrance'),status(late,'follow')]);
      await late.locator('#language').click();
      assert.equal(await late.locator('html').getAttribute('lang'),'en');
      await snap(late,'late-judge-tour');
      return {startSyncMs,lateStop:await late.evaluate(()=>kfupmTour.getState().id)};
    });
    await check('Paused judge holds at Building 36 while other judge moves back to the gate',async()=>{
      await open(judge);
      await action(judge,'follow').click();
      await status(judge,'paused');
      await close(judge);
      await host.locator('#back').click();
      await Promise.all([stop(host,'gate'),stop(late,'gate')]);
      assert.equal(await judge.evaluate(()=>kfupmTour.getState().id),'entrance');
      await open(judge);
      await action(judge,'follow').click();
      await Promise.all([stop(judge,'gate'),status(judge,'follow')]);
      await close(judge);
    });
    await check('Interrupted judge catches up, interrupted host sends the latest state on reconnect',async()=>{
      await judge.context().setOffline(true);
      await host.locator('#next').click();
      await status(judge,'reconnect');
      await Promise.all([stop(host,'entrance'),stop(late,'entrance')]);
      assert.equal(await judge.evaluate(()=>kfupmTour.getState().id),'gate');
      await judge.context().setOffline(false);
      await stop(judge,'entrance');
      await host.context().setOffline(true);
      await host.locator('#back').click();
      await status(host,'reconnect');
      await stop(host,'gate');
      assert.equal(await late.evaluate(()=>kfupmTour.getState().id),'entrance');
      await host.context().setOffline(false);
      await Promise.all([stop(judge,'gate'),stop(late,'gate'),status(host,'live')]);
    });
    await check('Presenter and judge reload, leave, rejoin, and end work; writes omit personal data',async()=>{
      await Promise.all([host.reload(),judge.reload()]);
      await Promise.all([phase(host,'tour'),stop(host,'gate'),status(host,'live')]);
      await Promise.all([phase(judge,'tour'),stop(judge,'gate'),status(judge,'follow')]);
      await open(judge);
      await action(judge,'leave').click();
      await status(judge,'idle');
      await open(judge);
      await judge.locator('#presenter-code').fill(code);
      await judge.locator('#presenter-code').press('Enter');
      await status(judge,'follow');
      await open(host);
      await action(host,'end').click();
      await Promise.all([status(judge,'idle'),status(late,'idle')]);
      assert.ok(networkPayloads.length>=8);
      for(const payload of networkPayloads){
        assert.deepEqual(Object.keys(payload),['phase','stop','poi']);
        assert.match(payload.stop,/^[a-z0-9-]+$/);
      }
      assert.equal(report.pageErrors.length,0);
      assert.equal(report.consoleErrors.length,0);
      return {writes:networkPayloads.length,publicKeys:Object.keys(networkPayloads[0])};
    });
  }catch(error){
    for(const [name,p] of Object.entries({host,judge,late})){
      if(p&&!p.isClosed())await snap(p,'failure-'+name).catch(()=>{});
    }
    throw error;
  }finally{
    await browser.close();
  }
}

run().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(async()=>{
  report.finished=new Date().toISOString();
  await fs.writeFile(output+'/browser-report.json',JSON.stringify(report,null,2));
});

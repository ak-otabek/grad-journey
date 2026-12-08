const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const out=path.resolve(process.env.KFUPM_EVIDENCE_DIR || '../evidence');
const base=process.env.KFUPM_TEST_URL || 'http://127.0.0.1:4771/';
const originBaseline=process.env.KFUPM_BASELINE_URL || 'http://127.0.0.1:4762/';
async function begin(page) {
 await page.locator('#sampleProfile').click();
 if(await page.locator('#skipArrival').isVisible())await page.locator('#skipArrival').click();
 await page.waitForFunction(()=>window.kfupmTour.getState().phase==='dashboard');
 await page.locator('#startTour').click();
 await page.waitForFunction(()=>window.kfupmTour.getState().phase==='tour');
 await page.evaluate(()=>window.kfupmTour.seek('gate'));
}
(async()=>{
 const browser=await chromium.launch({...(process.env.KFUPM_EDGE?{executablePath:process.env.KFUPM_EDGE}:{channel:'msedge'}),headless:true,args:['--enable-unsafe-swiftshader']});
 const result={version:browser.version(),date:new Date().toISOString(),platform:process.platform,geolocation:'browser simulation',paired:[],motion:[],compact:null};
 try{
  const comparison=path.join(out,'matched');await fs.mkdir(comparison,{recursive:true});
  for(const [size,viewport,mobile,language] of [
   ['desktop',{width:1440,height:900},false,'en'],['phone',{width:390,height:844},true,'ar']
  ]){
   for(const [name,url] of [['baseline',originBaseline],['current',base]]){
    const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    try {
     const p=await context.newPage();
     await p.goto(url+'#gate',{waitUntil:'domcontentloaded'});
     await p.waitForFunction(()=>window.kfupmTour?.getState().worldReady);
     if(await p.locator('#sampleProfile').isVisible())await begin(p);
     if(language==='en')await p.locator('#language').click();
     await p.screenshot({path:path.join(comparison,size+'-'+name+'.jpg'),type:'jpeg',quality:87});
    }finally{await context.close();}
   }
   result.paired.push({size,viewport,language,station:'gate',reducedMotion:true});
   const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
   try{
    const p=await context.newPage();
    await p.goto(base+'#gate',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.kfupmTour?.getState().worldReady);
    await begin(p);
    if(language==='en')await p.locator('#language').click();
    if(await p.locator('#gateHotspot').isVisible()){
     await p.locator('#gateHotspot').focus();await p.locator('#gateHotspot').press('Enter');
     assert.equal(await p.locator('#mapCard').isVisible(),true);
     await p.locator('#closeMapCard').click();
    }
    const before=await p.evaluate(()=>window.kfupmTour.getState().scroll);
    await p.mouse.move(Math.round(viewport.width*.54),Math.round(viewport.height*.39));
    const timing=p.evaluate(async()=>{
      const canvas=document.querySelector('#world canvas');
      const gl=canvas.getContext('webgl2');
      const device=gl?.getExtension('WEBGL_debug_renderer_info');
      const gaps=[];let begin=performance.now(),previous=begin;
      while(performance.now()-begin<1800){
       const frame=await new Promise(resolve=>requestAnimationFrame(resolve));
       if(frame>previous)gaps.push(frame-previous);
       previous=frame;
      }
      const sorted=[...gaps].sort((a,b)=>a-b);
      return {count:gaps.length,medianMs:sorted[Math.floor(sorted.length/2)],
       p95Ms:sorted[Math.floor(sorted.length*.95)],adapter:device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):null,
       drawCalls:window.kfupmTour.getState().callCount,triangles:window.kfupmTour.getState().triangles};
    });
    for(let i=0;i<9;i++){
      await p.mouse.wheel(0,14);
      await p.waitForTimeout(100);
    }
    const frames=await timing;
    await p.waitForFunction(from=>window.kfupmTour.getState().scroll>from,before);
    const readPose=()=>p.evaluate(()=>{
      const {scroll,cam,hero}=window.kfupmTour.getState();
      return {scroll,cam,hero};
    });
    const held=await readPose();
    await p.waitForTimeout(520);
    assert.deepEqual(await readPose(),held);
    const boxes=await p.evaluate(()=>['back','next'].map(id=>{
      const b=document.getElementById(id).getBoundingClientRect();return [id,b.left,b.right,b.top,b.bottom];
    }));
    const order=boxes.map(b=>b[0]).sort();
    assert.deepEqual(order,['back','next']);
    boxes.sort((a,b)=>a[1]-b[1]);
    assert(boxes.every((b,i)=>b[2]-b[1]>20&&(!i||boxes[i-1][2]<=b[1]+1)));
    await p.screenshot({path:path.join(comparison,size+'-walking.jpg'),type:'jpeg',quality:88});
    await p.mouse.wheel(0,-92);
    await p.waitForFunction(from=>window.kfupmTour.getState().scroll<from,held.scroll);
    result.motion.push({size,frames,boxes,held});
   }finally{await context.close();}
  }
  const context=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
   const p=await context.newPage();await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!window.kfupmTour);await p.locator('#sampleProfile').tap();
   await p.waitForFunction(()=>window.kfupmTour.getState().worldReady);
   await p.locator('#demoDate').tap();
   const bounds=await p.evaluate(()=>['dashboard','startTour','presenter','campusMap','language'].map(id=>{
     const b=document.getElementById(id).getBoundingClientRect();return [id,b.left,b.right,b.top,b.bottom];
   }));
   assert(bounds.every(([,l,r,t,b])=>l>=0&&r<=321&&b>t));
   await p.locator('#startTour').scrollIntoViewIfNeeded();
   assert(await p.locator('#startTour').isVisible());
   await p.screenshot({path:path.join(comparison,'compact-dashboard-ar.jpg'),type:'jpeg',quality:88});
   result.compact={viewport:[320,568],bounds};
  }finally{await context.close();}
 }finally{await browser.close();await fs.writeFile(path.join(out,'visual-timing.json'),JSON.stringify(result,null,2));}
 console.log(JSON.stringify(result));
})().catch(error=>{console.error(error);process.exitCode=1;});

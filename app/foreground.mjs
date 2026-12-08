// Authored 2D lens foreground. It is deliberately independent of the 3D
// camera and vanishes before the camera enters the portal.
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => { const t=clamp(value); return t*t*(3-2*t); };
function seeded(seed) {
  return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
}

export function createForeground(container) {
  const canvas=document.createElement('canvas');
  canvas.className='scene-foreground';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{
    position:'absolute',inset:'0',width:'100%',height:'100%',
    pointerEvents:'none',opacity:'0',visibility:'hidden',
  });
  container.append(canvas);
  const context=canvas.getContext('2d',{alpha:true});
  let width=0,height=0,opacity=0;

  function draw() {
    const phone=width/height<.95;
    // Draw in reference-frame coordinates so all blur radii belong to this
    // 2D layer and never soften the gate, destination lettering or route.
    const artWidth=phone?390:1672,artHeight=phone?844:941;
    context.setTransform(canvas.width/artWidth,0,0,canvas.height/artHeight,0,0);
    context.clearRect(0,0,artWidth,artHeight);
    const foregroundTop=phone?700:638;
    context.save();
    context.beginPath();
    context.rect(0,foregroundTop,artWidth,artHeight-foregroundTop);
    context.clip();
    const random=seeded(phone?3297:1657);
    const tones=['#1a2215','#252b16','#32391d','#3e4221','#4f4d25','#292f17'];

    function leaf(x,y,length,depth,angle,lit,alpha=1) {
      context.save();
      context.translate(x,y);context.rotate(angle);context.globalAlpha=alpha;
      const tone=tones[Math.floor(random()*tones.length)];
      const light=context.createLinearGradient(0,-depth,0,depth);
      light.addColorStop(0,lit?'#79703a':tone);
      light.addColorStop(.34,tone);light.addColorStop(1,'#141d13');
      context.fillStyle=light;
      context.beginPath();context.moveTo(-length*.5,0);
      context.bezierCurveTo(-length*.17,-depth*.75,length*.25,-depth,length*.53,0);
      context.bezierCurveTo(length*.16,depth*.76,-length*.22,depth*.61,-length*.5,0);
      context.fill();
      context.restore();
    }
    function cluster(x,y,rx,ry,count,size,blur,alpha=1) {
      context.save();context.filter=`blur(${blur}px)`;
      // Scattered overlapping leaves make an irregular bush silhouette,
      // with a few gaps retained between the nearer clumps.
      for(let i=0;i<count;i++) {
        const a=random()*Math.PI*2,r=Math.sqrt(random());
        const px=x+Math.cos(a)*rx*r,py=y+Math.sin(a)*ry*r;
        const direction=-.5+random()*Math.PI*1.6;
        const length=(23+random()*35)*size;
        leaf(px,py,length,(7+random()*10)*size,direction,random()>.76,alpha);
      }
      context.restore();
    }
    function bokeh(x,y,r,alpha,aspect=1) {
      context.save();
      context.translate(x,y);
      context.scale(aspect,1);
      const bloom=context.createRadialGradient(0,0,0,0,0,r);
      bloom.addColorStop(0,`rgba(255,231,191,${alpha})`);
      bloom.addColorStop(.24,`rgba(254,220,166,${alpha*.87})`);
      bloom.addColorStop(.52,`rgba(240,186,108,${alpha*.38})`);
      bloom.addColorStop(.8,`rgba(201,151,69,${alpha*.08})`);
      bloom.addColorStop(1,'rgba(201,151,69,0)');
      context.fillStyle=bloom;context.fillRect(-r,-r,r*2,r*2);
      context.restore();
    }

    if(phone) {
      // On a phone the optical foreground occupies only the corners;
      // the opening, route, destination and portrait controls stay clear.
      cluster(-22,809,79,89,68,.68,5,.92);
      cluster(20,866,90,77,54,.65,6,.86);
      cluster(409,871,69,94,34,.59,7,.48);
      bokeh(12,773,13,.56,.9);
    } else {
      cluster(-29,849,111,143,75,1.35,11);
      cluster(55,903,124,149,96,1.36,11);
      cluster(96,771,55,53,36,1.1,7,.86);
      cluster(161,907,93,83,51,1.29,12,.91);
      cluster(216,841,52,51,25,1.02,10,.64);
      // A few sprays project from the main mass, breaking up the outline
      // and keeping glimpses of illuminated paving between the leaves.
      context.save();context.filter='blur(6px)';
      for(const [x,y,length,depth,angle,lit] of [
        [9,699,83,15,1.10,true],[33,738,93,18,.55,false],
        [87,715,104,18,-.97,true],[112,749,86,17,-.45,false],
        [154,769,108,19,-.34,false],[185,822,98,18,-.62,false],
        [217,786,104,16,-1.09,true],[244,845,85,18,-.24,false],
      ])leaf(x,y,length,depth,angle,lit,.90);
      context.restore();
      cluster(1710,955,123,122,54,1.28,13,.92);
      bokeh(41,790,34,.99,.92);
      bokeh(73,736,24,.77,.86);
      bokeh(191,757,13,.38,.72);
      bokeh(269,786,23,.78,.73);
      bokeh(1658,856,19,.48,.82);
    }
    context.restore();
  }

  function resize() {
    const bounds=container.getBoundingClientRect();
    const nextWidth=Math.max(1,Math.round(bounds.width));
    const nextHeight=Math.max(1,Math.round(bounds.height));
    if(width===nextWidth&&height===nextHeight)return;
    width=nextWidth;height=nextHeight;
    const pixelRatio=Math.min(globalThis.devicePixelRatio||1,1.5);
    canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);
    draw();
  }
  function sample(progress,gateIndex,visible) {
    // This is a pure function of rail progress: reversing restores the
    // identical opening composition without a timer or transition delay.
    const delta=progress-gateIndex;
    const next=visible?(delta>=0?1-smooth(delta/.25):1-smooth(-delta/.30)):0;
    if(next>0)resize();
    if(next===opacity)return;
    opacity=next;
    canvas.style.opacity=String(opacity);
    canvas.style.visibility=opacity>0?'visible':'hidden';
  }
  return {sample,inspect:()=>opacity};
}

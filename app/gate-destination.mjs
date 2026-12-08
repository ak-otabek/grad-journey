import {getLanguage} from './i18n.mjs';
// Shaped Arabic is drawn by the browser's text engine, then carried by an
// ordinary world-space plane. It shares perspective and depth with the gate.
export async function buildGateDestination(THREE) {
  await Promise.all([document.fonts.load('800 164px Tajawal'),document.fonts.load('400 122px Tajawal')]);
  const group=new THREE.Group();
  group.name='East Gate world-space destination';
  group.position.set(93.5,7.15,34);
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=556;
  const ctx=canvas.getContext('2d');
  function paintDestination(){
  ctx.clearRect(0,0,2048,556);
  const fill=ctx.createLinearGradient(0,0,2048,520);
  fill.addColorStop(0,'#284368f5');fill.addColorStop(1,'#070b17f5');
  ctx.beginPath();ctx.roundRect(10,10,2028,536,118);
  ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#cfddff';ctx.lineWidth=9;ctx.stroke();
  ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='alphabetic';
  ctx.fillStyle='#f8f9fd';ctx.font='800 164px Tajawal';
  const en=getLanguage()==='en';
  ctx.direction=en?'ltr':'rtl';ctx.textAlign=en?'left':'right';
  ctx.fillText(en?'East Gate 3':'البوابة الشرقية ٣',en?465:1900,238,1440);
  ctx.fillStyle='#d8e2f0';ctx.font='400 122px Tajawal';
  ctx.fillText(en?'Sports stadium · Building 36':'الاستاد الرياضي · مبنى ٣٦',en?465:1900,420,1440);
  ctx.fillStyle='#cfddff';
  ctx.beginPath();ctx.moveTo(298,345);ctx.bezierCurveTo(269,306,210,245,210,197);
  ctx.bezierCurveTo(210,83,386,83,386,197);ctx.bezierCurveTo(386,245,327,306,298,345);ctx.fill();
  ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(298,194,39,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';
  }
  paintDestination();
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  document.addEventListener('journeylanguagechange',()=>{paintDestination();texture.needsUpdate=true;});
  texture.anisotropy=12;
  const cardWidth=8.6,cardHeight=2.4,cardY=2.035;
  // Keep the wayfinding label readable through foreground palm fronds. The
  // pointer and leader retain normal depth and stay registered to the gate.
  const card=new THREE.Mesh(new THREE.PlaneGeometry(cardWidth,cardHeight),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  card.renderOrder=24;
  card.name='البوابة الشرقية ٣ — الاستاد الرياضي · مبنى ٣٦';
  card.userData.destination={name:'البوابة الشرقية ٣',sub:'الاستاد الرياضي · مبنى ٣٦'};
  card.position.y=cardY;group.add(card);
  const pointer=new THREE.Group();pointer.name='Complete glowing destination pointer';
  const shape=new THREE.Shape();
  shape.moveTo(-.13,.56);shape.lineTo(.13,.56);shape.lineTo(.13,.04);
  shape.lineTo(.45,.04);shape.lineTo(0,-.48);shape.lineTo(-.45,.04);shape.lineTo(-.13,.04);shape.closePath();
  const face=new THREE.MeshBasicMaterial({color:0xf8f9fd,toneMapped:false,transparent:true,depthWrite:false});
  const edge=new THREE.MeshBasicMaterial({color:0xa8cafa,toneMapped:false,transparent:true,depthWrite:false});
  const arrow=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:true,bevelThickness:.022,bevelSize:.022,bevelSegments:2}),[face,edge]);
  arrow.position.z=-.05;pointer.add(arrow);
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;
  const g=glowCanvas.getContext('2d');const radial=g.createRadialGradient(64,64,0,64,64,63);
  radial.addColorStop(0,'#dce9ffc0');radial.addColorStop(.20,'#a8cafa80');
  radial.addColorStop(.48,'#759cdb31');radial.addColorStop(.82,'#759cdb06');radial.addColorStop(1,'#759cdb00');
  g.fillStyle=radial;g.fillRect(0,0,128,128);
  const glowTexture=new THREE.CanvasTexture(glowCanvas);
  glowTexture.colorSpace=THREE.SRGBColorSpace;
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(1.28,1.05),new THREE.MeshBasicMaterial({
    map:glowTexture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  }));
  // The halo follows the luminous tip with a soft pool below the silhouette.
  glow.position.set(0,-.64,-.14);pointer.add(glow);group.add(pointer);
  const leader=new THREE.Mesh(new THREE.CylinderGeometry(.021,.021,1,8),new THREE.MeshBasicMaterial({color:0xa8cafa,transparent:true,opacity:.84,toneMapped:false}));
  group.add(leader);
  arrow.geometry.computeBoundingBox();
  const arrowBox=arrow.geometry.boundingBox;
  const tip=new THREE.Vector3();const corner=new THREE.Vector3();
  const roofEdge=new THREE.Vector3(90+.882*4.45,6.05,32+.471*4.45);
  let bounds={};
  function sample(seconds,camera,width,height,opacity=1) {
    card.material.opacity=face.opacity=edge.opacity=glow.material.opacity=opacity;
    leader.material.opacity=.84*opacity;
    const screen=(x,y)=>[(x+1)*width*.5,(1-y)*height*.5];
    const portrait=width/height<.95;
    card.quaternion.copy(camera.quaternion);
    // Keep Arabic readable on short portrait screens while retaining world
    // perspective. Expanding upward preserves the gap above the whole arrow.
    let cardScale=1;
    if(portrait){
      corner.set(0,cardY,0).add(group.position).applyMatrix4(camera.matrixWorldInverse);
      const pixelsPerMetre=height/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,-corner.z));
      cardScale=Math.min((width-96)/(cardWidth*pixelsPerMetre),Math.max(1.16,180/(cardWidth*pixelsPerMetre)));
    }
    card.scale.setScalar(cardScale);
    card.position.y=portrait?cardY+(cardScale-1.16)*cardHeight/2:cardY;
    pointer.quaternion.copy(camera.quaternion);
    pointer.rotateY(Math.sin(seconds*.85)*.075);
    pointer.position.y=Math.sin(seconds*1.55)*.085;
    pointer.scale.setScalar(portrait?1.18:1);
    const leaderTop=card.position.y-cardHeight*cardScale/2+.015;
    const leaderBottom=pointer.position.y+.56*pointer.scale.y;
    leader.scale.y=Math.max(.015,leaderTop-leaderBottom);
    leader.position.y=(leaderTop+leaderBottom)*.5;
    group.updateMatrixWorld(true);
    tip.set(0,-.502,.05).applyMatrix4(pointer.matrixWorld).project(camera);
    const projectedTip=screen(tip.x,tip.y);
    const corners=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>{
      corner.set(x*cardWidth/2,y*cardHeight/2,0).applyMatrix4(card.matrixWorld).project(camera);
      return screen(corner.x,corner.y);
    });
    const silhouette=[];
    for(const x of [arrowBox.min.x,arrowBox.max.x])
      for(const y of [arrowBox.min.y,arrowBox.max.y])
        for(const z of [arrowBox.min.z,arrowBox.max.z]){
          corner.set(x,y,z).applyMatrix4(arrow.matrixWorld).project(camera);
          silhouette.push(screen(corner.x,corner.y));
        }
    const extent=points=>[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),
      Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
    const arrowBounds=extent(silhouette);
    const roofY=(1-corner.copy(roofEdge).project(camera).y)*height*.5;
    bounds={tip:projectedTip,label:extent(corners),arrow:arrowBounds,roofY,roofGap:roofY-arrowBounds[3],bob:pointer.position.y};
  }
  return {group,sample,getBounds:()=>bounds};
}

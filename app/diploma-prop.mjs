export function buildDiplomaProp(THREE) {
  const prop=new THREE.Group();
  prop.name='Illustrative graduation folio';
  const cloth=new THREE.MeshStandardMaterial({color:0x101e31,roughness:.96});
  const edges=new THREE.MeshStandardMaterial({color:0x7e9ac2,metalness:.49,roughness:.33});
  const pages=new THREE.MeshStandardMaterial({color:0xd6e4fc,roughness:.81});
  function slab(name,x,y,z,depth,height,width,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(depth,height,width),material);
    mesh.name=name;mesh.position.set(x,y,z);prop.add(mesh);return mesh;
  }
  slab('Navy cloth cover',0,0,0,.017,.218,.326,cloth);
  slab('Layered paper edges',.009,0,0,.004,.188,.292,pages);
  slab('Polished spine',.009,0,-.154,.002,.205,.003,edges);
  const face=document.createElement('canvas');face.width=1110;face.height=725;
  const c=face.getContext('2d');
  const texture=new THREE.CanvasTexture(face);texture.colorSpace=THREE.SRGBColorSpace;
  const render=()=>{
    const bg=c.createLinearGradient(0,0,1110,725);
    bg.addColorStop(0,'#f3f6fe');bg.addColorStop(.56,'#e2eaff');bg.addColorStop(1,'#bbcde8');
    c.fillStyle=bg;c.fillRect(0,0,1110,725);
    for(let i=0;i<3200;i++){
      c.fillStyle=i%2?'#87622b16':'#fffdf043';
      c.fillRect((i*131)%1110,(i*199)%725,1+i%3,1);
    }
    c.strokeStyle='#a6793e';c.lineWidth=4;c.strokeRect(44,43,1022,639);
    c.strokeStyle='#aa8243';c.lineWidth=1.8;c.strokeRect(56,55,998,615);
    c.save();c.translate(555,175);
    for(let j=0;j<3;j++){
      const s=58-j*11;
      c.rotate(j*.059);c.beginPath();
      for(let i=0;i<=8;i++){const t=i*Math.PI/4;c.lineTo(Math.cos(t)*s,Math.sin(t)*s);}
      c.stroke();
    }
    c.restore();
    c.textAlign='center';c.direction='rtl';c.fillStyle='#293f49';
    c.font='800 96px Tajawal, Arial';c.fillText('مبارك تخرّجك',555,352);
    c.font='700 48px Tajawal, Arial';c.fillText('تذكار الحفل',555,451);
    c.fillStyle='#a6793e';c.fillRect(415,501,280,3);c.fillRect(492,519,126,2);
    c.font='500 21px Arial';c.direction='ltr';c.fillStyle='#505255';c.fillText('KFUPM GRADUATE JOURNEY',555,618);
    texture.needsUpdate=true;
  };
  render();document.fonts.load('800 32px Tajawal').then(render);
  const drawing=new THREE.Mesh(new THREE.PlaneGeometry(.291,.187), new THREE.MeshStandardMaterial({map:texture,roughness:.91,emissive:0xf6d8ae,emissiveIntensity:.14}));
  drawing.name='Illustrative congratulatory paper';drawing.rotation.y=Math.PI/2;drawing.position.x=.0112;prop.add(drawing);
  for(const y of [-.086,.086])for(const z of [-.134,.134]){
    const clip=slab('Folio ribbon corner',.012,y,z,.0015,.012,.030,cloth);clip.rotation.x=Math.sign(y*z)*.65;
  }
  return prop;
}

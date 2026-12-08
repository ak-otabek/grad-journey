import { buildDiplomaProp } from './diploma-prop.mjs';

const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function buildDiploma(THREE) {
  const group=new THREE.Group();
  group.name='In-scene diploma presentation';
  group.position.set(-59.1,.85,-.12);
  const graphite=new THREE.MeshStandardMaterial({color:0x111c30,metalness:.24,roughness:.61});
  const trim=new THREE.MeshStandardMaterial({color:0x819fc4,metalness:.54,roughness:.35});
  function piece(name,dimensions,position,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...dimensions),material);
    mesh.name=name;
    mesh.position.set(...position);
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  // The display rests on the .85 m ceremony deck. Its hinge keeps the folio
  // supported throughout the reveal and on the return to the aisle.
  piece('Display foot',[.48,.048,.54],[0,.025,0],graphite);
  piece('Display stand',[.21,1.19,.32],[0,.63,0],graphite);
  piece('Hinge rail',[.29,.038,.38],[0,1.236,0],trim);
  const hinge=new THREE.Group();
  hinge.position.set(.025,1.258,0);
  group.add(hinge);
  const folio=buildDiplomaProp(THREE);
  folio.position.y=.108;
  hinge.add(folio);
  const key=new THREE.PointLight(0xd6e6ff,0,4.5,2);
  key.position.set(.91,2.3,.38);
  group.add(key);
  function sample(progress) {
    const reveal=smooth((progress-.07)/.81);
    hinge.rotation.z=1.16-1.04*reveal;
    key.intensity=2.9*reveal;
  }
  sample(0);
  return {group,sample};
}

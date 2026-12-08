import { createCampusModel } from './redraw/campus-model.mjs';
import { CAMPUS_POINTS, campusGround, metresToCampus } from './campus-geo.mjs';
import { openFootprints } from './assets/approach-footprints.mjs';
import { stadium } from './redraw/stadium-data.mjs';

// Register each illustrated feature at its matched ground landmark. The oblique
// illustration distorts spacing, so a campus-wide scale would move real doors.
export function registerRedraw(THREE) {
  const model = createCampusModel();
  const root = new THREE.Group();
  root.name = 'Photo-traced KFUPM landmark detail';
  const find = name => model.root.getObjectByName(name);

  const tower = find('Water tower');
  const [towerX,,towerZ] = CAMPUS_POINTS.universityTower;
  const towerHeight = new THREE.Box3().setFromObject(tower).getSize(new THREE.Vector3()).y;
  tower.scale.set(3.7, 42.5 / towerHeight, 3.7);
  tower.position.set(towerX, campusGround(towerX, towerZ), towerZ);
  tower.children[0].material = [
    new THREE.MeshStandardMaterial({color:0xb6a992,roughness:.86}),
    new THREE.MeshStandardMaterial({color:0x9b9180,roughness:.77}),
    new THREE.MeshStandardMaterial({color:0xd4cabb,roughness:.64})
  ].slice(0, tower.children[0].material.length);
  root.add(tower);

  // Preserve the raised north/south bank sections authored from A5. Their
  // outermost steps fit the corresponding parapet of the mapped walkthrough.
  const stands = find('Stadium 36 · permanent seating banks and apertures');
  const {center,east,south} = stadium.pitchBasis;
  const det = east[0]*south[1]-east[1]*south[0];
  function inPitch([x,,z]) {
    const u=x-center[0], v=z-center[1];
    return [(south[1]*u-south[0]*v)/det, (east[0]*v-east[1]*u)/det];
  }
  const trim = new THREE.MeshStandardMaterial({color:0xb4a995,roughness:.8,side:THREE.DoubleSide});
  for (const upper of stands.children.filter(node=>node.name.startsWith('Upper stand'))) {
    const raw = upper.geometry.getAttribute('position');
    const points = Array.from({length:raw.count},(_,i)=>[raw.getX(i),raw.getY(i),raw.getZ(i)]);
    const plan = points.map(point=>inPitch(point));
    const lo = Math.min(...plan.map(([,z])=>Math.abs(z)));
    const hi = Math.max(...plan.map(([,z])=>Math.abs(z)));
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(),trim);
    const vertices = points.flatMap((point,i)=>{
      const [x,z] = plan[i];
      const radial = (Math.abs(z)-lo)/(hi-lo);
      // Long stands lie on the straight sides. Narrow the balcony to the
      // parapet slab and leave its rail and central stair gaps accessible.
      return [Math.max(-32,Math.min(32,x*40)),7.54+.21*point[1],Math.sign(z)*(63.21+.78*radial)];
    });
    mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    mesh.geometry.computeVertexNormals();
    mesh.name=upper.name+' · registered parapet';
    mesh.userData.source=upper.userData.source;
    root.add(mesh);
  }

  // Reuse the SVG-derived roof ink at mapped entrances and keep the textured
  // footprints and street-facing signage below intact.
  for (const [number, anchor, id, fixedHeight] of [
    [54,CAMPUS_POINTS.b54,550001511,12.2],
    [68,CAMPUS_POINTS.b68,709258333,null]
  ]) {
    const [,,height,,groundOutline]=openFootprints.find(footprint=>footprint[0]===id);
    const plan=groundOutline.map(metresToCampus);
    const width=Math.max(...plan.map(p=>p[0]))-Math.min(...plan.map(p=>p[0]));
    const depth=Math.max(...plan.map(p=>p[1]))-Math.min(...plan.map(p=>p[1]));
    const roofY=campusGround(anchor[0],anchor[2])+(fixedHeight??height)+.08;
    const inside=([x,z])=>plan.reduce((hit,[ax,az],i)=>{
      const [bx,bz]=plan[(i+1)%plan.length];
      return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!hit:hit;
    },false);
    const source = find('Building '+number);
    const box = new THREE.Box3().setFromObject(source);
    const centre = box.getCenter(new THREE.Vector3());
    const dimensions = box.getSize(new THREE.Vector3());
    const detail = source.children[1];
    const attribute = detail.geometry.getAttribute('position');
    const roof = [];
    for (let i=0;i<attribute.count;i+=3) {
      const face = [i,i+1,i+2];
      if (!face.every(j=>attribute.getY(j)>box.max.y-.07)) continue;
      const placed=face.map(j=>[
        anchor[0]+(attribute.getX(j)+source.position.x-centre.x)*width/dimensions.x,
        anchor[2]+(attribute.getZ(j)+source.position.z-centre.z)*depth/dimensions.z
      ]);
      if(placed.every(inside)) for(const [x,z] of placed)roof.push(x,roofY,z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(roof,3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry,trim);
    mesh.name = 'Building '+number+' illustrated roof line';
    root.add(mesh);
  }
  root.userData.anchors = {
    stadium:{illustrated:model.anchors.stadium, mapped:CAMPUS_POINTS.building36},
    gate:{illustrated:model.anchors.gate, mapped:CAMPUS_POINTS.eastGate},
    tower:{illustrated:model.anchors.tower, mapped:CAMPUS_POINTS.universityTower},
    building54:CAMPUS_POINTS.b54,
    building68:CAMPUS_POINTS.b68
  };
  // The source model's other geometry is used for dimensional review.
  model.root.traverse(node => {
    node.geometry?.dispose();
    if(node.material) (Array.isArray(node.material)?node.material:[node.material]).forEach(material=>material.dispose());
  });
  return root;
}

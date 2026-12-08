function pathDistances(points){
  let distance=0;
  return points.map((point,i)=>{
    if(i)distance+=Math.hypot(...point.map((value,axis)=>value-points[i-1][axis]));
    return distance;
  });
}

// Sample the same rounded polyline as the walker, including through turns.
export function routeMarkLayout(points, {spacing=3.4, clearance=.85}={}){
  const distances=pathDistances(points);
  const length=distances.at(-1)??0;
  if(points.length<2||length<2*clearance)return [];
  const count=Math.floor((length-2*clearance)/spacing)+1;
  const start=(length-(count-1)*spacing)/2;
  function at(distance){
    const upper=distances.findIndex(value=>value>=distance);
    if(upper<=0)return upper===0?points[0]:points.at(-1);
    const t=(distance-distances[upper-1])/(distances[upper]-distances[upper-1]);
    return points[upper-1].map((value,i)=>value+(points[upper][i]-value)*t);
  }
  return Array.from({length:count},(_,index)=>{
    const distance=start+index*spacing;
    const before=at(distance-.45),after=at(distance+.45);
    const dx=after[0]-before[0],dz=after[2]-before[2];
    const horizontal=Math.hypot(dx,dz)||1;
    return {point:at(distance),facing:[dx/horizontal,dz/horizontal],distance};
  });
}

function buildTrail(THREE,points,width){
  const geometry=new THREE.BufferGeometry();
  const positions=[],edges=[],distances=[],indices=[];
  const routeDistances=pathDistances(points);
  points.forEach(([x,y,z],index)=>{
    const from=points[Math.max(0,index-1)],to=points[Math.min(points.length-1,index+1)];
    const dx=to[0]-from[0],dz=to[2]-from[2];
    const distance=Math.hypot(dx,dz)||1;
    const rightX=-dz/distance*width,rightZ=dx/distance*width;
    positions.push(x-rightX,y+.018,z-rightZ,x+rightX,y+.018,z+rightZ);
    edges.push(-1,1);
    distances.push(routeDistances[index],routeDistances[index]);
    if(index){const next=index*2;indices.push(next-2,next-1,next,next-1,next+1,next);}
  });
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('edge',new THREE.Float32BufferAttribute(edges,1));
  geometry.setAttribute('routeDistance',new THREE.Float32BufferAttribute(distances,1));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{progress:{value:0}},
    side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`
      attribute float edge, routeDistance;
      varying float across, alongRoute;
      void main(){
        across=edge;
        alongRoute=routeDistance;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform float progress;
      varying float across, alongRoute;
      void main(){
        float distance=abs(across);
        float wave=1.0-smoothstep(.6,4.2,abs(mod(alongRoute-progress*1.42+8.5,17.0)-8.5));
        float glow=pow(max(1.0-distance,0.0),1.9)*mix(.30,.57,wave);
        float softness=min(.21,fwidth(across)*.52);
        float core=1.0-smoothstep(0.10,0.28+softness,distance);
        vec3 color=mix(vec3(.25,.48,.88),vec3(.75,.89,1.),core);
        gl_FragColor=vec4(mix(color,vec3(.83,.94,1.),wave*.48),min(.97,glow+core*.67));
      }`
  });
  const ribbon=new THREE.Mesh(geometry,material);
  ribbon.name='Continuous blue route';
  ribbon.renderOrder=2;
  return ribbon;
}

function buildDestinationArrow(THREE,{point,practice}){
  const shape=new THREE.Shape();
  shape.moveTo(0,0);
  shape.lineTo(-.18,.17);
  shape.lineTo(-.061,.17);
  shape.lineTo(-.061,.36);
  shape.lineTo(.061,.36);
  shape.lineTo(.061,.17);
  shape.lineTo(.18,.17);
  shape.closePath();
  const body=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({
    color:0xf8f9fd,toneMapped:false,side:THREE.DoubleSide,depthWrite:false
  }));
  const rim=new THREE.Mesh(body.geometry.clone(),new THREE.MeshBasicMaterial({
    color:0x111c30,toneMapped:false,side:THREE.DoubleSide,depthWrite:false
  }));
  rim.scale.set(1.17,1.13,1);
  rim.position.y=-.028;
  rim.renderOrder=5;
  body.renderOrder=6;
  const arrow=new THREE.Group();
  arrow.add(rim,body);
  arrow.name=practice?'Historical practice chair marker':'Assigned aisle approach marker';
  arrow.position.set(point[0],point[1]+(practice?1.08:.68),point[2]);
  arrow.userData.destination={point:[...point],practice};
  return arrow;
}

export function buildGateRoute(THREE,points,{campus=false,seatTarget}={}){
  const group=new THREE.Group();
  group.name='Ground wayfinding';
  if(points.length<2)return group;
  const trail=buildTrail(THREE,points,campus?.34:.27);
  group.add(trail);
  const marks=routeMarkLayout(points,campus?{spacing:4.4,clearance:1.3}:undefined);
  const shape=new THREE.Shape();
  const width=campus?.52:.38;
  shape.moveTo(-width,-.29);
  shape.lineTo(0,.19);
  shape.lineTo(width,-.29);
  shape.lineTo(width,-.105);
  shape.lineTo(0,.375);
  shape.lineTo(-width,-.105);
  shape.closePath();
  const geometry=new THREE.ShapeGeometry(shape).rotateX(Math.PI/2);
  const material=new THREE.MeshBasicMaterial({
    color:0xffffff,opacity:.94,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,
  });
  let paintMarks,lastDistance;
  if(marks.length){
    const batch=new THREE.InstancedMesh(geometry,material,marks.length);
    const pose=new THREE.Object3D();
    function place(mark,index,size){
      const {point:[x,y,z],facing:[dx,dz]}=mark;
      pose.position.set(x,y+.028,z);
      pose.rotation.y=Math.atan2(dx,dz);
      pose.scale.setScalar(size);
      pose.updateMatrix();
      batch.setMatrixAt(index,pose.matrix);
    }
    marks.forEach((mark,index)=>place(mark,index,1));
    batch.computeBoundingSphere();
    batch.name='Grounded blue directional chevrons';
    batch.renderOrder=3;
    group.add(batch);
    const cool=new THREE.Color(0x5289cb), bright=new THREE.Color(0xf3f8ff), color=new THREE.Color();
    paintMarks=distance=>{
      for(const [index,mark] of marks.entries()){
        const range=Math.abs(mark.distance-distance);
        place(mark,index,THREE.MathUtils.smoothstep(range,.65,2.1));
        const phase=THREE.MathUtils.euclideanModulo(mark.distance-distance*1.42+8.5,17)-8.5;
        const pulse=1-THREE.MathUtils.smoothstep(Math.abs(phase),.6,4.2);
        batch.setColorAt(index,color.copy(cool).lerp(bright,pulse*.87));
      }
      batch.instanceMatrix.needsUpdate=true;
      batch.instanceColor.needsUpdate=true;
    };
  }else{
    geometry.dispose();
    material.dispose();
  }
  group.userData.sampleMotion=distance=>{
    if(distance===lastDistance)return;
    lastDistance=distance;
    trail.material.uniforms.progress.value=distance;
    paintMarks?.(distance);
  };
  group.userData.sampleMotion(0);
  if(seatTarget){
    const arrow=buildDestinationArrow(THREE,seatTarget);
    const landing=new THREE.Mesh(new THREE.RingGeometry(.24,.31,36).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({
      color:0xcfddff,transparent:true,opacity:.87,toneMapped:false,depthWrite:false,side:THREE.DoubleSide
    }));
    landing.name='Aisle destination on the route';
    landing.position.set(seatTarget.point[0],points.at(-1)[1]+.036,seatTarget.point[2]);
    landing.renderOrder=4;
    group.add(landing,arrow);
    // beacon: the large seat arrow shown from the entrance, drawn over the
    // stands so it stays visible from across the stadium.
    // When the seat is outside a narrow (portrait) view, the beacon rides the
    // screen edge and turns sideways to point toward it.
    const seat=new THREE.Vector3(),local=new THREE.Vector3();
    group.userData.faceDestination=(camera,visible,beacon=false)=>{
      arrow.visible=visible;
      landing.visible=visible&&!beacon;
      if(!visible)return;
      for(const part of arrow.children)part.material.depthTest=!beacon;
      const {point,practice}=arrow.userData.destination;
      seat.set(point[0],point[1]+(practice?1.08:.68)*(beacon?2.2:1),point[2]);
      arrow.position.copy(seat);
      arrow.rotation.z=0;
      if(beacon){
        camera.updateMatrixWorld();
        local.copy(seat).applyMatrix4(camera.matrixWorldInverse);
        const tanY=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),tanX=tanY*camera.aspect;
        const depth=-local.z,edge=.72;
        if(depth<1||Math.abs(local.x)>depth*tanX*edge){
          const side=Math.sign(local.x)||1,d=Math.max(10,Math.min(40,Math.hypot(local.x,local.z)));
          const y=-.5*tanY*d; // below the stop card, above the tour controls
          arrow.position.copy(local.set(side*d*tanX*edge,y,-d)).applyMatrix4(camera.matrixWorld);
          arrow.rotation.z=side*Math.PI/2;
        }
      }
      arrow.rotation.y=Math.atan2(camera.position.x-arrow.position.x,camera.position.z-arrow.position.z);
      const distance=camera.position.distanceTo(arrow.position);
      arrow.scale.setScalar(beacon?Math.max(3,Math.min(24,distance*(arrow.rotation.z?.2:.14))):Math.max(.65,Math.min(1.5,distance/4)));
    };
    group.userData.seatTarget=arrow.userData.destination;
  }
  group.userData.motion={spacingMetres:campus?4.4:3.4,direction:'toward destination',count:marks.length,
    continuous:true,from:points[0],to:points.at(-1),seat:group.userData.seatTarget};
  return group;
}

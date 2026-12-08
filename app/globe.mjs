import * as THREE from './assets/three.module.js';
import { campusToGeo, getDashboardPose } from './campus-geo.mjs';
import { DESCENT_START } from './arrival-motion.mjs';

const { clamp, degToRad, lerp } = THREE.MathUtils;
const mix = (time, first, last) => {
  const u = clamp((time - first) / (last - first), 0, 1);
  return u * u * (3 - 2 * u);
};

// Altitude in Earth radii. Log-space interpolation keeps the rate of apparent
// growth continuous while the camera crosses from orbit to city scale.
const orbit = [
  [0,1.98], [100,2.05], [200,2.3], [300,2.78],
  [400,3.4], [500,4.2], [600,4.9], [720,5.9], [850,6.55],
  ...[
    [0,6.55], [400,6.29], [700,5.31], [900,4.23], [1100,2.8], [1270,1.16],
    [1350,.5], [1450,.095], [1550,.019], [1700,.0058], [1940,.0026],
    [2200,.00118], [2460,.00034], [2810,.00018]
  ].map(([time,height]) => [DESCENT_START+time,height])
].map(([time,height]) => [time,Math.log(height)]);

function altitude(time) {
  const index = orbit.findIndex(([end]) => end > time);
  if (index < 1) return Math.exp(orbit[index === 0 ? 0 : orbit.length - 1][1]);
  const [start, a] = orbit[index - 1];
  const [end, b] = orbit[index];
  const duration = end - start;
  const slope = (b - a) / duration;
  const tangent = (one, two) => one * two > 0 ? 2 * one * two / (one + two) : 0;
  const prior = orbit[index - 2];
  const next = orbit[index + 1];
  const m0 = prior ? tangent(slope, (a - prior[1]) / (start - prior[0])) : slope;
  const m1 = next ? tangent(slope, (next[1] - b) / (next[0] - end)) : slope;
  const u = (time - start) / duration;
  const u2 = u * u;
  const u3 = u2 * u;
  return Math.exp((2*u3-3*u2+1)*a + (u3-2*u2+u)*duration*m0 + (-2*u3+3*u2)*b + (u3-u2)*duration*m1);
}

// A point on Three's equirectangular SphereGeometry, with geographic north up.
function radial(latitude, longitude) {
  const lat = degToRad(latitude);
  const lon = degToRad(longitude);
  return new THREE.Vector3(Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon));
}

function detailMesh(map, [west, south, east, north], offset) {
  const material = new THREE.MeshStandardMaterial({
    map, color:0x8296b6, transparent:true, depthWrite:false, roughness:1
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float terrain = dot(diffuseColor.rgb,vec3(.213,.715,.072));
      diffuseColor.rgb = mix(diffuseColor.rgb,terrain * vec3(.78,.93,1.11),.23);
      vec2 edge = min(vMapUv, 1.0 - vMapUv);
      diffuseColor.a *= smoothstep(0.0, 0.13, min(edge.x, edge.y));
    `);
  };
  const geometry = new THREE.SphereGeometry(1+offset,48,48,degToRad(west+180),
    degToRad(east-west),degToRad(90-north),degToRad(north-south));
  return new THREE.Mesh(geometry,material);
}

export function createGlobe(container, reduced) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias:true,alpha:true});
  } catch {
    return {available:false,start(){},sample(){},refresh(){},dispose(){}};
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .83;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(39,1,.001,32);
  const motionTarget = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
  const motionLayer = new THREE.Scene();
  const motionCamera = new THREE.Camera();
  const motionPlane = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms:{image:{value:motionTarget.texture},strength:{value:0}},
    depthTest:false,
    vertexShader:`varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 screen;
      uniform sampler2D image;
      uniform float strength;
      void main() {
        vec4 trail=vec4(0.0);
        for (int i=0; i<9; i++) {
          float phase=float(i)/8.0;
          vec2 uv=mix(screen,vec2(.5),phase * strength);
          trail+=texture2D(image,uv)/9.0;
        }
        gl_FragColor=trail;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  motionPlane.frustumCulled=false;
  motionLayer.add(motionPlane);
  const globe = new THREE.Group();
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1,192,112),
    new THREE.MeshStandardMaterial({color:0x688eae,roughness:1}));
  const closeHaze={value:0};
  const welcomeGrade={value:0};
  const gulfGrade={value:0};
  earth.material.onBeforeCompile=shader=>{
    shader.uniforms.closeHaze=closeHaze;
    shader.uniforms.welcomeGrade=welcomeGrade;
    shader.uniforms.gulfGrade=gulfGrade;
    shader.fragmentShader='uniform float closeHaze;\nuniform float welcomeGrade;\nuniform float gulfGrade;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        float water=smoothstep(.013,.12,diffuseColor.b-diffuseColor.r);
        diffuseColor.rgb+=vec3(.006,.027,.067)*water;
      `)
      .replace('#include <opaque_fragment>',`
        float limb=pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),2.2);
        float upperRight=smoothstep(-.45,.85,normal.x+.76*normal.y);
        vec3 orbitRim=mix(vec3(.035,.104,.197),vec3(.022,.064,.123),welcomeGrade);
        outgoingLight+=orbitRim*limb*upperRight;
        float sea=smoothstep(.004,.038,diffuseColor.b-diffuseColor.r);
        float lightness=dot(outgoingLight,vec3(.213,.715,.072));
        vec3 ocean=mix(outgoingLight,lightness*vec3(.67,.92,1.02),.70)*.82;
        vec3 land=mix(outgoingLight,lightness*vec3(.85,.94,1.08),.23);
        outgoingLight=mix(outgoingLight,mix(land,ocean,sea),welcomeGrade);
        vec3 gulfTint=mix(vec3(.92,.97,1.06),vec3(.62,.86,1.12),sea);
        outgoingLight=mix(outgoingLight,outgoingLight*gulfTint,.7*gulfGrade);
        outgoingLight+=mix(vec3(.012,.047,.102),vec3(.010,.035,.078),gulfGrade)*closeHaze;
        #include <opaque_fragment>
      `);
  };
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.0018,128,80),
    new THREE.MeshLambertMaterial({transparent:true,depthWrite:false,opacity:0}));
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.086,96,56),
    new THREE.ShaderMaterial({
      side:THREE.BackSide,transparent:true,depthWrite:false,
      uniforms:{welcomeGrade},
      vertexShader:'varying vec3 n; varying vec3 toward; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); toward=normalize(-p.xyz); gl_Position=projectionMatrix*p;}',
      fragmentShader:`
        varying vec3 n;
        varying vec3 toward;
        uniform float welcomeGrade;
        void main(){
          vec3 ray=normalize(n);
          float depth=abs(dot(ray,normalize(toward)));
          float rim=smoothstep(.11,.44,depth)*(1.-smoothstep(.42,.77,depth));
          float side=smoothstep(-.85,.85,ray.x+ray.y*.42);
          // Fade the wider welcome halo continuously up to the edge of the shell.
          float welcomeHalo=smoothstep(0.0,.60,depth)*(.045+.16*side);
          vec3 color=mix(vec3(.25,.51,.84),vec3(.21,.40,.66),welcomeGrade);
          gl_FragColor=vec4(color,mix(rim*(.09+.57*side),welcomeHalo,welcomeGrade));
        }
      `
    }));
  clouds.renderOrder=1;
  atmosphere.renderOrder=4;
  globe.add(earth,clouds,atmosphere);
  const sky = new THREE.HemisphereLight(0x9fc8ff,0x2c507e,.92);
  const sunlight = new THREE.DirectionalLight(0xd4eaff,2.64);
  scene.add(globe,sky,sunlight);
  container.append(renderer.domElement);

  let disposed = false;
  let flying = false;
  let frame = 0;
  let lastTime = 0;
  let lastSmear = 0;
  let departureLongitude = 25;
  const opened = performance.now();
  const assets = [earth,clouds,atmosphere];
  const regional = [];
  const loader = new THREE.TextureLoader();
  function load(url, apply) {
    loader.load(url, map => {
      if (disposed) { map.dispose(); return; }
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
      apply(map);
      if (reduced() || flying) render(lastTime,lastSmear);
    });
  }
  load('./assets/earth.jpg', map => {
    earth.material.map=map;
    earth.material.color.set(0xffffff);
    earth.material.needsUpdate=true;
    container.dataset.texture='loaded';
  });
  load('./assets/earth-clouds.png', map => {
    clouds.material.map=map;
    clouds.material.needsUpdate=true;
  });
  for (const [file,bounds,height,order] of [
    ['dhahran-region.jpg',[49.7,25.8,50.8,26.8],.000001,2],
    ['dhahran-sentinel.jpg',[50.087,26.248,50.215,26.368],.000002,3]
  ]) load('./assets/'+file, map => {
    const mesh=detailMesh(map,bounds,height);
    mesh.renderOrder=order;
    globe.add(mesh);
    assets.push(mesh);
    regional.push(mesh);
  });

  function resize() {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    renderer.setSize(container.clientWidth,container.clientHeight,false);
    const fit=Math.min(1,1100/Math.max(container.clientWidth,container.clientHeight));
    motionTarget.setSize(Math.round(container.clientWidth*fit),Math.round(container.clientHeight*fit));
    render(lastTime,lastSmear);
  }

  function render(time,smear=0) {
    if (disposed) return;
    lastTime=time;
    lastSmear=smear;
    const portrait = camera.aspect < .95;
    const [x,,z] = getDashboardPose(portrait).look;
    const { latitude, longitude } = campusToGeo(x,z);
    const ascent=flying?mix(time,0,650):0;
    const descent=time-DESCENT_START;
    const turn=mix(descent,-280,1420);
    const idleHeight=portrait?2.05:1.98;
    const height=flying?altitude(time)+(idleHeight-1.98)*(1-ascent):idleHeight;
    const lat=flying?lerp(23,latitude,turn):23;
    const gulfApproach=.42*mix(descent,1320,1540)*(1-mix(descent,1640,1970));
    const welcomeLongitude = 25 + (reduced() ? 0 : 7 * Math.sin(time / 11000));
    const lon=flying?lerp(departureLongitude-5*mix(time,500,1000),longitude,turn)+gulfApproach:welcomeLongitude;
    const outward=radial(lat,lon);
    const north=radial(lat+.035,lon).addScaledVector(outward,-1).normalize();
    const right=new THREE.Vector3().crossVectors(north,outward);
    const bank=flying?lerp(-.13,0,mix(descent,670,2000))+.08*mix(descent,750,1160)*(1-mix(descent,1160,2000)):-.13;
    camera.position.copy(outward).multiplyScalar(1+height);
    camera.up.copy(north).applyAxisAngle(outward,bank);
    camera.near=Math.max(.000012,Math.min(.05,height*.075));
    camera.fov=portrait?lerp(50,44,ascent):39;
    camera.clearViewOffset();
    if (ascent<1) {
      const side=(portrait?0:(document.dir==='rtl'?1:-1)*.165)*(1-ascent);
      const lift=(portrait?.18:-.014)*(1-ascent);
      const width=container.clientWidth;
      const height=container.clientHeight;
      if (width && height) camera.setViewOffset(width,height,side*width,lift*height,width,height);
    }
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    atmosphere.visible=height>.7;
    atmosphere.scale.setScalar(lerp(1.04,1,ascent));
    welcomeGrade.value=1-ascent;
    closeHaze.value=flying?mix(descent,1310,1510)*(1-mix(descent,1600,1920)):0;
    gulfGrade.value=flying?mix(descent,1440,1920):0;
    clouds.visible=height>.004&&!!clouds.material.map;
    for (const mesh of regional) {
      const local=mesh.renderOrder===3;
      mesh.material.opacity=flying?mix(descent,local?1510:1370,local?1930:1690):0;
      mesh.visible=mesh.material.opacity>0;
    }
    clouds.material.opacity=lerp(.52,.77,ascent)*(flying?1-mix(descent,1220,1540):1);
    sunlight.position.copy(outward).multiplyScalar(.97).addScaledVector(right,lerp(1.05,1.37,ascent)).addScaledVector(north,.71);
    sunlight.color.setRGB(lerp(.97,.66,ascent),lerp(.91,.82,ascent),lerp(.84,1,ascent));
    sunlight.intensity=lerp(2.66,lerp(3.12,1.48,mix(descent,1290,1610)),ascent);
    sky.intensity=lerp(.89,lerp(1.12,.95,mix(descent,1410,2070)),ascent);
    renderer.toneMappingExposure=flying
      ? 1.05 - .22*mix(time,480,760)*(1-mix(descent,850,1100))
        - .32*mix(descent,1160,1360)*(1-mix(descent,1460,1590))
        + .24*mix(descent,1500,1680)*(1-mix(descent,1780,2230))
      : 1.05;
    if (smear>.01) {
      renderer.setRenderTarget(motionTarget);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      motionPlane.material.uniforms.strength.value=smear;
      renderer.render(motionLayer,motionCamera);
    } else {
      renderer.render(scene,camera);
    }
  }
  function idle(now) {
    frame=0;
    if (flying||disposed) return;
    render(now-opened);
    if (!reduced()) frame=requestAnimationFrame(idle);
  }
  resize();
  window.addEventListener('resize',resize);
  frame=requestAnimationFrame(idle);
  return {
    available:true,
    start() {
      departureLongitude=25+(reduced()?0:7*Math.sin(lastTime/11000));
      flying=true;
      cancelAnimationFrame(frame);
      frame=0;
      render(0);
    },
    sample(time,smear) { if (flying) render(time,smear); },
    refresh() { render(lastTime,lastSmear); },
    dispose() {
      if (disposed) return;
      disposed=true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',resize);
      for (const mesh of assets) {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
      motionPlane.geometry.dispose();
      motionPlane.material.dispose();
      motionTarget.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

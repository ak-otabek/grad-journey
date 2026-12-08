import { openFootprints } from './assets/approach-footprints.mjs';
import { buildings as mappedBuildings, streets, surfaces, treeRows } from './assets/dhahran-osm.mjs';
import { ARRIVAL_WALK, CAMPUS_POINTS, building60Parts, campusGround as groundHeight, campusToGeo, metresToCampus } from './campus-geo.mjs';

const GATE_X = 90;
const GATE_Z = 32;
const FORWARD_X = 0.882;
const FORWARD_Z = 0.471;
const TRACK_FOOTPRINTS = new Set([550001511, 709258333, ...building60Parts, 1376858822]);
const TAU = Math.PI * 2;

export const approachLandmarks = CAMPUS_POINTS;

const aerialExtent = { west: 50.087, north: 26.368, east: 50.215, south: 26.248 };

export async function loadCampusAerial(THREE) {
  const url = new URL('./assets/dhahran-sentinel.jpg', import.meta.url).href;
  const texture = await new THREE.TextureLoader().loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function aerialSurface(THREE, texture) {
  const surface = new THREE.MeshStandardMaterial({
    name: 'Dhahran aerial mosaic',
    map: texture,
    color: 0xd5d1cc,
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 6,
  });
  surface.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vGroundMetres;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGroundMetres = position.xz;');
    shader.fragmentShader = 'varying vec2 vGroundMetres;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // Pixel-averaged aggregate for the metres between aerial pixels at street level.
      vec2 grit = vGroundMetres * 17.;
      float speck = fract(sin(dot(floor(grit), vec2(15.73, 71.21))) * 15947.3);
      float grainWeight = 1. - smoothstep(.16, 1.15, length(fwidth(grit)));
      float lightness = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
      diffuseColor.rgb = mix(vec3(lightness) * vec3(1.05, .98, .88), diffuseColor.rgb, .61);
      diffuseColor.rgb *= mix(1., mix(.79, 1.16, speck), grainWeight);
    `);
  };
  return surface;
}

function generator(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function approachPoint(offset, depth) {
  const x = GATE_X + FORWARD_Z * offset + FORWARD_X * depth;
  const z = GATE_Z - FORWARD_X * offset + FORWARD_Z * depth;
  return [x, z];
}

function clearanceFromWalk([x, z]) {
  return Math.min(...ARRIVAL_WALK.slice(1).map(([bx, bz], i) => {
    const [ax, az] = ARRIVAL_WALK[i];
    const dx = bx - ax;
    const dz = bz - az;
    const fraction = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * fraction, z - az - dz * fraction);
  }));
}

function average(points) {
  const [x, z] = points.reduce(([xSum, zSum], [x, z]) => [xSum + x, zSum + z], [0, 0]);
  return [x / points.length, z / points.length];
}

// The coarse undulation is the same for every surface family, and each family
// always uses the same seed, so both are computed once per page.
let coarseField = null;
const surfaceCanvases = new Map();
function coarseSurface() {
  if (coarseField) return coarseField;
  coarseField = new Float64Array(512 * 512);
  for (let y = 0; y < 512; y += 1) {
    const bend = Math.sin(y * 0.05) * 1.2, swell = Math.cos(y * 0.062);
    for (let x = 0; x < 512; x += 1) {
      coarseField[y * 512 + x] = Math.sin(x * 0.071 + bend) * swell * 3
        + Math.sin(x * 0.102 - y * 0.121) * 2 + Math.sin(x * 0.19 - y * 0.27) * 1.5;
    }
  }
  return coarseField;
}

function makeSurfaceCanvas(THREE, family) {
  if (!globalThis.document?.createElement) return null;
  const canvas = surfaceCanvases.get(family) ?? paintSurface(family);
  surfaceCanvases.set(family, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = `Original procedural ${family}`;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 12;
  return texture;
}

function paintSurface(family) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const raw = ctx.createImageData(512, 512);
  const rng = generator(913 + family.length * 29);
  const colors = {
    pavers: [191, 181, 163], concrete: [185, 177, 162], asphalt: [108, 108, 106],
    sand: [169, 141, 108], gravel: [152, 123, 94], polished: [170, 161, 145],
    turf: [115, 128, 82],
  };
  const channels = colors[family];
  const field = coarseSurface();
  for (let y = 0; y < 512; y += 1) {
    for (let x = 0; x < 512; x += 1) {
      const index = (y * 512 + x) * 4;
      const coarse = field[y * 512 + x];
      const fine = (rng() - 0.5) * (family === 'asphalt' ? 35 : 23);
      let value = (coarse + fine) * (family === 'polished' ? 0.42 : 1);
      if (family === 'pavers') {
        const course = Math.floor(y / 128);
        const xModulo = (x + (course % 2) * 85) % 170;
        const edge = Math.min(xModulo, 170 - xModulo, y % 128, 128 - (y % 128));
        value += Math.sin(course * 3 + Math.floor((x + (course % 2) * 85) / 170) * 7) * 9;
        if (edge < 3) value -= 42;
        if (edge === 3) value += 12;
      }
      for (let channel = 0; channel < 3; channel += 1) raw.data[index + channel] = channels[channel] + value;
      raw.data[index + 3] = 255;
    }
  }
  ctx.putImageData(raw, 0, 0);
  if (family === 'asphalt' || family === 'gravel') {
    for (let i = 0; i < 2800; i += 1) {
      const diameter = 0.5 + rng() * 2.3;
      const alpha = rng() * 0.27 + 0.04;
      ctx.fillStyle = rng() > 0.42 ? `rgba(226,196,154,${alpha})` : `rgba(25,22,18,${alpha})`;
      ctx.fillRect(rng() * 512, rng() * 512, diameter * 1.65, diameter);
    }
  }
  return canvas;
}

function signCanvas(THREE, title, english, plaque, panelAspect) {
  if (!globalThis.document?.createElement) return null;
  const canvas = document.createElement('canvas');
  canvas.height = 320;
  // The single-line gate fascia is much wider than the bilingual plaques.
  canvas.width = title ? 1536 : Math.round(canvas.height * panelAspect);
  const context = canvas.getContext('2d');
  const signX = value => value * canvas.width / 1536;
  context.save();
  context.scale(canvas.width / 1536, 1);
  context.fillStyle = '#102624';
  context.fillRect(0, 0, 1536, 320);
  context.strokeStyle = '#726b42';
  context.lineWidth = 3;
  context.strokeRect(8, 8, 1520, 304);
  context.fillStyle = '#203933';
  for (let x = 22; x < 1500; x += 4) {
    context.globalAlpha = 0.19 + 0.12 * Math.sin(x * 0.4);
    context.fillRect(x, 9, 1, 302);
  }
  context.restore();
  context.fillStyle = '#f3e8ce';
  context.textAlign = 'center';
  context.direction = 'rtl';
  context.font = 'bold 116px Arial';
  context.fillText(title, 772, 143, plaque ? 1030 : 1370);
  context.direction = 'ltr';
  context.font = title ? 'bold 45px Arial' : 'bold 119px Arial';
  context.fillText(english, signX(title ? 772 : 760), title ? 235 : 199, signX(plaque ? 1040 : 1370));
  if (plaque) {
    context.fillStyle = '#c4a56e';
    context.fillRect(signX(1195), 39, signX(302), 239);
    context.fillStyle = '#14201b';
    context.font = title ? 'bold 118px Arial' : 'bold 207px Arial';
    if (!title) context.textBaseline = 'middle';
    context.fillText(plaque, signX(1345), title ? 193 : 162, signX(235));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = `Original sign · ${english}`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 12;
  return texture;
}

export function buildApproach(THREE, aerialTexture) {
  const root = new THREE.Group();
  root.name = 'KFUPM Stadium approaches and campus';
  root.userData.source = 'Organizer gate and seating plans, EOxCloudless by EOX IT Services GmbH (modified Copernicus Sentinel data 2016 & 2017), and OpenStreetMap contributors (ODbL).';
  root.userData.limit = 'OSM footprints and road axes use a shared local projection. Terrain, building heights, gate architecture and local walks are illustrative.';
  const materials = {};
  function surface(name, color, roughness, family, options = {}) {
    const map = family ? makeSurfaceCanvas(THREE, family) : null;
    const material = new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : color,
      roughness,
      map,
      ...options,
    });
    material.name = name;
    return material;
  }

  materials.sand = surface('Arid loam', 0xa88b6a, 1, 'sand', { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 6 });
  materials.aerial = aerialTexture ? aerialSurface(THREE, aerialTexture) : materials.sand;
  materials.stone = surface('Recessed sand-cast concrete', 0xb8b0a3, 0.86, 'concrete');
  materials.paving = surface('Bedded honed sandstone pavers', 0xc5aa8b, 0.79, 'pavers');
  materials.road = surface('Weathered aggregate asphalt', 0x726963, 0.95, 'asphalt', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  materials.apron = surface('Dark asphalt at the east entrance', 0x44494b, 0.84, 'asphalt', { color: 0xadb7b4 });
  materials.plazaStone = surface('Cool honed plaza paving', 0xaca497, 0.63, 'pavers');
  materials.gravel = surface('Rust-coloured dry bed gravel', 0x987956, 0.98, 'gravel');
  materials.polished = surface('Honed curb limestone', 0xac987d, 0.72, 'polished');
  materials.joint = surface('Expansion joints', 0x544c46, 0.97);
  materials.chalk = surface('Warm-white roadway markings', 0xddccab, 0.69);
  materials.curb = surface('Grey curb stone', 0x9a8e7a, 0.85);
  materials.yellow = surface('Warm tactile strips and kerb paint', 0xbe9f59, 0.8);
  materials.rail = surface('Dark bronze framing', 0x363a32, 0.37, null, { metalness: 0.52 });
  materials.chrome = surface('Brushed steel', 0x9aa3a0, 0.31, null, { metalness: 0.48 });
  materials.soil = surface('Dark earth in planted terraces', 0x635442, 1);
  materials.mapDrive = surface('Mapped road asphalt', 0x756f66, .96, 'asphalt', { color: 0xc1beb7 });
  materials.mapParking = surface('Mapped surface parking', 0x888073, .96, 'asphalt', { color: 0xcbc6ba });
  materials.mapWalk = surface('Mapped footpath paving', 0xa29a85, .91, 'concrete', { color: 0xbcb4a3 });
  materials.mapPlanting = surface('Mapped planted ground', 0x6d7352, .98, 'turf');
  materials.mapField = surface('Mapped playing field', 0x717b4d, .97, 'turf', { color: 0xd1dfc8 });
  materials.mapCourt = surface('Mapped hard court', 0x9b876d, .91, 'concrete', { color: 0xa7977e });
  materials.slat = surface('Unpolished canopy bronze', 0x7a5e3f, 0.55, null, { metalness: 0.33 });
  materials.warm = surface('Warm arrival lighting', 0xe2bc78, 0.48, null, { emissive: 0xf5c17a, emissiveIntensity: 1.05 });
  materials.trunk = surface('Date-palm trunk with diamond scars', 0xffffff, 0.98, null, { vertexColors: true });
  materials.leaf = surface('Date-palm fronds', 0xffffff, 0.84, null, { vertexColors: true, side: THREE.DoubleSide });
  materials.accent = surface('Stadium wayfinding enamel', 0x18403b, 0.54);
  materials.glass = surface('Cool reflective glazing', 0x3b5966, 0.23, null, { metalness: 0.48 });
  materials.litGlass = surface('Illuminated lobby glass', 0x517273, 0.32, null, { emissive: 0x897141, emissiveIntensity: 0.21 });
  materials.dark = surface('Deep shadow bays', 0x233333, 0.91);
  materials.tyre = surface('Road tyres', 0x202626, 0.92);
  materials.roofs = [0xbcb3a1, 0xaaa497, 0xb3aa9b, 0xa49f92].map((value, i) => surface(`Roof tone ${i + 1}`, value, 0.91));
  materials.walls = [0xb9b1a5, 0xa8a398, 0xb8b4ab, 0xa49d91, 0xafa597].map((value, i) => surface(`Wall tone ${i + 1}`, value, 0.9));
  materials.bush = [0x566135, 0x465637, 0x636546, 0x697344].map((value, i) => surface(`Clipped shrubs ${i + 1}`, value, 0.88));
  materials.grass = [0x6c6a3b, 0x827243, 0x817f47, 0x59613d].map((value, i) => surface(`Hardy ornamental grasses ${i + 1}`, value, 0.93, null, { side: THREE.DoubleSide }));
  materials.automotive = [0xc4c3b7, 0xa7a9aa, 0x8c918d, 0x353f42, 0x694d43].map((value, i) => surface(`Parked car paint ${i + 1}`, value, 0.33, null, { metalness: 0.28 }));
  materials.clothes = [0xddd5c2, 0x293331, 0x40393c, 0xa57e63, 0x314b5b, 0x6a594a].map((value, i) => surface(`Illustrative visitor fabric ${i + 1}`, value, 0.94));
  materials.skin = [0xb18a65, 0x8d604a, 0x6c4a38].map((value, i) => surface(`Illustrative visitor skin ${i + 1}`, value, 0.92));

  // A single breeze carries through the venue. The per-vertex flexibility
  // leaves crowns, trunks and planted roots in place while tips respond.
  const windTime = { value: 0 };
  root.userData.sampleWind = seconds => { windTime.value = Math.max(0, Number(seconds) || 0); };
  const windVertex = `
    float breezePhase = uCampusWindTime * 1.14 - position.x * .031 - position.z * .020;
    float breezeGust = .72 + .28 * sin(uCampusWindTime * .43 - position.x * .009);
    float breeze = sin(breezePhase + plantWind.y) * breezeGust;
    float flutter = sin(uCampusWindTime * 3.12 + plantWind.w) *
                    sin(uCampusWindTime * .79 + plantWind.y);
    transformed.xz += vec2(.72, -.69) * plantWind.x * breeze;
    transformed.xz += vec2(.69, .72) * plantWind.z * flutter;
    transformed.y += plantWind.x * .17 * sin(breezePhase + plantWind.y + .8);
  `;
  for (const material of [materials.leaf, ...materials.bush, ...materials.grass]) {
    material.userData.wind = true;
    material.onBeforeCompile = shader => {
      shader.uniforms.uCampusWindTime = windTime;
      shader.vertexShader = 'uniform float uCampusWindTime; attribute vec4 plantWind;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + windVertex);
    };
    material.customProgramCacheKey = () => 'campus-coordinated-wind-v1';
  }
  // Use the same distant haze as the sky so both the raster and the mapped
  // roads dissolve together before the camera limit, even in a high view.
  for (const material of new Set(Object.values(materials).flat())) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          float distantHaze = smoothstep(1750., 2750., length(vViewPosition));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, distantHaze);
        #endif
      `);
    };
    material.customProgramCacheKey = () => key + '/distant-campus-haze';
  }

  const matrix = new THREE.Matrix4();
  const translation = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scaling = new THREE.Vector3();
  const rotation = new THREE.Euler();
  const batches = new Map();
  const boxGeometry = new THREE.BoxGeometry().toNonIndexed();
  const cylinderGeometries = {};
  const sphereGeometry = new THREE.SphereGeometry(1, 10, 6).toNonIndexed();
  const shrubGeometry = new THREE.IcosahedronGeometry(1, 1);
  const distantTreeGeometry = new THREE.DodecahedronGeometry(1);
  const contactPositions = [];
  const contactColors = [];
  function place(geo, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, yaw = 0, pitch = 0, roll = 0, cast = true) {
    if (geo.index) geo = geo.toNonIndexed();
    translation.set(x, y, z);
    rotation.set(pitch, yaw, roll, 'YXZ');
    quaternion.setFromEuler(rotation);
    scaling.set(sx, sy, sz);
    matrix.compose(translation, quaternion, scaling);
    const key = `${material.id}/${cast}`;
    if (!batches.has(key)) batches.set(key, { material, cast, entries: [], count: 0 });
    const batch = batches.get(key);
    batch.count += geo.attributes.position.count;
    batch.entries.push({ geo, matrix: matrix.clone() });
  }

  const box = (x, y, z, w, h, d, mat, yaw = 0, cast = true) => place(boxGeometry, mat, x, y, z, w, h, d, yaw, 0, 0, cast);
  const sphere = (x, y, z, sx, sy, sz, mat, yaw = 0, cast = true) => place(sphereGeometry, mat, x, y, z, sx, sy, sz, yaw, 0, 0, cast);
  function cylinder(x, y, z, top, bottom, height, mat, yaw = 0, pitch = 0, roll = 0, cast = true, segments = 10) {
    const key = `${top}/${bottom}/${segments}`;
    const geo = cylinderGeometries[key] ??= new THREE.CylinderGeometry(top, bottom, 1, segments).toNonIndexed();
    place(geo, mat, x, y, z, 1, height, 1, yaw, pitch, roll, cast);
  }

  function groundPolygon(points, y, mat, uvSpan = 1.5) {
    const outline = new THREE.Shape(points.map(([x,z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(outline);
    geo.rotateX(-Math.PI * 0.5);
    const positions = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      uv.setXY(i, x / uvSpan, z / uvSpan);
      positions.setY(i, typeof y === 'function' ? y(x, z) : y);
    }
    place(geo, mat, 0, 0, 0, 1, 1, 1, 0, 0, 0, false);
  }

  function spanBox(a, b, y, width, height, mat, cast = false) {
    const x = b[0] - a[0];
    const z = b[1] - a[1];
    if (Math.hypot(x, z) < 0.02) return;
    box((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.hypot(x, z), height, width, mat, -Math.atan2(z, x), cast);
  }

  function contactPatch(x, z, radiusX, radiusZ, opacity, yaw = 0, elevation = .05) {
    // Low contact shadows support depth at modest shadow-map resolution.
    const rotate = (px, pz) => [x + px * Math.cos(yaw) + pz * Math.sin(yaw), elevation,
      z - px * Math.sin(yaw) + pz * Math.cos(yaw)];
    const segments = 16;
    for (let segment = 0; segment < segments; segment += 1) {
      const theta = segment * TAU / segments;
      const next = (segment + 1) * TAU / segments;
      contactPositions.push(x, elevation, z, ...rotate(Math.cos(next) * radiusX, Math.sin(next) * radiusZ),
        ...rotate(Math.cos(theta) * radiusX, Math.sin(theta) * radiusZ));
      contactColors.push(0.11,0.10,0.08,opacity, 0.11,0.10,0.08,0, 0.11,0.10,0.08,0);
    }
  }

  function polyline(points, width) {
    return points.map((point, i) => {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dz = next[1] - prev[1];
      const extent = Math.hypot(dx, dz) || 1;
      return [[point[0] - dz / extent * width / 2, point[1] + dx / extent * width / 2],
        [point[0] + dz / extent * width / 2, point[1] - dx / extent * width / 2]];
    });
  }

  function curveGuide(points, segments = 60) {
    return new THREE.CatmullRomCurve3(points.map(([x,z]) => new THREE.Vector3(x, 0, z)))
      .getPoints(segments).map(({ x, z }) => [x, z]);
  }

  function road(guide, width, laneDash = true) {
    const points = curveGuide(guide, guide.length * 6);
    const edges = polyline(points, width);
    const shoulder = polyline(points, width + 2.3);
    for (let i = 1; i < edges.length; i += 1) {
      for (const [ribbon, lift, material, uvSize] of [
        [shoulder, .13, materials.gravel, 3.5], [edges, .21, materials.road, 6],
      ]) {
        groundPolygon([...ribbon[i - 1], ...ribbon[i].toReversed()], (x, z) => groundHeight(x, z) + lift, material, uvSize);
      }
      const [x, z] = points[i];
      const height = Math.max(-.005, groundHeight(x, z) + .215);
      for (const side of [0, 1]) spanBox(edges[i - 1][side], edges[i][side], height + .028, .22, .088, materials.curb);
      if (laneDash && i % 2) {
        const a = points[i - 1];
        const b = points[i];
        spanBox(a, [a[0] * 0.6 + b[0] * 0.4, a[1] * 0.6 + b[1] * 0.4], height + .012, .095, .01, materials.chalk);
      }
    }
  }

  function terrain() {
    const geo = new THREE.PlaneGeometry(6700, 6700, 256, 256);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeight(x, z));
      if (aerialTexture) {
        const { latitude, longitude } = campusToGeo(x, z);
        uv.setXY(i, (longitude - aerialExtent.west) / (aerialExtent.east - aerialExtent.west),
          (latitude - aerialExtent.south) / (aerialExtent.north - aerialExtent.south));
      } else {
        uv.setXY(i, x / 17, z / 17);
      }
    }
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, materials.aerial);
    terrain.name = 'Campus · Georeferenced ground';
    terrain.receiveShadow = true;
    root.add(terrain);

    function oval(radius, straight) {
      const points = [];
      for (let i = -21; i <= 21; i += 1) {
        const theta = i / 21 * Math.PI / 2;
        points.push([straight + Math.cos(theta) * radius, Math.sin(theta) * radius]);
      }
      for (let i = 21; i >= -21; i -= 1) {
        const theta = i / 21 * Math.PI / 2;
        points.push([-straight - Math.cos(theta) * radius, Math.sin(theta) * radius]);
      }
      return points;
    }

    groundPolygon(oval(70, 34), -0.087, materials.polished, 4);
    const curb = oval(69, 34);
    for (let i = 0; i < curb.length; i += 1) {
      const a = curb[i];
      const b = curb[(i + 1) % curb.length];
      spanBox(a, b, -0.045, 0.28, 0.11, materials.stone);
    }
    // Principal road axes traced from the OSM University Boulevard, Schools Road and Academic Belt Road ways.
    const roads = [
      [10, [[-550,66],[-533,40],[-450,-26],[-350,-103],[-297,-151],[-256,-155],[-160,-167],[-89,-177],[-52,-178],[9,-168],[40,-160],[113,-132],[169,-107],[232,-73],[395,23],[528,93],[643,170],[691,191],[738,191]]],
      [10, [[-565,46],[-545,27],[-496,-13],[-386,-98],[-326,-145],[-297,-161],[-255,-168],[-161,-179],[-51,-191],[-8,-188],[49,-172],[100,-152],[182,-116],[246,-83],[348,-23],[444,30],[551,90],[651,162],[705,178],[734,175]]],
      [7, [[181,-116],[168,-107],[142,-39],[127,10],[118,27],[104,45],[87,60],[28,97],[6,109],[-45,131],[-66,141],[-82,157],[-91,175],[-96,198],[-108,327],[-117,343],[-145,388]]],
      [7, [[182,-116],[163,-59],[149,-20],[132,19],[119,40],[103,58],[77,76],[25,107],[9,116],[-46,139],[-65,151],[-79,168],[-86,189],[-90,224],[-101,331],[-110,347],[-145,388]]],
      [7, [[-240,-566],[-275,-523],[-306,-472],[-338,-360],[-346,-324],[-334,-284],[-314,-252],[-305,-177],[-295,-111],[-275,-69],[-245,-23],[-230,11],[-225,52],[-219,116],[-215,146],[-226,206],[-246,253],[-273,291],[-320,339],[-379,368],[-449,401],[-520,406],[-680,404],[-810,403],[-862,381],[-899,244],[-929,202],[-994,147],[-1146,-2],[-1227,-91],[-1265,-240],[-1252,-348],[-1239,-426]]],
      [5.5, [[126,52],[132,60],[140,69],[153,57],[175,41],[192,40],[204,53],[231,102],[255,147],[262,160],[245,171],[219,123],[206,116]]],
      [5, [[140,69],[137,75],[134,89],[134,95],[161,142],[194,124]]],
      [5, [[153,57],[183,105],[194,124],[206,116],[231,102]]],
      [5, [[-216,29],[-188,27],[-174,16],[-160,-7],[-146,-22],[-131,-34],[-93,-79],[-91,-86],[-97,-98],[-111,-99],[-118,-93]]],
    ];
    for (const [width, points] of roads.slice(0, 5)) road(points.map(metresToCampus), width);
    for (const [width, points] of roads.slice(5)) road(points, width, false);
    drawMappedHardscape();
  }

  // The local venue already has authored curb cuts and access geometry. Mapped
  // fills and centre lines provide the surrounding network in the same frame.
  function drawMappedHardscape() {
    const materialFor = {
      parking: materials.mapParking, planted: materials.mapPlanting, field: materials.mapField, court: materials.mapCourt,
    };
    for (const [, kind, ring] of surfaces) {
      const points = ring.map(metresToCampus);
      const [x, z] = average(points);
      if (Math.hypot(Math.max(0, Math.abs(x) - 34), z) < 85) continue;
      groundPolygon(points, (px, pz) => groundHeight(px, pz) + .045, materialFor[kind], 7);
    }
    for (const [, kind, width, line] of streets) {
      const points = line.map(metresToCampus);
      const edges = polyline(points, width);
      const pavement = kind === 'walk';
      const lift = pavement ? .1 : .078;
      for (let i = 1; i < edges.length; i += 1) {
        const x = (points[i - 1][0] + points[i][0]) / 2;
        const z = (points[i - 1][1] + points[i][1]) / 2;
        if (Math.hypot(Math.max(0, Math.abs(x) - 34), z) < 94) continue;
        groundPolygon([...edges[i - 1], ...edges[i].toReversed()], (px, pz) => groundHeight(px, pz) + lift,
          pavement ? materials.mapWalk : materials.mapDrive, 5);
      }
    }
  }

  function campusBuilding(points, height, wall, roof, base = null, details = false, label = null, service = false) {
    const center = average(points);
    const y = base ?? groundHeight(...center);
    const outline = new THREE.Shape(points.map(([x,z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI * 0.5);
    place(geo, wall, 0, y, 0, 1, 1, 1, 0, 0, 0, details);
    groundPolygon(points, y + height + 0.008, roof, 4.1);

    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      spanBox(a, b, y + height - 0.05, 0.3, details ? 0.6 : 0.37, roof, details);
    }
    if (!details) return;

    const candidateFaces = [];
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[1] + b[1]) / 2;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const length = Math.hypot(dx, dz);
      if (length < 3) continue;
      const facing = (mx - center[0]) * -dz + (mz - center[1]) * dx > 0 ? 1 : -1;
      const nx = -dz / length * facing;
      const nz = dx / length * facing;
      const yaw = -Math.atan2(dz, dx);
      const bays = Math.max(1, Math.round(length / (service ? 5.8 : 3.9)));
      candidateFaces.push({ mx, mz, nx, nz, dx, dz, length, yaw, facing, bays });
      for (let bay = 0; bay < bays; bay += 1) {
        const fx = a[0] + dx * ((bay + 0.5) / bays);
        const fz = a[1] + dz * ((bay + 0.5) / bays);
        const bayWidth = length / bays;
        for (let level = 0; level < Math.min(3, Math.round(height / 3.7)); level += 1) {
          const fy = y + 1.8 + level * 3.2;
          const wallPanelWidth = bayWidth * (service ? 0.47 : 0.68);
          box(fx + nx * 0.06, fy, fz + nz * 0.06, wallPanelWidth + 0.2, 1.65, 0.23, materials.dark, yaw);
          box(fx + nx * 0.19, fy, fz + nz * 0.19, wallPanelWidth, 1.45, 0.08, bay % 5 ? materials.glass : materials.litGlass, yaw);
          box(fx + nx * 0.29, fy + 0.88, fz + nz * 0.29, wallPanelWidth + 0.28, 0.17, 0.45, roof, yaw);
          box(fx + nx * 0.24, fy, fz + nz * 0.24, 0.045, 1.4, 0.06, materials.chrome, yaw);
        }
        box(fx - dx / bays * 0.5 + nx * 0.19, y + height / 2, fz - dz / bays * 0.5 + nz * 0.19,
          0.27, height - 0.46, 0.32, materials.stone, yaw);
      }
    }
    if (label) {
      const face = candidateFaces.filter(candidate => candidate.length > 5 && candidate.nz < -0.24)
        .sort((a, b) => b.length - a.length)[0];
      if (face) {
        const { mx, mz, nx, nz, yaw, facing } = face;
        const foyerWidth = Math.min(9, face.length * 0.64);
        box(mx + nx * 0.47, y + 1.52, mz + nz * 0.47, foyerWidth, 2.86, 0.6, materials.dark, yaw);
        box(mx + nx * 0.79, y + 1.44, mz + nz * 0.79, foyerWidth - 0.24, 2.67, 0.12, materials.litGlass, yaw);
        for (let i = -3; i <= 3; i += 1) {
          const division = i * (foyerWidth - 0.25) / 6;
          box(mx + nx * 0.87 + Math.cos(yaw) * division, y + 1.46, mz + nz * 0.87 - Math.sin(yaw) * division, 0.045, 2.63, 0.08, materials.chrome, yaw);
        }
        box(mx + nx * 1.18, y + 3.13, mz + nz * 1.18, foyerWidth + 1.2, 0.28, 2.7, materials.rail, yaw);
        facadeSign(mx + nx * 2.56, y + 3.18, mz + nz * 2.56, 5.9, 1.22,
          label[0], label[1], label[2], yaw + (facing > 0 ? Math.PI : 0));
      }
    }
    for (let x = -1; x <= 1; x += 1) {
      const px = center[0] + x * 2.4;
      box(px, y + height + 0.55, center[1], 1.9, 1.0, 1.4, materials.polished);
      box(px, y + height + 1.1, center[1], 1.72, 0.12, 1.26, materials.rail);
    }
  }

  function facadeSign(x, y, z, width, height, title, english, code, yaw, mat = materials.accent) {
    const map = signCanvas(THREE, title, english, code, width / height);
    const signMaterial = map ? new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.FrontSide }) : mat;
    signMaterial.name = english;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMaterial);
    sign.position.set(x, y, z);
    sign.rotation.y = yaw;
    sign.name = english;
    root.add(sign);
  }

  function campus() {
    const b54 = openFootprints.find(([id]) => id === 550001511)[4];
    campusBuilding(b54.map(metresToCampus), 12.2,
      materials.stone, materials.roofs[0], null, true, ['المبنى ٥٤', 'MULTIPURPOSE BUILDING', '54'], true);

    for (const [id, , , , points] of openFootprints.filter(([id]) => building60Parts.includes(id))) {
      const isLobby = id === 1376858819;
      const footprint = points.map(metresToCampus);
      campusBuilding(footprint, isLobby ? 7.95 : id === 1239111134 ? 12.75 : 8.2,
        isLobby ? materials.walls[2] : materials.stone, materials.roofs[1], -0.11, true,
        isLobby ? ['مركز الملك فهد للمؤتمرات', 'KING FAHD CONFERENCE CENTER', '60'] : null);
    }
    const b68 = openFootprints.find(([id]) => id === 709258333);
    campusBuilding(b68[4].map(metresToCampus), b68[2], materials.walls[3], materials.roofs[0], null, true,
      ['العمادات', 'DEANSHIPS', '68']);
    for (const [id, , height, storeys, points] of openFootprints) {
      if (TRACK_FOOTPRINTS.has(id)) continue;
      const footprint = points.map(metresToCampus);
      const [x, z] = average(footprint);
      if (Math.hypot(Math.max(0, Math.abs(x) - 34), z) < 73) continue;
      const value = id % 43;
      const estimatedHeight = 5.3 + value * 0.23;
      campusBuilding(footprint, height || (storeys && storeys * 3.45) || estimatedHeight,
        materials.walls[id % materials.walls.length], materials.roofs[value % materials.roofs.length], null, Math.hypot(x, z) < 210);
    }
    for (const [id, height, ring] of mappedBuildings) {
      const points = ring.map(metresToCampus);
      const [x, z] = average(points);
      // Keep the organizer's access and the rendered landmark entrances clear.
      if (Math.hypot(x, z) < 269 || Math.hypot(x + 466, z + 552) < 19) continue;
      campusBuilding(points, height, materials.walls[id % materials.walls.length], materials.roofs[id % materials.roofs.length]);
    }

    // Service blocks beside the loop come from the organizer schematic rather than open footprints.
    campusBuilding([[-111,-31],[-108,-38],[-96,-33],[-99,-26]], 4.6, materials.stone, materials.roofs[1], -0.1, true);
    campusBuilding([[-118,-27],[-115,-33],[-104,-29],[-107,-22]], 3.8, materials.stone, materials.roofs[0], -0.1, true);
    campusBuilding([[82,-80],[105,-71],[113,-47],[92,-51]], 5.1, materials.walls[0], materials.roofs[0], -0.1, true);
  }

  const gateYaw = Math.atan2(FORWARD_X, FORWARD_Z);
  function gateBox(offset, height, depth, w, h, d, material, casts = true) {
    const [x, z] = approachPoint(offset, depth);
    box(x, height, z, w, h, d, material, gateYaw, casts);
  }

  function arrivalPlaza() {
    const pavingBoundary = [[-17,-4],[-15,6],[-17,13],[-15,21],[-12,27],[-11,47],[-8,56],
      [11,57],[14,45],[13,31],[17,25],[20,12],[18,1],[16,-4]].map(([s,d]) => approachPoint(s,d));
    groundPolygon(pavingBoundary, 0.031, materials.plazaStone, 2.36);
    for (let i = 0; i < pavingBoundary.length - 1; i += 1) {
      if (i !== 6 && i !== 7) spanBox(pavingBoundary[i], pavingBoundary[i + 1], 0.02, 0.24, 0.11, materials.stone);
    }
    const apronEdges = [
      [[-5.6,-7],[-5.6,9],[-4.35,21],[-3.67,40],[-4.55,57]],
      [[6.1,-7],[6.1,9],[4.7,21],[4.05,39],[4.95,57]],
    ].map(edge => edge.map(([s,d]) => approachPoint(s,d)));
    groundPolygon([...apronEdges[0], ...apronEdges[1].toReversed()], 0.037, materials.apron, 2.74);
    for (const edge of apronEdges) {
      for (let i = 1; i < edge.length; i += 1) {
        spanBox(edge[i - 1], edge[i], 0.042, 0.16, 0.022, materials.polished);
      }
    }

    // Keep the walk, ramps and crossing on one physical surface across the divided loop.
    const walkEdges = polyline(ARRIVAL_WALK, 3.25);
    groundPolygon([...walkEdges[0], ...walkEdges[1].toReversed()], .052, materials.paving, 2.15);
    const [x1, z1] = ARRIVAL_WALK[1];
    const [x2, z2] = ARRIVAL_WALK[5];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    for (let m = 1; m < length - 1; m += 1.45) {
      const x = x1 + dx * m / length;
      const z = z1 + dz * m / length;
      spanBox([x + dz * 1.32 / length, z - dx * 1.32 / length],
        [x - dz * 1.32 / length, z + dx * 1.32 / length], .065, .55, .015, materials.chalk);
    }

    for (const depth of [-1.1, 2.2, 12]) {
      gateBox(0, 0.038, depth, 16.4, 0.009, 0.018, materials.joint, false);
    }

    for (const offset of [-5.45, 5.45]) {
      gateBox(offset, 0.042, 25.3, 0.18, 0.016, 1.0, materials.yellow, false);
      for (let e = 0; e < 12; e += 1) {
        const [x, z] = approachPoint(offset, 2.6 + e * 2.65);
        const darkTrim = materials.rail;
        cylinder(x, 0.082, z, 0.072, 0.076, 0.07, darkTrim, 0, 0, 0, false);
        cylinder(x, 0.124, z, 0.052, 0.052, 0.015, materials.warm, 0, 0, 0, false);
      }
    }

    for (const side of [-1, 1]) {
      for (const depth of [7.3, 10.1, 13.5, 16.6]) {
        for (const offset of [7.3, 8.7]) {
          const [x, z] = approachPoint(side * offset, depth);
          cylinder(x, 0.47, z, 0.065, 0.088, 0.89, materials.rail);
          cylinder(x, 0.85, z, 0.075, 0.075, 0.034, materials.chrome);
        }
      }
    }
  }

  function gatePavilion() {
    for (const side of [-1, 1]) {
      gateBox(side * 7.05, 0.19, 0.64, 3.05, 0.38, 5.1, materials.polished);
      gateBox(side * 7.05, 2.43, 0.63, 2.72, 4.85, 4.82, materials.stone);
      gateBox(side * 6.80, 2.48, 3.13, 2.18, 4.63, 0.35, materials.polished);
      gateBox(side * 5.79, 2.48, 3.26, 0.17, 4.63, 0.43, materials.rail);
      gateBox(side * 5.86, 2.42, 1.64, 0.22, 4.7, 2.9, materials.rail);
      gateBox(side * 5.72, 2.35, 3.49, 0.048, 4.48, 0.057, materials.warm);
      for (let row = 1; row <= 7; row += 1) {
        gateBox(side * 7.05, row * 0.61, 3.33, 2.68, 0.025, 0.02, materials.joint, false);
      }

      gateBox(side * 10.3, 1.68, -1.93, 3.82, 3.37, 1.82, materials.stone);
      gateBox(side * 10.3, 3.48, -1.95, 3.91, 0.29, 2.15, materials.roofs[2]);
      gateBox(side * 10.3, 1.63, -0.95, 3.40, 2.42, 0.23, materials.dark);
      gateBox(side * 10.3, 1.67, -0.78, 3.15, 2.25, 0.12, materials.litGlass);
      for (let mullion = -3; mullion <= 3; mullion += 1) {
        gateBox(side * 10.3 + mullion * 0.51, 1.67, -0.68, 0.036, 2.25, 0.10, materials.chrome);
      }
      gateBox(side * 10.3, 3.17, -0.35, 3.8, 0.20, 0.94, materials.rail);
      gateBox(side * 10.18, 0.32, 0.56, 3.7, 0.29, 2.9, materials.polished);
      gateBox(side * 10.18, 0.14, 1.73, 3.71, 0.24, 1.23, materials.stone);

      for (const depth of [-1.0, 3.0, 5.7]) gateBox(side * 7.95, 2.76, depth, 0.14, 5.49, 0.23, materials.rail);
      for (const offset of [9.5, 12.1, 14.7]) {
        gateBox(side * offset, 1.28, -1.85, 0.14, 2.56, 0.24, materials.rail);
      }
      gateBox(side * 12.1, 2.57, -1.85, 5.25, 0.14, 0.19, materials.rail);
    }

    gateBox(0, 5.17, 3.39, 16.66, 0.86, 0.79, materials.rail);
    gateBox(0, 5.94, 1.90, 17.90, 0.22, 5.1, materials.stone);
    gateBox(0, 5.77, 4.46, 18.11, 0.15, 0.25, materials.slat);
    gateBox(0, 5.72, -0.55, 18.11, 0.19, 0.23, materials.rail);
    gateBox(0, 5.50, 3.95, 17.22, 0.035, 0.08, materials.warm);
    for (const side of [-1, 1]) gateBox(side * 7.18, 4.78, 3.95, 2.10, 0.023, 0.067, materials.warm);
    for (let i = -20; i <= 20; i += 1) gateBox(i * 0.41, 5.58, 1.75, 0.052, 0.32, 5.03, materials.slat);
    for (const depth of [-0.30, 1.88, 4.14]) {
      gateBox(0, 5.43, depth, 17.32, 0.13, 0.21, materials.rail);
      for (const offset of [-4.2, -2.1, 0, 2.1, 4.2]) gateBox(offset, 5.36, depth, 0.37, 0.05, 0.055, materials.warm);
    }
    gateBox(0, 5.10, 4.37, 11.68, 1.09, 0.45, materials.rail);
    const [signX, signZ] = approachPoint(0, 4.80);
    facadeSign(signX, 5.02, signZ, 11.50, 0.94, '', 'KFUPM STADIUM  |  EAST GATE', '03', gateYaw);
    const [smallSignX, smallSignZ] = approachPoint(-10.25, 0.43);
    facadeSign(smallSignX, 3.06, smallSignZ, 3.25, 0.66, 'الإرشاد', 'WAYFINDING', null, gateYaw);

    for (const offset of [-12.3, 12.3]) {
      const flagDepth = 4.9;
      gateBox(offset, 2.35, flagDepth, 0.12, 4.70, 0.12, materials.chrome);
      gateBox(offset, 4.68, flagDepth, 1.48, 0.065, 0.075, materials.chrome);
      gateBox(offset + Math.sign(offset) * 0.44, 3.52, flagDepth, 0.88, 2.14, 0.033, materials.accent);
      gateBox(offset + Math.sign(offset) * 0.44, 2.46, flagDepth, 0.86, 0.045, 0.045, materials.warm);
      gateBox(offset, 0.17, flagDepth, 0.45, 0.27, 0.47, materials.polished);
      const [xx, zz] = approachPoint(offset + Math.sign(offset) * 0.45, flagDepth + 0.027);
      facadeSign(xx, 3.53, zz, 0.78, 0.51, 'استاد الجامعة', 'KFUPM', null, gateYaw);
    }
    const gateLeft = new THREE.PointLight(0xffc383, 109, 19, 2);
    const [leftX, leftZ] = approachPoint(-3.5, 0);
    gateLeft.position.set(leftX, 4.6, leftZ);
    gateLeft.name = 'East Gate warm ceiling lamp';
    root.add(gateLeft);
    const gateRight = gateLeft.clone();
    const [rightX, rightZ] = approachPoint(3.5, 0);
    gateRight.position.set(rightX, 4.6, rightZ);
    root.add(gateRight);
  }

  function shadeStructure(x, z, width, depth, yaw = 0) {
    const points = (s,d) => [x + Math.cos(yaw) * s + Math.sin(yaw) * d, z - Math.sin(yaw) * s + Math.cos(yaw) * d];
    for (const s of [-0.45, 0.45]) {
      for (const d of [-0.43, 0.43]) {
        const [xx, zz] = points(s * width, d * depth);
        box(xx, 1.49, zz, 0.15, 2.98, 0.16, materials.rail, yaw);
        box(xx, 0.12, zz, 0.42, 0.20, 0.38, materials.polished, yaw);
      }
      const [xRail, zRail] = points(width * s, 0);
      box(xRail, 3.015, zRail, 0.13, 0.22, depth, materials.rail, yaw);
    }
    for (const d of [-0.44, 0, 0.44]) {
      const [xx, zz] = points(0, depth * d);
      box(xx, 3.09, zz, width, 0.22, 0.12, materials.slat, yaw);
    }
    for (let i = 0; i < 28; i += 1) {
      const [xx, zz] = points((i / 27 - 0.5) * width, 0);
      box(xx, 3.26, zz, 0.077, 0.12, depth, materials.slat, yaw);
    }
  }

  function fixedBench(x, z, yaw, length = 2.6) {
    contactPatch(x, z, length * 0.68, 0.58, 0.34, yaw);
    const beam = (u, y, v, w, h, d, mat) => {
      box(x + Math.cos(yaw) * u + Math.sin(yaw) * v, y, z - Math.sin(yaw) * u + Math.cos(yaw) * v, w, h, d, mat, yaw);
    };
    for (const s of [-0.35, 0.35]) beam(s * length, 0.33, 0, 0.16, 0.51, 0.46, materials.rail);
    for (let i = -2; i <= 2; i += 1) beam(0, 0.59, i * 0.108, length, 0.079, 0.078, materials.slat);
    for (const s of [-0.35, 0.35]) beam(s * length, 0.88, -0.255, 0.07, 0.53, 0.06, materials.rail);
    for (let i = 0; i < 3; i += 1) beam(0, 0.83 + i * 0.081, -0.26, length, 0.072, 0.048, materials.slat);
  }

  function streetLight(x, z, height = 5.5, yaw = 0, short = false, base = 0) {
    cylinder(x, base + height * 0.5, z, 0.062, 0.10, height, materials.rail, yaw, 0, 0, true, 8);
    cylinder(x, base + 0.11, z, 0.165, 0.19, 0.18, materials.polished, yaw, 0, 0, true, 8);
    const arm = short ? 0.57 : 0.88;
    const a = x + Math.cos(yaw) * arm;
    const b = z - Math.sin(yaw) * arm;
    spanBox([x, z], [a, b], base + height - 0.04, 0.09, 0.09, materials.rail, true);
    box(a, base + height - 0.05, b, 0.48, 0.11, 0.21, materials.rail, yaw);
    box(a, base + height - 0.114, b, 0.35, 0.026, 0.14, materials.warm, yaw);
  }

  function curbBed(x, z, length, width, yaw, plant = true, palmCount = 0) {
    const rng = generator(481 + Math.round(x * 7) + Math.round(z * 3));
    const coords = (u,v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v];
    const limit = [[-length / 2, -width / 2], [length / 2, -width / 2], [length / 2, width / 2], [-length / 2, width / 2]]
      .map(([u,v]) => coords(u,v));
    groundPolygon(limit, 0.11, materials.gravel, 1.38);
    for (let i = 0; i < 4; i += 1) spanBox(limit[i], limit[(i+1) % 4], 0.13, 0.22, 0.27, materials.stone, true);
    if (plant) {
      for (let i = 0; i < length * 3.2; i += 1) {
        const [xx, zz] = coords((rng() - 0.5) * (length - 0.8), (rng() - 0.5) * (width - 0.48));
        const scale = 0.11 + rng() * 0.48;
        if (i % 3 === 0) grassTuft(xx, zz, scale, rng);
        else shrub(xx, zz, scale, rng);
      }
    }
    for (let i = 0; i < palmCount; i += 1) {
      const [xx, zz] = coords((i + 1) / (palmCount + 1) * length - length / 2, (rng() - 0.5) * width * 0.4);
      palm(xx, zz, 4.25 + rng() * 2.6, 0.1, rng, true);
    }
  }

  function shrub(x, z, s, rng) {
    const y = 0.13 + s * 0.62;
    const mat = materials.bush[Math.floor(rng() * materials.bush.length)];
    for (let i = 0; i < 3; i += 1) {
      place(shrubGeometry, mat, x + (rng() - 0.5) * s, y + rng() * s * 0.3, z + (rng() - 0.5) * s,
        s * (0.59 + rng() * 0.55), s * (0.46 + rng() * 0.56), s * (0.59 + rng() * 0.44), rng() * TAU, 0, 0, false);
    }
  }

  function grassTuft(x, z, s, rng) {
    const coordinates = [];
    for (let i = 0; i < 9; i += 1) {
      const angle = rng() * TAU;
      const rise = s * (0.52 + rng() * 0.89);
      const spread = s * (0.25 + rng() * 0.85);
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      coordinates.push(x + dz * 0.038,0.11,z - dx * 0.038, x - dz * 0.038,0.11,z + dx * 0.038,
        x + dx * spread * 0.57,0.15 + rise * 0.71,z + dz * spread * 0.57,
        x - dz * 0.025,0.11,z + dx * 0.025, x + dx * spread,0.11 + rise,z + dz * spread,
        x + dx * spread * 0.57,0.15 + rise * 0.71,z + dz * spread * 0.57);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
    geo.computeVertexNormals();
    place(geo, materials.grass[Math.floor(rng() * materials.grass.length)], 0, 0, 0, 1, 1, 1, 0, 0, 0, false);
  }

  function palm(x, z, height, base, rng, detailed) {
    const steps = detailed ? 31 : 8;
    const sides = detailed ? 10 : 6;
    const bend = (rng() - 0.5) * 0.54;
    const lean = (h) => bend * h * h;
    const trunkPositions = [];
    const trunkColors = [];
    const tone = new THREE.Color();
    for (let i = 0; i < steps; i += 1) {
      const t = i / steps;
      const top = (i + 1) / steps;
      for (let j = 0; j < sides; j += 1) {
        const angle = TAU * j / sides;
        const next = angle + TAU / sides;
        const bark = (k,a) => {
          const barkRidge = 0.012 * Math.sin(k * steps * Math.PI + j * 2.4);
          const r = (0.245 - 0.09 * k + barkRidge + (k > 0.85 ? 0.045 : 0)) * height / 5;
          return [x + lean(k) + Math.cos(a) * r, base + height * k, z + Math.sin(a) * r + lean(k) * 0.35];
        };
        const a = bark(t, angle);
        const b = bark(top, angle + 0.09);
        const c = bark(top, next + 0.09);
        const d = bark(t, next);
        trunkPositions.push(...a, ...b, ...c, ...a, ...c, ...d);
        for (let vertex = 0; vertex < 6; vertex += 1) {
          tone.setHex((i + j) % 4 === 0 ? 0x887259 : 0xa48b70).multiplyScalar(0.90 + rng() * 0.15);
          trunkColors.push(tone.r, tone.g, tone.b);
        }
      }
    }
    const trunk = new THREE.BufferGeometry();
    trunk.setAttribute('position', new THREE.Float32BufferAttribute(trunkPositions, 3));
    trunk.setAttribute('color', new THREE.Float32BufferAttribute(trunkColors, 3));
    trunk.computeVertexNormals();
    place(trunk, materials.trunk, 0, 0, 0, 1, 1, 1, 0, 0, 0, detailed);

    const frondPositions = [];
    const frondColors = [];
    const frondWind = [];
    const crown = new THREE.Vector3(x + lean(1), base + height, z + lean(1) * 0.35);
    const count = detailed ? 23 : 12;
    function frondTriangle(a, b, c, baseColor, multiplier) {
      frondPositions.push(...a, ...b, ...c);
      for (const vertex of [a,b,c]) {
        const flex = Math.pow(Math.min(1, Math.hypot(vertex[0]-crown.x,vertex[2]-crown.z) / (height*.60)), 1.45);
        frondWind.push(.19 * flex, x*.012+z*.009, .027*flex,
          (vertex[0]-crown.x)*1.7+(vertex[2]-crown.z)*1.1);
      }
      tone.setHex(baseColor);
      for (const light of [multiplier, multiplier * 0.89, multiplier * 0.83]) {
        frondColors.push(tone.r * light, tone.g * light, tone.b * light);
      }
    }
    for (let i = 0; i < count; i += 1) {
      const angle = i * 2.399963 + rng() * 0.3;
      const length = height * (0.34 + rng() * 0.27);
      const elevation = 0.39 + (i % 6) * 0.18;
      const droop = 0.40 + rng() * 0.64;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const stem = (t) => [crown.x + dx * length * t,crown.y + length * (elevation * t - droop * t * t),crown.z + dz * length * t];
      const leafCount = detailed ? 23 : 7;
      for (let leaf = 0; leaf < leafCount; leaf += 1) {
        const t = 0.065 + (leaf / leafCount) * 0.9;
        const a = stem(t);
        const b = stem(t + 0.95 / leafCount);
        const blade = (Math.sin(t * Math.PI) * 0.17 + 0.018) * length;
        const rib = 0.027 * (1 - t * 0.9);
        frondTriangle([a[0] - dz * rib,a[1],a[2] + dx * rib],a,[b[0] + dz * rib,b[1],b[2] - dx * rib],0x89955a,1.07);
        for (const side of [-1, 1]) {
          const mid = [a[0] - dz * side * blade * 0.55 + dx * blade * 0.20,a[1] + blade * 0.08,a[2] + dx * side * blade * 0.55 + dz * blade * 0.20];
          const tip = [a[0] - dz * side * blade + dx * blade * 0.5,a[1] - blade * (0.4 + rng() * 0.48),a[2] + dx * side * blade + dz * blade * 0.5];
          const edge = [mid[0] + dx * 0.095,mid[1] - blade * 0.16,mid[2] + dz * 0.095];
          const green = [0x576239, 0x6e7545, 0x47563c, 0x74794c, 0x5b6749][(i + leaf) % 5];
          frondTriangle(a, b, mid, green, 0.93 + rng() * 0.26);
          frondTriangle(b, tip, mid, green, 0.91 + rng() * 0.25);
          frondTriangle(a, mid, edge, green, 0.82 + rng() * 0.20);
        }
      }
    }
    const fronds = new THREE.BufferGeometry();
    fronds.setAttribute('position', new THREE.Float32BufferAttribute(frondPositions, 3));
    fronds.setAttribute('color', new THREE.Float32BufferAttribute(frondColors, 3));
    fronds.setAttribute('plantWind', new THREE.Float32BufferAttribute(frondWind, 4));
    fronds.computeVertexNormals();
    place(fronds, materials.leaf, 0, 0, 0, 1, 1, 1, 0, 0, 0, detailed);
  }

  function shadeTree(x, z, height, rng) {
    const y = Math.max(0.02, groundHeight(x,z));
    cylinder(x, y + height / 2.7, z, 0.10, 0.24, height / 1.45, materials.slat, 0, 0, 0, false, 8);
    for (let i = 0; i < 6; i += 1) {
      const angle = i * 2.399;
      const radius = height * (0.24 + 0.13 * rng());
      const [a,b] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      place(distantTreeGeometry, materials.bush[i % 4], x + a, y + height * (0.58 + 0.23 * rng()), z + b,
        height * 0.36, height * 0.26, height * 0.37, angle, 0, 0, false);
    }
  }

  function car(x, z, yaw, colorIndex, shuttle = false) {
    const wide = shuttle ? 2.32 : 1.82;
    const long = shuttle ? 6.8 : 4.42;
    const roof = shuttle ? 2.67 : 1.48;
    const wheel = shuttle ? 0.46 : 0.32;
    const mat = materials.automotive[colorIndex % materials.automotive.length];
    const coords = (u,v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v,z - Math.sin(yaw) * u + Math.cos(yaw) * v];
    function vehicleBox(u, y, v, w, h, d, material) {
      const [a,b] = coords(u,v);
      box(a, y, b, w, h, d, material, yaw);
    }
    vehicleBox(0, 0.57, 0, wide * 0.99, 0.46, long * 0.89, mat);
    vehicleBox(0, 0.55, 0, wide, 0.18, long, materials.rail);
    if (shuttle) {
      vehicleBox(0, 1.08, 0, wide, 0.79, long * 0.99, mat);
      vehicleBox(0, 1.91, -0.11, wide * 0.96, 1.1, long * 0.94, materials.glass);
      vehicleBox(0, 2.56, -0.13, wide, 0.26, long * 0.98, mat);
      for (let i = -3; i <= 3; i += 1) {
        for (const side of [-1, 1]) vehicleBox(side * wide * 0.487, 1.93, i * 0.88, 0.062, 0.99, 0.097, mat);
      }
      for (const d of [-0.88, 1.48]) vehicleBox(0, 2.75, d, 1.2, 0.16, 0.87, materials.rail);
    } else {
      vehicleBox(0, 0.78, 0.43, wide * 0.98, 0.23, long * 0.74, mat);
      const front = new THREE.BoxGeometry(wide * 0.89, 0.57, 2.1).toNonIndexed();
      const verts = front.attributes.position;
      for (let i = 0; i < verts.count; i += 1) {
        if (verts.getY(i) > 0) verts.setXYZ(i, verts.getX(i) * 0.78, verts.getY(i), verts.getZ(i) * 0.69);
      }
      front.computeVertexNormals();
      place(front, materials.glass, x, 1.123, z, 1, 1, 1, yaw);
      vehicleBox(0, roof - 0.025, 0, wide * 0.73, 0.11, 1.56, mat);
      for (const side of [-1, 1]) {
        vehicleBox(side * wide * 0.52, 1.02, 0.71, 0.23, 0.115, 0.18, mat);
        vehicleBox(side * wide * 0.45, 0.90, -0.24, 0.035, 0.057, 0.16, materials.chrome);
      }
    }
    for (const f of [-1, 1]) {
      for (const s of [-1, 1]) {
        const [a,b] = coords(s * wide * 0.43, f * long * 0.305);
        cylinder(a, wheel + 0.016, b, wheel, wheel, 0.25, materials.tyre, yaw, 0, Math.PI / 2, true, 12);
        const [hubX, hubZ] = coords(s * (wide * 0.43 + 0.139), f * long * 0.305);
        cylinder(hubX, wheel + 0.016, hubZ, wheel * 0.59, wheel * 0.59, 0.025, materials.chrome, yaw, 0, Math.PI / 2, true, 12);
        vehicleBox(s * wide * 0.34, 0.65, f * long * 0.503, wide * 0.20, 0.09, 0.035, f > 0 ? materials.warm : materials.automotive[4]);
      }
      vehicleBox(0, 0.49, f * long * 0.504, 0.37, 0.14, 0.035, materials.chalk);
    }
  }

  function parking(centerX, centerZ, rows, columns, yaw, seed, name) {
    const rng = generator(seed);
    const width = columns * 2.65 + 4;
    const depth = rows * 13.2 + 4.8;
    const coords = (u,v) => [centerX + Math.cos(yaw) * u + Math.sin(yaw) * v,centerZ - Math.sin(yaw) * u + Math.cos(yaw) * v];
    const boundary = [[-width / 2,-depth / 2],[width / 2,-depth / 2],[width / 2,depth / 2],[-width / 2,depth / 2]].map(([u,v]) => coords(u,v));
    groundPolygon(boundary, -.034, materials.road, 7.2);
    for (let i = 0; i < boundary.length; i += 1) spanBox(boundary[i], boundary[(i+1)%boundary.length], 0.014, 0.23, 0.096, materials.curb);
    for (let row = 0; row < rows; row += 1) {
      const aisleEdge = -(rows - 1) * 6.60 + row * 13.2;
      for (let col = 0; col <= columns; col += 1) {
        const line = (col - columns * 0.5) * 2.65;
        spanBox(coords(line, aisleEdge - 4.8), coords(line, aisleEdge + 4.8), 0.005, 0.054, 0.012, materials.chalk);
        if (col < columns && rng() > 0.79 && (name !== 'P54' || col > 1)) {
          const [x,z] = coords(line + 1.325, aisleEdge + (rng() - 0.5) * 0.7);
          car(x,z,yaw + (row % 2) * Math.PI,col + row);
        }
      }
      spanBox(coords(-width/2+1.9,aisleEdge), coords(width/2-1.9,aisleEdge), 0.005, 0.055, 0.012, materials.chalk);
      if (row % 2 === 0) {
        const [a,b] = coords(0, aisleEdge);
        curbBed(a, b, width - 4.8, 1.56, yaw, false);
        for (let col = 0; col < columns; col += 4) {
          const [x,z] = coords((col - columns * 0.5 + 1) * 2.65, aisleEdge);
          if (row < 3) shadeTree(x,z,2.35 + rng() * 1.34,rng);
        }
      }
    }
    const [signX,signZ] = coords(-width * 0.39, -depth * 0.52);
    box(signX, 1.1, signZ, 0.11, 2.20, 0.12, materials.rail, yaw);
    const [sx,sz] = coords(-width * 0.39, -depth * 0.52 + 0.065);
    facadeSign(sx, 1.86, sz, 1.74, 0.43, 'مواقف', 'PARKING', name.slice(1), yaw);
  }

  function parking60() {
    // OSM way 700438344 and the aisle series 700438330–42. Bay markings and vehicle occupancy are illustrative.
    const edge = [[-248,223],[-250,236],[-246,247],[-236,253],[-216,254],[57,193],[16,114],[-11,109],
      [-46,108],[-80,103],[-118,96],[-135,98],[-152,106],[-166,117],[-189,146]];
    groundPolygon(edge, -.045, materials.road, 7.2);
    const aisles = [
      [[-235,215],[-221,248]], [[-221,197],[-201,243]], [[-207,181],[-181,239]], [[-192,165],[-161,234]],
      [[-177,148],[-139,230]], [[-165,126],[-118,225]], [[-150,110],[-98,221]], [[-130,104],[-78,216]],
      [[-109,103],[-56,212]], [[-83,108],[-37,208]], [[-59,111],[-16,203]], [[-36,112],[3,199]], [[-13,115],[23,195]],
    ];
    const rng = generator(9363);
    for (const [[ax, az], [bx, bz]] of aisles) {
      const length = Math.hypot(bx - ax, bz - az);
      const vx = (bx - ax) / length;
      const vz = (bz - az) / length;
      const at = (along, offset) => [ax + vx * along - vz * offset, az + vz * along + vx * offset];
      const yaw = Math.atan2(vz, -vx) + Math.PI / 2;
      for (let m = 10; m < length - 10; m += 3.12) {
        spanBox(at(m, 4.55), at(m, 9.25), .008, .07, .012, materials.chalk);
        if (rng() < .46) {
          const [x, z] = at(m + 1.45, 6.8);
          car(x, z, yaw, Math.floor(rng() * 5));
        }
        if (Math.round((m - 10) / 3.12) % 7 === 0) {
          const [x, z] = at(m, 10.45);
          curbBed(x, z, 7, 1.65, yaw - Math.PI / 2, false);
          shadeTree(x, z, 2.6 + rng() * 1.55, rng);
        }
      }
    }
  }

  function campusLandscaping() {
    // The official map and Earth oblique show planted wedges beside the venue loop.
    const walks = [
      [[-128,-27],[-114,-23],[-105,-14],[-107,0],[-118,22],[-132,25],[-147,14],[-144,-2]],
      [[-113,61],[-97,64],[-81,68],[-62,74],[-46,75],[-41,84],[-77,83],[-110,78],[-122,74]],
      [[-208,82],[-190,87],[-184,101],[-194,114],[-213,131],[-222,124],[-224,105]],
    ];
    const rng=generator(1845);
    for (const [, line] of treeRows) {
      const positions = line.map(metresToCampus);
      for (let index = 1; index < positions.length; index += 1) {
        const [ax, az] = positions[index - 1];
        const [bx, bz] = positions[index];
        const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 8));
        for (let tree = 0; tree < count; tree += 1) {
          const x = ax + (bx - ax) * tree / count;
          const z = az + (bz - az) * tree / count;
          if (clearanceFromWalk([x, z]) > 6) shadeTree(x, z, 2.7 + rng() * 2, rng);
        }
      }
    }
    for (const polygon of walks) {
      groundPolygon(polygon,-.057,materials.soil,3.5);
      const [x,z]=average(polygon);
      for (let i=0;i<6;i+=1) {
        const rim=polygon[i];
        shadeTree((x+rim[0])*.5,(z+rim[1])*.5,2.5+rng()*2.3,rng);
      }
    }
  }

  function person(x, z, yaw, scale, outfit, palette, pose = 0, base = 0) {
    contactPatch(x, z, 0.48 * scale, 0.36 * scale, 0.57, yaw, base + .05);
    const cloth = materials.clothes[palette];
    const skin = materials.skin[(palette + pose) % materials.skin.length];
    const coat = outfit === 'graduation' || outfit === 'abaya' || outfit === 'thobe';
    function joint(u, y, v) {
      return new THREE.Vector3(x + (Math.cos(yaw) * u + Math.sin(yaw) * v) * scale, base + 0.041 + y * scale,
        z + (-Math.sin(yaw) * u + Math.cos(yaw) * v) * scale);
    }
    function limb(a, b, taper, radius, mat) {
      const va = joint(...a);
      const vb = joint(...b);
      const mid = va.clone().add(vb).multiplyScalar(0.5);
      const axis = vb.clone().sub(va);
      const key = `${taper}/${radius}/8`;
      const geo = cylinderGeometries[key] ??= new THREE.CylinderGeometry(taper, radius, 1, 8).toNonIndexed();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis.clone().normalize());
      const angle = new THREE.Euler().setFromQuaternion(q,'YXZ');
      place(geo, mat, mid.x, mid.y, mid.z, scale, axis.length(), scale,angle.y,angle.x,angle.z);
    }
    function humanSphere(a, sx, sy, sz, mat) {
      const [xx,yy,zz] = joint(...a).toArray();
      sphere(xx,yy,zz,sx*scale,sy*scale,sz*scale,mat,yaw);
    }
    const [shirtX,shirtY,shirtZ] = joint(0, 1.165, 0).toArray();
    const [hipX,hipY,hipZ] = joint(0, 0.86, 0).toArray();
    const [headX,headY,headZ] = joint(0, 1.597, 0.006).toArray();
    place(sphereGeometry, cloth, shirtX,shirtY,shirtZ,scale * 0.188,scale * 0.272,scale * 0.123,yaw);
    const skirt = coat
      ? new THREE.CylinderGeometry(0.142, outfit === 'thobe' ? 0.191 : 0.244, 1, 11).toNonIndexed()
      : null;
    if (skirt) place(skirt,cloth,hipX,hipY - scale * 0.21,hipZ,scale,scale * 1.07,scale * 0.76,yaw);
    else humanSphere([0,0.943,0],0.153,0.095,0.106,cloth);

    for (const side of [-1,1]) {
      const step = side * (pose === 2 ? 0.16 : 0.029);
      const foot = [side * 0.105,0.098,step];
      limb(foot,[side * 0.083,0.75,0],0.070,0.067,coat ? materials.clothes[2] : cloth);
      humanSphere([foot[0],0.052,foot[2] + 0.051],0.075,0.05,0.128,materials.tyre);
      const shoulder = [side * 0.177,1.365,0];
      const elbow = [side * (pose === 1 ? 0.285 : 0.22),1.11,pose === 1 ? 0.093 : 0.008];
      const wrist = [side * (pose === 1 ? 0.218 : 0.182),pose === 1 ? 1.21 : 0.926,pose === 1 ? 0.242 : 0.039];
      humanSphere(shoulder,0.075,0.105,0.076,cloth);
      limb(elbow,shoulder,0.067,0.060,cloth);
      limb(wrist,elbow,0.055,0.044,cloth);
      humanSphere(wrist,0.043,0.058,0.043,skin);
    }
    humanSphere([0,1.443,0],0.064,0.084,0.058,skin);
    sphere(headX,headY,headZ,0.093 * scale,0.121 * scale,0.096 * scale,skin,yaw);
    if (outfit === 'thobe') {
      humanSphere([0,1.671,-0.026],0.104,0.088,0.119,materials.clothes[0]);
      humanSphere([0,1.537,-0.069],0.116,0.157,0.078,materials.clothes[0]);
      humanSphere([0,1.719,-0.027],0.105,0.039,0.103,materials.tyre);
    } else if (outfit === 'abaya') {
      humanSphere([0,1.630,-0.043],0.119,0.138,0.085,cloth);
      humanSphere([0,1.540,-0.065],0.111,0.146,0.097,cloth);
    } else {
      humanSphere([0,1.687,-0.026],0.094,0.060,0.084,materials.tyre);
      if (outfit === 'graduation') {
        const [a,b,c] = joint(0,1.744,-0.01).toArray();
        box(a,b,c,0.245 * scale,0.036 * scale,0.245 * scale,cloth,yaw + 0.785);
        for (const side of [-1,1]) limb([side * 0.047,1.046,0.129],[side * 0.115,1.355,0.090],0.027,0.023,materials.accent);
      }
    }
  }

  function pickupFrontages() {
    const rng = generator(54068);
    const [b54North, , , b54East] = openFootprints.find(([id]) => id === 550001511)[4].map(metresToCampus);
    const b68 = openFootprints.find(([id]) => id === 709258333)[4].map(metresToCampus);
    // The chosen facades face the arrival viewpoints. Landscaping, curb lines
    // and placements here convey scale and do not depict a verified entrance.
    const walks = [
      { a:b54North, b:b54East, width:3.9, planting:3.1, start:.13, end:.79 },
      { a:b68[15], b:b68[16], width:4.8, planting:2.3, start:.18, end:.87 },
    ];
    for (const { a, b, width, planting, start, end } of walks) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      const outside = (u, v) => [a[0] + dx * u + dz / length * v, a[1] + dz * u - dx / length * v];
      const height = (x, z) => groundHeight(x, z) + .20;
      const yaw = -Math.atan2(dz, dx);
      const slabs = Math.ceil(length / 4);
      for (let i = 0; i < slabs; i += 1) {
        const u = i / slabs, v = (i + 1) / slabs;
        groundPolygon([outside(u, .18), outside(v, .18), outside(v, width), outside(u, width)], height, materials.paving, 1.4);
        const p = outside(u, width), q = outside(v, width);
        spanBox(p, q, height((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) + .035, .15, .12, materials.curb);
      }
      for (let u = start; u < end; u += .19) {
        const strip = [outside(u, width + .36), outside(u + .13, width + .36),
          outside(u + .13, width + planting), outside(u, width + planting)];
        groundPolygon(strip, (x, z) => groundHeight(x, z) + .16, materials.mapPlanting, 2);
        const [x, z] = outside(u + .055, width + planting * .55);
        if (u > .25) shadeTree(x, z, 2.8 + rng() * 1.7, rng);
      }
      const [lampX, lampZ] = outside(.64, width - .35);
      streetLight(lampX, lampZ, 4.6, yaw, true, height(lampX, lampZ));
      const [x, z] = outside(.34, width - 1.2);
      person(x, z, yaw + .3, 1.01, 'casual', 3, 2, height(x, z) - .03);
      const [nextX, nextZ] = outside(.41, width - 1.45);
      person(nextX, nextZ, yaw + Math.PI, .95, 'abaya', 2, 1, height(nextX, nextZ) - .03);
    }
  }

  function plantAndFurnish() {
    const rng = generator(1095);
    const palms = [
      [-12.6,13.5,5.7],[-14.5,18.7,6.3],[-11.2,32.1,5.3],
      [11.9,14,6.68],[13.1,20.8,6.36],[10.7,37.2,5.54],[-12.1,44.4,5.13],
    ];
    for (const [offset, distance, height] of palms) {
      const [x,z] = approachPoint(offset,distance);
      if (clearanceFromWalk([x,z]) < 4) continue;
      curbBed(x,z,4.45,3.1,gateYaw + Math.PI * 0.5,true);
      palm(x,z,height,0.12,rng,true);
    }
    for (const [offset, distance, length] of [[-14.7,7.9,8.8], [14.7,8.7,8.6], [-13.1,27,6],[14.0,30,7]]) {
      const [x,z] = approachPoint(offset, distance);
      if (clearanceFromWalk([x,z]) < 4.5) continue;
      curbBed(x,z,length,2.12,gateYaw + Math.PI * 0.5,true);
    }
    for (const [offset, depth] of [[-9.7,14.7],[10.1,14.8],[-9.1,22.3],[10.8,27.2],[-9.3,34.2]]) {
      const [x,z] = approachPoint(offset, depth);
      if (clearanceFromWalk([x,z]) < 2.5) continue;
      fixedBench(x,z,gateYaw,2.1);
    }
    for (const [offset, depth] of [[-13.2,19], [15.4,19.1], [-12.6,35.8], [13.1,30.5], [-11.5,43]]) {
      const [x,z] = approachPoint(offset, depth);
      if (clearanceFromWalk([x,z]) < 2) continue;
      streetLight(x,z,5.1,gateYaw + (offset > 0 ? Math.PI : 0),true);
    }
    for (const [offset, depth] of [[-19.0,8.5], [19.1,9.9]]) {
      const [x,z] = approachPoint(offset, depth);
      shadeStructure(x,z,7.6,3.4,gateYaw);
    }

    const activity = [
      [-6.9,5.45,0.90,1.02,'thobe',0,0],[-8.0,6.2,1.93,1.00,'graduation',1,1],
      [6.96,8.05,-1.12,0.96,'abaya',2,1],[8.15,7.35,0.99,1.03,'casual',4,0],
      [9.33,8.55,-1.04,0.94,'graduation',1,2],[-7.1,18.8,2.93,0.96,'abaya',2,0],
      [-8.2,19.58,0.75,1.04,'thobe',0,1],[7.6,24.0,-2.42,0.97,'graduation',1,2],
      [11.2,26.2,0.66,0.93,'casual',5,0],[-8.3,37.4,1.74,1.04,'thobe',0,0],
      [-8.9,38.6,-2.95,0.98,'graduation',1,2],
    ];
    for (const [s,d,facing,scale,kind,color,pose] of activity) {
      const [x,z] = approachPoint(s,d);
      if (clearanceFromWalk([x,z]) < 2) continue;
      person(x,z,gateYaw + facing,scale,kind,color,pose);
    }

    // Rows of planting and lamp posts frame the road frontage without occupying signed paths.
    for (let i = 0; i < 17; i += 1) {
      const x = -108 + i * 11.8;
      const z = 72 + Math.cos(i * 0.43) * 2;
      palm(x,z,3.9 + rng() * 2.28,0.03,rng,false);
      if (i % 2 === 0) streetLight(x + 3.1,z - 2.5,6.3,-1.31);
    }
    for (let i = 0; i < 18; i += 1) {
      const x = -129 + i * 13.3;
      const z = -77 - Math.sin(i * 0.20) * 9;
      shadeTree(x,z,3.16 + rng() * 2.61,rng);
      if (i % 5 === 0) streetLight(x + 2.5,z - 4,6.1,-1.21);
    }
    for (let i = 0; i < 20; i += 1) {
      const angle = 2.41 + i * 0.056;
      const radius = 73 + rng() * 8.8;
      const x = -33 + radius * Math.cos(angle);
      const z = radius * Math.sin(angle);
      shadeTree(x,z,2.24 + rng() * 3.14,rng);
    }
    for (let i = 0; i < 28; i += 1) {
      const x = -310 + rng() * 132;
      const z = -180 + rng() * 127;
      shadeTree(x,z,2.5 + rng() * 3.6,rng);
    }
    for (const [offset, depth] of [[13.5,44],[-13.2,43.5],[-7.6,50], [11,39.4]]) {
      const [x,z] = approachPoint(offset, depth);
      if (clearanceFromWalk([x,z]) < 2) continue;
      cylinder(x, 0.42, z, 0.058, 0.075, 0.82, materials.rail, 0, 0, 0, true, 8);
      cylinder(x, 0.71, z, 0.063, 0.063, 0.037, materials.chrome, 0, 0, 0, true, 8);
    }

    parking60();
    parking(-315,-158,4,21,-.35,1828,'P59');
    parking(192,84,2,10,-1.16,1627,'P54');
    shadeStructure(141,82,6.6,3.1,-.78);
    car(153,66,1.25,0,true);
  }

  terrain();
  campus();
  arrivalPlaza();
  gatePavilion();
  plantAndFurnish();
  campusLandscaping();
  pickupFrontages();

  const contactGeo = new THREE.BufferGeometry();
  contactGeo.setAttribute('position', new THREE.Float32BufferAttribute(contactPositions, 3));
  contactGeo.setAttribute('color', new THREE.Float32BufferAttribute(contactColors, 4));
  const contactMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const contact = new THREE.Mesh(contactGeo, contactMat);
  contact.name = 'Pavilion contact shadows';
  contact.renderOrder = 1;
  root.add(contact);

  const posVector = new THREE.Vector3();
  const normalVector = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  for (const batch of batches.values()) {
    const positions = new Float32Array(batch.count * 3);
    const normals = new Float32Array(batch.count * 3);
    const texcoords = new Float32Array(batch.count * 2);
    const colors = batch.material.vertexColors ? new Float32Array(batch.count * 3) : null;
    const wind = batch.material.userData.wind ? new Float32Array(batch.count * 4) : null;
    let cursor = 0;
    for (const { geo, matrix: transform } of batch.entries) {
      const { position, normal, color, uv, plantWind } = geo.attributes;
      normalMatrix.getNormalMatrix(transform);
      for (let i = 0; i < position.count; i += 1) {
        posVector.fromBufferAttribute(position,i).applyMatrix4(transform).toArray(positions,cursor * 3);
        if (wind) {
          if (plantWind) {
            for (let channel=0;channel<4;channel++) wind[cursor*4+channel] = plantWind.array[i*4+channel];
          } else {
            const grass = materials.grass.includes(batch.material);
            const flex = grass ? Math.pow(Math.min(1, Math.max(0, position.getY(i)-.11) / .65),1.4) :
              Math.pow(Math.max(0, (position.getY(i)+1)*.5), 1.5);
            wind[cursor*4] = flex * (grass ? .10 : .035);
            wind[cursor*4+1] = posVector.x*.012+posVector.z*.009;
            wind[cursor*4+2] = flex * (grass ? .014 : .004);
            wind[cursor*4+3] = posVector.x*.8+posVector.z*.6;
          }
        }
        normalVector.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(normals,cursor * 3);
        if (color && colors) {
          colors[cursor * 3] = color.getX(i);
          colors[cursor * 3 + 1] = color.getY(i);
          colors[cursor * 3 + 2] = color.getZ(i);
        }
        if (uv) {
          texcoords[cursor * 2] = uv.getX(i);
          texcoords[cursor * 2 + 1] = uv.getY(i);
        }
        cursor += 1;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals,3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(texcoords,2));
    if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors,3));
    if (wind) geometry.setAttribute('plantWind', new THREE.BufferAttribute(wind,4));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry,batch.material);
    mesh.name = `Campus · ${batch.material.name}`;
    mesh.receiveShadow = true;
    mesh.castShadow = batch.cast;
    root.add(mesh);
  }
  return root;
}

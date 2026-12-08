import { stadium } from './stadium-data.mjs';
import { remap } from './rail.mjs';

const straight = 32;
const referenceRadius = 52;
const quarter = Math.PI * referenceRadius / 2;
const perimeter = 4 * quarter + 4 * straight;
const portal = [20.9, 35.4];
const [westExitX,,westExitZ]=remap(stadium.anchors.maleExit.point);
const westExitDistance=2*straight+referenceRadius*Math.atan2(westExitZ,westExitX+straight);
const passages=[portal,[westExitDistance-3.8,westExitDistance+3.8]];

const collegeColors = {
  CPG: '#9b6356',
  CCH: '#ad8254',
  CDB: '#8c8870',
  KBS: '#597d96',
  CCM: '#84948c',
  CEP: '#ad7165',
};

const westDeck = [
  [735, 1117], [836, 954], [942, 987], [1014, 1087], [980, 1163],
  [980, 1293], [1014, 1367], [942, 1470], [836, 1501], [735, 1335],
].map(([x, z]) => [(x - 1870) * .0625, (z - 1228) * .054]);

function boundary(r, distance) {
  const s = (distance + perimeter) % perimeter;
  if (s < quarter) {
    const angle = s / referenceRadius;
    return [straight + r * Math.cos(angle), r * Math.sin(angle)];
  }
  if (s < quarter + 2 * straight) return [straight - (s - quarter), r];
  if (s < 3 * quarter + 2 * straight) {
    const angle = (s - 2 * straight) / referenceRadius;
    return [-straight + r * Math.cos(angle), r * Math.sin(angle)];
  }
  if (s < 3 * quarter + 4 * straight) return [-straight + s - (3 * quarter + 2 * straight), -r];
  const angle = (s - 4 * straight) / referenceRadius;
  return [straight + r * Math.cos(angle), r * Math.sin(angle)];
}

function positions(from, to, spacing = 2.25) {
  const count = Math.max(1, Math.ceil((to - from) / spacing));
  return Array.from({ length: count + 1 }, (_, index) => from + (to - from) * index / count);
}

function at(radius, distance, y) {
  const [x, z] = boundary(radius, distance);
  return [x, y, z];
}

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grain(THREE, type) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const source = ctx.createImageData(size, size);
  const random = seeded(type === 'track' ? 8044 : type === 'grass' ? 3529 : 491);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + y * size) * 4;
      const low = Math.sin((x + 14 * Math.cos(y / 31)) / 24) * Math.cos(y / 21);
      const amount = type === 'grass' ? 52 : 32;
      const value = 218 + (random() - .5) * amount + low * (type === 'grass' ? 13 : 7);
      source.data[i] = value;
      source.data[i + 1] = value;
      source.data[i + 2] = value;
      source.data[i + 3] = 255;
    }
  }
  ctx.putImageData(source, 0, 0);
  const marks = type === 'grass' ? 6900 : 3100;
  for (let n = 0; n < marks; n++) {
    const x = random() * size;
    const y = random() * size;
    ctx.fillStyle = random() > .48 ? 'rgba(252,253,246,.30)' : 'rgba(42,39,37,.24)';
    const w = type === 'grass' ? 1 + random() : 1.4;
    const h = type === 'grass' ? 2 + 3 * random() : 1.4;
    ctx.fillRect(x, y, w, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.name = `Original procedural ${type} grain`;
  return texture;
}

function groundingTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(39,41,26,.33)');
  gradient.addColorStop(.55, 'rgba(39,41,26,.16)');
  gradient.addColorStop(1, 'rgba(39,41,26,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'Original soft chair contact';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function screenArtwork(THREE, variant) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 1030, 540);
  gradient.addColorStop(0, variant === 'center' ? '#0a1120' : '#070b17');
  gradient.addColorStop(.5, '#162c4a');
  gradient.addColorStop(1, '#527aa8');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 480);
  ctx.lineWidth = 1.5;
  for (let i = -5; i < 17; i++) {
    ctx.strokeStyle = i % 4 === 0 ? '#a8cafa60' : '#a8cafa1c';
    ctx.beginPath();
    ctx.moveTo(i * 102, 0);
    ctx.lineTo(i * 102 - 345, 480);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a8cafa';
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 15, 994, 450);
  ctx.strokeStyle = '#a8cafa55';
  ctx.strokeRect(22, 22, 980, 436);

  if (variant === 'center') {
    ctx.strokeStyle = '#a8cafa';
    ctx.fillStyle = '#f8f9fd';
    ctx.lineWidth = 3;
    ctx.save();
    ctx.translate(512, 122);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = Math.PI * k / 4 + Math.PI / 8;
      const x = 54 * Math.cos(a);
      const y = 54 * Math.sin(a);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, 2);
    ctx.lineTo(0, -14);
    ctx.lineTo(26, 2);
    ctx.lineTo(0, 17);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, 11);
    ctx.quadraticCurveTo(0, 24, 15, 11);
    ctx.stroke();
    ctx.restore();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = 'bold 88px Tahoma';
    ctx.fillText('حفل التخرّج', 512, 284);
    ctx.font = '32px Tahoma';
    ctx.fillStyle = '#a8cafa';
    ctx.fillText('جامعة الملك فهد للبترول والمعادن', 512, 347);
  } else {
    ctx.strokeStyle = '#a8cafa80';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 15; i++) {
      const from = 390 + i * 12;
      const end = 115 + i * 53;
      ctx.beginPath();
      ctx.moveTo(end, 440);
      ctx.quadraticCurveTo(from, 260 - i * 8, 528, 73);
      ctx.stroke();
    }
    ctx.font = 'bold 40px Tahoma';
    ctx.fillStyle = '#f8f9fd';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillText('رحلة خريج', 512, 390);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.name = `Original ceremony screen artwork (${variant})`;
  return texture;
}

function archArtwork(THREE) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 126;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#162c4a';
  ctx.fillRect(0, 0, 640, 126);
  ctx.strokeStyle = '#a8cafa';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 9, 620, 108);
  ctx.font = 'bold 56px Tahoma';
  ctx.fillStyle = '#f8f9fd';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('بوابة المسيرة', 320, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.name = 'Procession arch Arabic fascia';
  return texture;
}

function palette(THREE) {
  const stone = grain(THREE, 'concrete');
  const turf = grain(THREE, 'grass');
  const sport = grain(THREE, 'track');
  const surface = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .83, side: THREE.DoubleSide, ...options });
  return {
    apron: surface(0xb6a28a, { map: stone }),
    portal: surface(0xc4ac8e, { map: stone }),
    tread: surface(0xb0a599, { map: stone }),
    alternate: surface(0x9a938b, { map: stone }),
    riser: surface(0x887e75, { map: stone }),
    nosing: surface(0xa6998b, { map: stone }),
    limestone: surface(0xc6a98a, { map: stone }),
    side: surface(0x9f8269, { map: stone }),
    seam: surface(0x6f6256),
    track: surface(0xa95d47, { map: sport }),
    inset: surface(0x913f36, { map: sport }),
    line: surface(0xd0b7a0),
    grassDark: surface(0x536747, { map: turf }),
    grassLight: surface(0x5d734f, { map: turf }),
    turfLine: surface(0x8a9070),
    bleacher: surface(0x889090, { metalness: .12, roughness: .73 }),
    rail: surface(0x969b99, { metalness: .55, roughness: .42 }),
    steel: surface(0x3c4649, { metalness: .52, roughness: .55 }),
    dark: surface(0x202d33, { metalness: .23 }),
    deck: surface(0x515354, { map: stone }),
    deckTop: surface(0x776e63, { map: stone }),
    brass: surface(0xad9475, { metalness: .52, roughness: .44 }),
    seat: surface(0xffffff, { side: THREE.FrontSide, roughness: .68 }),
    bareMetal: surface(0x5b5350, { metalness: .52, roughness: .62, side: THREE.FrontSide }),
    cyan: new THREE.MeshBasicMaterial({ color: 0xa8cafa, toneMapped: false }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xc6daff, toneMapped: false }),
  };
}

function accumulator(THREE, root, materials) {
  const batches = new Map();
  function write(key, vertices) {
    if (!batches.has(key)) batches.set(key, { vertices: [], uvs: [], indices: [] });
    const batch = batches.get(key);
    const start = batch.vertices.length / 3;
    const vertical = vertices.some(point => Math.abs(point[1] - vertices[0][1]) > .06);
    const span = dimension => {
      const values = vertices.map(point => point[dimension]);
      return Math.max(...values) - Math.min(...values);
    };
    const alongX = !vertical || span(0) >= span(2);
    for (const [x, y, z] of vertices) {
      batch.vertices.push(x, y, z);
      batch.uvs.push((alongX ? x : z) / 6, (vertical ? y : z) / 6);
    }
    for (let corner = 1; corner < vertices.length - 1; corner++) {
      batch.indices.push(start, start + corner, start + corner + 1);
    }
  }
  function strip(key, inside, outside, y, from = 0, to = perimeter) {
    const points = positions(from, to, 1.42);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      write(key, [at(inside, a, y), at(inside, b, y), at(outside, b, y), at(outside, a, y)]);
    }
  }
  function wall(key, radius, low, high, from, to, inside = true) {
    const points = positions(from, to);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const vertices = [at(radius, a, low), at(radius, b, low), at(radius, b, high), at(radius, a, high)];
      write(key, inside ? vertices : vertices.reverse());
    }
  }
  function finish() {
    for (const [key, batch] of batches) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.vertices, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uvs, 2));
      geometry.setIndex(batch.indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, materials[key]);
      mesh.receiveShadow = true;
      mesh.name = key;
      root.add(mesh);
    }
  }
  return { write, strip, wall, finish };
}

function fixtures(THREE, root, materials) {
  const batches = new Map();
  const transform = new THREE.Object3D();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  function box(key, width, height, depth, x, y, z, yaw = 0, tilt = 0) {
    if (!batches.has(key)) batches.set(key, []);
    const records = batches.get(key);
    records.push({ width, height, depth, x, y, z, yaw, tilt });
  }
  function segment(key, x0, z0, x1, z1, y1, height, thickness) {
    const width = Math.hypot(x1 - x0, z1 - z0);
    const yaw = -Math.atan2(z1 - z0, x1 - x0);
    box(key, width + .015, height, thickness, (x1 + x0) / 2, y1, (z1 + z0) / 2, yaw);
  }
  function posts(key, radius, start, end, base, top, step) {
    const samples = positions(start, end, step);
    for (const sample of samples) {
      const [x, z] = boundary(radius, sample);
      box(key, .047, top - base, .047, x, (top + base) / 2, z);
    }
    for (let i = 1; i < samples.length; i++) {
      const [a, b] = boundary(radius, samples[i - 1]);
      const [c, d] = boundary(radius, samples[i]);
      segment(key, a, b, c, d, top, .048, .052);
      segment(key, a, b, c, d, base + (top - base) * .53, .032, .032);
    }
  }
  function finish() {
    for (const [key, records] of batches) {
      const mesh = new THREE.InstancedMesh(unitBox, materials[key], records.length);
      mesh.receiveShadow = true;
      mesh.name = `${key} fixtures`;
      records.forEach((record, i) => {
        const { width, height, depth, x, y, z, yaw, tilt } = record;
        transform.position.set(x, y, z);
        transform.scale.set(width, height, depth);
        transform.rotation.set(0, yaw, tilt, 'YXZ');
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
      });
      root.add(mesh);
    }
  }
  return { box, segment, posts, finish };
}

function layFloor(mesh) {
  const turfRadius = 32.7;
  const far = straight + turfRadius;
  const extent = x => Math.sqrt(turfRadius ** 2 - Math.max(0, Math.abs(x) - straight) ** 2);
  let stripe = 0;
  for (let left = -far; left < far; left += 7.3) {
    const right = Math.min(far, left + 7.3);
    const cuts = positions(left, right, .35);
    const key = stripe++ % 2 ? 'grassDark' : 'grassLight';
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1];
      const b = cuts[i];
      const da = extent(a);
      const db = extent(b);
      mesh.write(key, [[a, .012, -da], [a, .012, da], [b, .012, db], [b, .012, -db]]);
    }
  }
  mesh.strip('track', 32.68, 41.8, .014);
  mesh.strip('inset', 32.68, 33.7, .015);
  mesh.strip('apron', 41.78, 64.15, -.01);
  for (let lane = 0; lane <= 7; lane++) {
    const radius = 33.62 + lane * 1.123;
    mesh.strip('line', radius, radius + .054, .019);
  }
  mesh.strip('seam', 42.25, 42.34, .002);
  mesh.strip('line', 43.2, 43.27, .002);
  mesh.strip('line', 63.97, 64.02, .002);
  for(const [from,to] of passages)mesh.strip('portal',42.4,64.08,.003,from-.15,to+.2);

  for (const x of [-50, 0, 50]) {
    const half = x ? 29.2 : 29.25;
    mesh.write('turfLine', [[x, .019, -half], [x, .019, half], [x + .06, .019, half], [x + .06, .019, -half]]);
  }
  for (const z of [-29.2, 29.2]) {
    mesh.write('turfLine', [[-50, .019, z], [-50, .019, z + .06], [50, .019, z + .06], [50, .019, z]]);
  }
  for (let i = 0; i < 72; i++) {
    const edge = (n, radius) => [Math.cos(n * Math.PI / 36) * radius, .019, Math.sin(n * Math.PI / 36) * radius];
    mesh.write('turfLine', [edge(i, 8.45), edge(i + 1, 8.45), edge(i + 1, 8.51), edge(i, 8.51)]);
  }
}

function makeTerraces(mesh, props) {
  const stairCenters = [
    2, 47, 70, quarter + 6, quarter + 29, quarter + 53, quarter + 73,
    quarter + 94, quarter + 120, quarter + 148, 235, 262, 289,
    3 * quarter + 71, 3 * quarter + 94, 3 * quarter + 119, 3 * quarter + 146,
    3 * quarter + 172, 3 * quarter + 198, perimeter - 24,
  ].filter(distance => distance > 0 && distance < perimeter &&
    !passages.some(([from,to])=>distance>from-2.2&&distance<to+2.2));
  const gaps = stairCenters.map(distance => ({
    a: distance - (Math.abs(distance - (quarter + 32)) < 5 ? 2.12 : 1.24),
    b: distance + (Math.abs(distance - (quarter + 32)) < 5 ? 2.12 : 1.24),
    entrance: false,
  }));
  gaps.push(...passages.map(([a,b])=>({a,b,entrance:true})));
  gaps.sort((a, b) => a.a - b.a);
  const blocks = [];
  let start = 0;
  for (const { a, b } of gaps) {
    if (a - start > .25) blocks.push([start, a]);
    start = Math.max(start, b);
  }
  blocks.push([start, perimeter]);

  const tiers = [
    { radius: 44.2, base: .25, count: 10, rise: .40, tread: 1.05 },
    { radius: 55.85, base: 4.24, count: 8, rise: .38, tread: .95 },
  ];
  for (const [from, to] of blocks) {
    const mid = (from + to) / 2;
    const outerBack = mid > quarter + 68 && mid < 3 * quarter + 32 ? 'alternate' : 'tread';
    for (const { radius, base, count, rise, tread } of tiers) {
      for (let row = 0; row < count; row++) {
        const low = base + row * rise;
        const high = low + rise;
        const r = radius + row * tread;
        mesh.strip(row % 3 === 1 ? outerBack : 'tread', r, r + tread + .002, high, from, to);
        mesh.wall('riser', r, row === 0 && radius < 50 ? 0 : low, high, from, to);
        mesh.strip('nosing', r + .005, r + .11, high + .002, from, to);
        if (to - from > 3) {
          const seatFrom = from + .74;
          const seatTo = to - .74;
          mesh.strip('bleacher', r + .51, r + .8, high + .11, seatFrom, seatTo);
          mesh.wall('bleacher', r + .51, high + .044, high + .11, seatFrom, seatTo);
          for (const sample of positions(seatFrom, seatTo, 3.2)) {
            const [x, z] = boundary(r + .64, sample);
            props.box('bleacher', .095, .105, .11, x, high + .051, z);
          }
        }
      }
      for (const edge of [from, to]) {
        mesh.write('side', [
          at(radius, edge, base), at(radius + count * tread, edge, base),
          at(radius + count * tread, edge, base + count * rise), at(radius, edge, base + rise),
        ]);
      }
    }
    mesh.strip('alternate', 54.7, 55.9, 4.25, from, to);
    if (to - from > 2.1) {
      props.posts('rail', 44.32, from + .38, to - .38, .66, 1.49, 1.98);
      props.posts('rail', 54.79, from + .46, to - .46, 4.27, 5.12, 1.87);
      props.posts('rail', 63.41, from + .32, to - .32, 7.29, 8.22, 1.82);
    }
    mesh.wall('side', 63.46, 0, 7.58, from, to, false);
    mesh.strip('limestone', 63.15, 64.04, 7.53, from, to);
    mesh.wall('seam', 64.03, 7.35, 7.53, from, to, false);
    mesh.wall('side', 64, 0, 1.25, from, to, false);
    mesh.strip('side', 63.45, 64, 1.25, from, to);
    for (const sample of positions(from + .22, to - .22, 4.3)) {
      const [x, z] = boundary(63.69, sample);
      const [a, b] = boundary(63.69, sample + .1);
      const yaw = -Math.atan2(b - z, a - x);
      props.box('limestone', .64, 7.62, .52, x, 3.79, z, yaw);
      props.box('seam', .73, .105, .56, x, 6.93, z, yaw);
    }
  }

  for (const { a, b, entrance } of gaps) {
    if (entrance) continue;
    for (const { radius, base, count, rise, tread } of tiers) {
      for (let step = 0; step < count * 2; step++) {
        const r = radius + step * tread * .5;
        const y = base + (step + 1) * rise * .5;
        mesh.strip('alternate', r, r + tread * .5, y, a, b);
        mesh.wall('riser', r, y - rise * .5, y, a, b);
        mesh.strip('nosing', r, r + .11, y + .003, a, b);
      }
    }
    mesh.strip('alternate', 54.7, 55.9, 4.25, a, b);
    mesh.wall('side', 63.46, 0, 7.53, a, b, false);
    mesh.strip('limestone', 63.15, 64.04, 7.53, a, b);
  }

  for (const [edge, off] of passages.flatMap(([from,to])=>[[from,-.16],[to,.16]])) {
    mesh.write('side', [
      at(44.2, edge, 0), at(63.44, edge, 0), at(63.44, edge, 7.52),
      at(56.5, edge, 4.9), at(54.9, edge, 4.24), at(44.2, edge, .64),
    ]);
    for (const [start, end, y, height] of [[44.1, 54.8, .46, .92], [54.8, 63.3, .68, 1.36]]) {
      const [a, b] = boundary(start, edge + off);
      const [c, d] = boundary(end, edge + off);
      props.segment('limestone', a, b, c, d, y, height, .44);
    }
    const innerFace = edge - off * .9;
    for (let r = 48; r < 63; r += 2.18) {
      const [x, z] = boundary(r, innerFace);
      const [a, b] = boundary(r + .35, innerFace);
      props.segment('seam', x, z, a, b, r < 54.8 ? .42 : .63, .16, .044);
      props.segment('bulb', x + .055, z - off * .18, a - .04, b - off * .18,
        r < 54.8 ? .435 : .645, .055, .039);
      const corner = edge + off * .34;
      const [px, pz] = boundary(r, corner);
      const [qx, qz] = boundary(r + .045, corner);
      const top = Math.min(6.95, .42 + (r - 44) * .36);
      props.segment('seam', px, pz, qx, qz, top / 2, top, .05);
    }
  }

  for (const z of [-61.9, 61.9]) {
    for (const x of [-28.6, 28.6]) {
      props.box('side', 4.2, 2.43, 3.22, x, 8.15, z);
      props.box('limestone', 4.65, .15, 3.66, x, 9.4, z);
      props.box('dark', 2.8, .94, .038, x, 8.38, z - Math.sign(z) * 1.63);
      props.box('brass', 2.95, .07, .055, x, 7.89, z - Math.sign(z) * 1.64);
      for (const mullion of [-.88, 0, .88]) {
        props.box('seam', .065, .87, .049, x + mullion, 8.38, z - Math.sign(z) * 1.66);
      }
    }
  }
}

function addChairs(THREE, root, materials) {
  const part = new THREE.BoxGeometry(1, 1, 1);
  const rod = new THREE.CylinderGeometry(.5, .5, 1, 3, 1, true);
  const shells = new THREE.InstancedMesh(part, materials.seat, stadium.seats.length * 3);
  const legs = new THREE.InstancedMesh(rod, materials.bareMetal, stadium.seats.length * 4);
  const contactMap = groundingTexture(THREE);
  const contacts = contactMap ? new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false }), stadium.seats.length) : null;
  if (contacts) contacts.name = 'Chair ground contact';
  shells.name = 'S page 1 · 2,988 mapped practice chair marks';
  legs.name = 'Chair frame legs';
  shells.receiveShadow = true;
  const pose = new THREE.Object3D();
  const sectionColors = new Map(stadium.sections.map(({ id, college, group }) => {
    const color = new THREE.Color(collegeColors[college]);
    color.offsetHSL(group === 'FB' ? -.018 : group === 'FG' ? .014 : 0,
      group === 'M' ? .04 : -.03, group === 'FB' ? .04 : group === 'FG' ? -.035 : 0);
    return [id, color];
  }));
  const random = seeded(606);
  const color = new THREE.Color();
  function place(mesh, i, x, y, z, width, height, depth, tilt = 0) {
    pose.position.set(x, y, z);
    pose.scale.set(width, height, depth);
    pose.rotation.set(0, 0, tilt);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  }
  stadium.seats.forEach((seat, i) => {
    const [px, pz] = seat.sourcePx;
    const x = (px - 1870) * .0625;
    const z = (pz - 1228) * .054;
    color.copy(sectionColors.get(seat.sectionId)).multiplyScalar(.86 + .25 * random());
    if (contacts) place(contacts, i, x - .015, .022, z, .67, 1, .53);
    place(shells, i * 3, x, .437, z, .404, .071, .312);
    place(shells, i * 3 + 1, x + .192, .658, z, .057, .39, .322, -.11);
    place(shells, i * 3 + 2, x + .222, .836, z, .073, .053, .314, -.11);
    for (let j = 0; j < 3; j++) shells.setColorAt(i * 3 + j, color);
    for (let leg = 0; leg < 4; leg++) {
      const ox = leg < 2 ? -.155 : .154;
      const oz = leg % 2 ? .117 : -.117;
      place(legs, i * 4 + leg, x + ox, .224, z + oz, .033, .42, .027, leg < 2 ? -.065 : .065);
    }
  });
  if (contacts) root.add(contacts);
  root.add(legs, shells);

  const baseColors=shells.instanceColor.array.slice();
  const sectionGold=new THREE.Color(0x91b9f1);
  const chairGold=new THREE.Color(0xf8f9fd);
  let lastSection=null,lastPractice;
  return (sectionId,practiceId)=>{
    if(sectionId===lastSection&&practiceId===lastPractice)return;
    lastSection=sectionId;
    lastPractice=practiceId;
    stadium.seats.forEach((seat,index)=>{
      color.fromArray(baseColors,index*9);
      if(sectionId){
        if(seat.id===practiceId&&seat.sectionId===sectionId)color.copy(chairGold);
        else if(seat.sectionId===sectionId)color.lerp(sectionGold,.78);
        else color.multiplyScalar(.70);
      }
      for(let part=0;part<3;part++)shells.setColorAt(index*3+part,color);
    });
    shells.instanceColor.needsUpdate=true;
  };
}

function addPanel(THREE, root, map, x, y, z, width, height, yaw = 0) {
  const geometry = new THREE.PlaneGeometry(width, height);
  const material = new THREE.MeshBasicMaterial({ color: map ? 0xffffff : 0x446b9b, map, toneMapped: false });
  const screen = new THREE.Mesh(geometry, material);
  screen.name = 'Original luminous signage';
  screen.rotation.y = Math.PI / 2 + yaw;
  screen.position.set(x, y, z);
  root.add(screen);
  return screen;
}

function addStage(THREE, root, materials, props, wingArtwork) {
  const shape = new THREE.Shape(westDeck.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .85, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
  const stage = new THREE.Mesh(geometry, [materials.deckTop, materials.deck]);
  stage.name = 'S page 1 · west ceremony deck outline';
  stage.receiveShadow = true;
  root.add(stage);
  const sweep = {value:0};
  const strength = {value:0};

  for (const side of [-1, 0, 1]) {
    const z = side * 8.8;
    const x = side ? -65.7 : -68.3;
    const y = side ? 3.84 : 4.16;
    const width = side ? 6.19 : 10.65;
    const height = side ? 3.92 : 4.66;
    const yaw = -side * .29;
    props.box('dark', .43, height + .44, width + .46, x, y, z, yaw);
    props.box('brass', .145, height + .155, width + .165, x + .224, y, z, yaw);
    const screen = addPanel(THREE, root, side ? wingArtwork : screenArtwork(THREE, 'center'),
      x + .328, y, z - Math.sin(yaw) * .328, width, height, yaw);
    screen.name = side ? 'Ceremony illuminated side screen' : 'Ceremony illuminated central screen';
    screen.material.color.setHex(0xe0ecff);
    screen.material.onBeforeCompile = shader => {
      shader.uniforms.stageSweep = sweep;
      shader.uniforms.stageStrength = strength;
      shader.fragmentShader = 'uniform float stageSweep, stageStrength;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float edgeLight = (vMapUv.x + vMapUv.y*.15 - stageSweep) * 5.3;
        diffuseColor.rgb *= .90 + stageStrength * (.10 + .24 * exp(-edgeLight * edgeLight));
      `);
    };
    for (const rail of [-1, 1]) {
      const zOff = rail * (width * .5 + .38);
      const dx = zOff * Math.sin(yaw);
      const dz = zOff * Math.cos(yaw);
      props.box('steel', .44, height + .98, .18, x + dx, y - .19, z + dz, yaw);
      props.box('cyan', .045, height - .08, .05, x + dx + .239, y, z + dz, yaw);
    }
    for (let i = 0; i < (side ? 8 : 12); i++) {
      const t = i / (side ? 7 : 11) - .5;
      const local = t * (width + .44);
      const dz = local * Math.cos(yaw);
      const dx = local * Math.sin(yaw);
      props.box('steel', .35, .22, .24, x + dx + .035, y + height / 2 + .43, z + dz, yaw);
      props.box('bulb', .021, .065, .093, x + dx + .224, y + height / 2 + .433, z + dz, yaw);
    }
  }

  props.box('steel', .44, .27, 24.7, -67.59, 6.7, 0);
  for (const side of [-1, 1]) {
    const z = side * 12.6;
    props.box('limestone', 1.14, 6.69, 1.22, -64, 3.87, z);
    props.box('side', .96, 5.19, .9, -62.95, 3.13, z + side * .6);
    props.box('brass', 1.26, .115, 1.37, -64, 7.255, z);
    props.box('cyan', .045, 4.86, .083, -63.405, 3.63, z - side * .35);
    for (let i = 0; i < 7; i++) {
      props.box('dark', .82, .265, .61, -63.35, 4.98 - i * .32, z - side * 1.6);
    }
  }

  for (let step = 0; step < 4; step++) {
    const height = .17 * (4 - step);
    props.box('deck', .32, height, 5.3, westDeck[4][0] + .16 + .32 * step, height / 2, 0);
    props.box('brass', .041, .022, 5.32, westDeck[4][0] + .31 + .32 * step, height + .008, 0);
  }
  for (let i = 0; i < 10; i++) {
    const z = (i - 4.5) * .57;
    props.box('inset', .045, .016, .15, -57.35, .858, z);
  }
  // Scattered ceremony floor fixtures outside the central presentation zone.
  for (const z of [-10.1, -6.6, 6.6, 10.1]) {
    props.box('dark', .29, .28, .52, -58.7, .996, z);
    props.box('cyan', .014, .058, .23, -58.549, 1.04, z);
  }
  const stageKeys=[];
  for(const side of [-1,1]){
    const key=new THREE.SpotLight(side<0?0xffdfbb:0xb5d3ff,0,28,.48,.75,2);
    key.position.set(-63.35,6.96,side*12.45);
    key.target.position.set(-58.7,.86,side*2.1);
    const housing=new THREE.Mesh(new THREE.BoxGeometry(.58,.40,.55),materials.steel);
    housing.position.copy(key.position);
    housing.lookAt(key.target.position);
    const face=new THREE.Mesh(new THREE.CircleGeometry(.14,20),materials.cyan);
    face.position.z=.281;
    housing.add(face);
    root.add(housing,key,key.target);
    stageKeys.push(key);
  }
  return (beat, intensity) => {
    sweep.value = -.18 + 1.52 * beat;
    strength.value = intensity;
    for(const key of stageKeys)key.intensity=80+145*intensity;
  };
}

function addArch(THREE, root, props) {
  const x = 4;
  const z = -36;
  for (const side of [-1, 1]) {
    const outer = z + side * 2.45;
    props.box('limestone', .99, 3.72, .61, x, 1.86, outer);
    props.box('dark', 1.21, .085, .88, x, 3.72, outer);
    props.box('cyan', .027, 2.94, .067, x + .509, 1.78, outer - side * .153);
    props.box('cyan', .027, 2.94, .067, x - .509, 1.78, outer - side * .153);
  }
  props.box('dark', .92, .89, 5.7, x, 3.726, z);
  props.box('brass', .95, .066, 5.75, x, 4.212, z);
  props.box('brass', .95, .06, 5.7, x, 3.27, z);
  const map = archArtwork(THREE);
  const east = addPanel(THREE, root, map, x + .469, 3.73, z, 4.96, .78);
  const west = addPanel(THREE, root, map, x - .469, 3.73, z, 4.96, .78, Math.PI);
  east.name = west.name = 'North procession arch Arabic sign';
}

function addFieldScreens(THREE, root, props, artwork) {
  const screens = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.62, .91),
    new THREE.MeshBasicMaterial({ color: artwork ? 0xffffff : 0x446b9b, map: artwork, toneMapped: false }), 12);
  screens.name = 'S page 1 · auxiliary sideline displays, illustrative reproduction';
  const pose = new THREE.Object3D();
  let index = 0;
  for (const side of [-1, 1]) {
    const z = side * 28.1;
    for (const x of [-20.7, -9.2, 2.5, 14.1, 25.7, 37.2]) {
      pose.position.set(x, 1.45, z - side * .103);
      pose.rotation.y = side === 1 ? Math.PI : 0;
      pose.updateMatrix();
      screens.setMatrixAt(index++, pose.matrix);
      props.box('dark', 1.76, 1.07, .168, x, 1.45, z);
      props.box('steel', .075, .94, .075, x - .69, .46, z);
      props.box('steel', .075, .94, .075, x + .69, .46, z);
      props.box('deck', .25, .065, .43, x - .69, .034, z);
      props.box('deck', .25, .065, .43, x + .69, .034, z);
    }
  }
  root.add(screens);
}

function addAttendants(THREE, root) {
  const positions = [
    { x: -60.3, y: .85, z: -9.28, angle: .48, color: 0x253746, robe: true },
    { x: -60.8, y: .85, z: 9.14, angle: 1.84, color: 0x2c3b46, robe: true },
    { x: -61.8, y: .85, z: 8.28, angle: -.62, color: 0x313941, robe: false },
    { x: 39.8, y: .016, z: -25.45, angle: .42, color: 0x495660, robe: false },
    { x: 27.4, y: .016, z: 26.02, angle: -.78, color: 0x3f535d, robe: false },
  ];
  const geometry = {
    head: new THREE.SphereGeometry(1, 12, 8),
    rounded: new THREE.CapsuleGeometry(.5, .54, 3, 8),
    jacket: new THREE.CylinderGeometry(.71, .61, 1, 9),
    gown: new THREE.CylinderGeometry(.6, .89, 1, 9),
    plate: new THREE.BoxGeometry(1, 1, 1),
  };
  const dark = 0x222930;
  const collar = 0xa3a9a0;
  const vertices = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const pose = new THREE.Object3D();
  const partPose = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const vector = new THREE.Vector3();
  const tint = new THREE.Color();
  positions.forEach(({x,y,z,angle,color,robe}, index) => {
    pose.position.set(x,y,z);
    pose.rotation.y = angle;
    pose.scale.setScalar(1 + (index % 3 - 1) * .041);
    pose.updateMatrix();
    const skin = [0xb58b6e,0x8d6752,0x956d50][index % 3];
    function shape(part, shade, scale, position, tilt = 0) {
      const g = geometry[part];
      partPose.position.set(...position);
      partPose.scale.set(...scale);
      partPose.rotation.z = tilt;
      partPose.updateMatrix();
      matrix.multiplyMatrices(pose.matrix, partPose.matrix);
      normalMatrix.getNormalMatrix(matrix);
      tint.setHex(shade);
      const offset = vertices.length / 3;
      for (let v = 0; v < g.attributes.position.count; v++) {
        vector.fromBufferAttribute(g.attributes.position, v).applyMatrix4(matrix);
        vertices.push(vector.x, vector.y, vector.z);
        vector.fromBufferAttribute(g.attributes.normal, v).applyNormalMatrix(normalMatrix);
        normals.push(vector.x, vector.y, vector.z);
        colors.push(tint.r, tint.g, tint.b);
      }
      for (const vertex of g.index.array) indices.push(vertex + offset);
    }
    shape(robe ? 'gown' : 'jacket', color, [.34, robe ? .99 : .57, .235],
      [0, robe ? .91 : 1.07, 0]);
    for (const side of [-1, 1]) {
      shape('rounded', dark, [.138, .49, .125], [side * .103, .43, side * .022], -side * .07);
      shape('head', dark, [.085, .05, .157], [side * .116, .052, .068 + side * .019]);
      shape('rounded', color, [.125, .299, .129], [side * .246, 1.05, .015], side * .145);
      shape('head', skin, [.048, .079, .047], [side * .281, .815, .034]);
    }
    shape('rounded', collar, [.142, .071, .113], [0, 1.367, .012]);
    shape('head', skin, [.13, .164, .128], [0, 1.509, .014]);
    shape('head', dark, [.129, .107, .123], [0, 1.578, -.01]);
    if (robe) shape('plate', dark, [.361, .035, .301], [0, 1.659, .002], .078);
  });
  for (const part of Object.values(geometry)) part.dispose();
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mesh.setIndex(indices);
  const visitors = new THREE.Mesh(mesh, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.87 }));
  visitors.name = 'Illustrative ceremony attendants outside the walking routes';
  visitors.castShadow = true;
  visitors.receiveShadow = true;
  root.add(visitors);
}

function addFloodlights(THREE, bowl) {
  const rig=new THREE.Group();
  rig.name='Illustrative stadium floodlight towers';
  bowl.add(rig);
  const metal=new THREE.MeshStandardMaterial({color:0x3d4b61,roughness:.52,metalness:.62});
  const lamp=new THREE.MeshBasicMaterial({color:0xf6f9ff,toneMapped:false});
  const mastShape=new THREE.CylinderGeometry(.22,.58,22,10);
  const baseShape=new THREE.CylinderGeometry(.92,1.18,1.15,10);
  const rackShape=new THREE.BoxGeometry(5.1,2.35,.42);
  const lensShape=new THREE.BoxGeometry(.64,.69,.16);
  const beam=new THREE.ShaderMaterial({
    uniforms:{brightness:{value:0},color:{value:new THREE.Color(0x9fbef6)}},
    side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      varying float facing, lengthwise;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        facing=abs(dot(normalize(normalMatrix*normal),normalize(-view.xyz)));
        lengthwise=uv.y;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float brightness;
      uniform vec3 color;
      varying float facing, lengthwise;
      void main(){
        float edge=smoothstep(.04,.57,facing);
        float falloff=smoothstep(0.,.26,lengthwise)*(.35+.65*lengthwise);
        gl_FragColor=vec4(color,brightness*edge*falloff);
        #include <colorspace_fragment>
      }`
  });
  const lights=[];
  const up=new THREE.Vector3(0,1,0);
  for(const end of [-1,1])for(const side of [-1,1]){
    const x=end*57,z=side*54;
    const base=new THREE.Mesh(baseShape,metal);
    const mast=new THREE.Mesh(mastShape,metal);
    base.position.set(x,.38,z);
    mast.position.set(x,11.15,z);
    const rack=new THREE.Mesh(rackShape,metal);
    rack.position.set(x,22.6,z);
    const focus=new THREE.Vector3(end*21,0,-side*8);
    rack.lookAt(focus);
    const panels=new THREE.InstancedMesh(lensShape,lamp,12);
    const lens=new THREE.Matrix4();
    for(let row=0;row<2;row++)for(let col=0;col<6;col++){
      panels.setMatrixAt(row*6+col,lens.makeTranslation((col-2.5)*.79,(row-.5)*.89,.25));
    }
    rack.add(panels);
    const spot=new THREE.SpotLight(end<0?0xffe7ca:0xc5dcff,0,105,.47,.62,2);
    spot.position.copy(rack.position);
    spot.target.position.copy(focus);
    lights.push(spot);
    const axis=rack.position.clone().sub(focus);
    const volume=new THREE.Mesh(new THREE.ConeGeometry(axis.length()*.27,axis.length(),30,1,true),beam);
    volume.name='Floodlight haze';
    // The clearance probes should hit the mast and housing, but can pass through the light.
    volume.userData.nonSolid=true;
    volume.position.copy(focus).lerp(rack.position,.5);
    volume.quaternion.setFromUnitVectors(up,axis.normalize());
    volume.renderOrder=1;
    rig.add(base,mast,rack,spot,spot.target,volume);
  }
  return strength=>{
    for(const light of lights)light.intensity=2100+3900*strength;
    beam.uniforms.brightness.value=.022+.048*strength;
  };
}

export function buildBowl(THREE) {
  const bowl = new THREE.Group();
  bowl.name = 'KFUPM stadium · organizer-plan reconstruction';
  const materials = palette(THREE);

  const shell = new THREE.Group();
  shell.name = 'Site floor and terraced bowl';
  bowl.add(shell);
  const meshes = accumulator(THREE, shell, materials);
  const props = fixtures(THREE, shell, materials);
  layFloor(meshes);
  makeTerraces(meshes, props);
  meshes.finish();
  props.finish();

  const event = new THREE.Group();
  event.name = 'Historical seating diagram and illustrative ceremony staging';
  bowl.add(event);
  bowl.userData.highlightSeating=addChairs(THREE, event, materials);
  const staging = fixtures(THREE, event, materials);
  const wingArtwork = screenArtwork(THREE, 'wing');
  bowl.userData.sampleStage = addStage(THREE, event, materials, staging, wingArtwork);
  bowl.userData.sampleFloodlights = addFloodlights(THREE, bowl);
  addArch(THREE, event, staging);
  addFieldScreens(THREE, event, staging, wingArtwork);
  staging.finish();
  addAttendants(THREE, event);
  return bowl;
}

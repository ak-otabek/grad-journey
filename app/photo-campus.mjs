import * as THREE from './assets/three.module.js';
import { createCampusModel, lift } from './redraw/campus-model.mjs';
import { boundary, greens, sportSurfaces } from './redraw/campus-trace.mjs';
import { stadium } from './redraw/stadium-data.mjs';
import { streets, surfaces } from './assets/dhahran-osm.mjs';
import { metresToCampus, campusGround } from './campus-geo.mjs';
import { mappedToRedraw } from './campus-registration.mjs';

const { center: [pitchX, pitchZ], east } = stadium.pitchBasis;
const [cos, sin] = east.map(value => value / Math.hypot(...east));
// One horizontal scale preserves the approved relative plan dimensions. The
// independent height scale aligns the seating rim with the live bowl's grade.
const xzScale = 8.55;
const yScale = 4.5;
const groundY = -.21;

export function photoPoint([x, y, z]) {
  return [
    xzScale * (cos * (x - pitchX) + sin * (z - pitchZ)),
    groundY + y * yScale,
    xzScale * (-sin * (x - pitchX) + cos * (z - pitchZ))
  ];
}

export function redrawPoint([x, y, z]) {
  const [u, v] = mappedToRedraw([x, z]);
  return [u, y - campusGround(x, z) + groundY, v];
}

const planPolygon = points => points.map(point => {
  const [x, , z] = photoPoint(lift(point));
  return [x, z];
});
export const photoBoundary = planPolygon(boundary);
// The approved trace fixes the playing surfaces. Keep mapped paths on their
// perimeter where different capture dates or local scale disagree.
const protectedSurfaces = [greens[0], ...sportSurfaces.map(surface => surface.points)].map(planPolygon);

function contains([x, z], polygon = photoBoundary) {
  return polygon.reduce((inside, [ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    const cross = (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az);
    return cross ? !inside : inside;
  }, false);
}

export function visibleSpans(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const cuts = [0, 1];
  for (const polygon of [photoBoundary, ...protectedSurfaces]) {
    for (let index = 0; index < polygon.length; index++) {
      const [x, z] = polygon[index];
      const [u, v] = polygon[(index + 1) % polygon.length];
      const ex = u - x, ez = v - z;
      const det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-8) continue;
      const t = ((x - a[0]) * ez - (z - a[1]) * ex) / det;
      const q = ((x - a[0]) * dz - (z - a[1]) * dx) / det;
      if (t > 0 && t < 1 && q >= 0 && q <= 1) cuts.push(t);
    }
  }
  cuts.sort((u, v) => u - v);
  const at = t => [a[0] + t * dx, a[1] + t * dz];
  return cuts.slice(1).flatMap((t, i) => {
    const previous = cuts[i];
    const middle = at((previous + t) / 2);
    return t - previous > 1e-8 && contains(middle) &&
      !protectedSurfaces.some(polygon => contains(middle, polygon)) ? [[at(previous), at(t)]] : [];
  });
}

function mappedPlan() {
  const group = new THREE.Group();
  group.name = 'OpenStreetMap roads, footpaths and surface parking registered to the approved redraw';
  const points = { road: [], walk: [], parking: [] };
  function add(key, color) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points[key], 3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ color, roughness: .97, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Registered OSM ' + key;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const mapped = point => mappedToRedraw(metresToCampus(point));
  const groundLayer = groundY + .09;
  for (const [, kind, ring] of surfaces) {
    if (kind !== 'parking') continue;
    const polygon = ring.map(mapped);
    // Keep authored entries and bays along the eastern approach. Traced lots
    // have a higher surface and retain their individual parking markings.
    if (!polygon.every(point => contains(point))) continue;
    const triangulation = THREE.ShapeUtils.triangulateShape(polygon.map(point => new THREE.Vector2(...point)), []);
    for (const face of triangulation) for (const index of face) {
      const [x, z] = polygon[index];
      points.parking.push(x, groundLayer, z);
    }
  }
  for (const [, kind, width, line] of streets) {
    const key = kind === 'walk' ? 'walk' : 'road';
    const height = groundLayer + (key === 'walk' ? .045 : .023);
    const half = key === 'walk' ? Math.min(1.05, width * .45) : width * .47;
    const path = line.map(metresToCampus);
    for (let index = 1; index < path.length; index++) {
      const a = path[index - 1], b = path[index];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const divisions = Math.ceil(length / 14);
      for (let step = 0; step < divisions; step++) {
        const at = t => mappedToRedraw(a.map((value, axis) => value + (b[axis] - value) * t));
        for (const [[x, z], [u, v]] of visibleSpans(at(step / divisions), at((step + 1) / divisions))) {
          const length = Math.hypot(u - x, v - z);
          if (length < .001) continue;
          const dx = -(v - z) / length * half, dz = (u - x) / length * half;
          points[key].push(
            x + dx, height, z + dz, u + dx, height, v + dz, x - dx, height, z - dz,
            x - dx, height, z - dz, u + dx, height, v + dz, u - dx, height, v - dz
          );
        }
      }
    }
  }
  add('parking', 0x7d8e8b);
  add('road', 0x64736c);
  add('walk', 0x9ba99f);
  return group;
}

export function createPhotoCampus() {
  const { root, verification } = createCampusModel();
  const group = new THREE.Group();
  group.name = '4197 approved photo-derived campus';
  root.matrixAutoUpdate = false;
  const [tx, ty, tz] = photoPoint([0, 0, 0]);
  root.matrix.set(
    xzScale * cos, 0, xzScale * sin, tx,
    0, yScale, 0, ty,
    -xzScale * sin, 0, xzScale * cos, tz,
    0, 0, 0, 1
  );
  // Seat fixtures and camera rails use the same centered, east-pointing pitch.
  // The detailed walk renders its organizer-plan bowl at this landmark.
  const photoStadium = root.getObjectByName('Stadium 36 · campus placement');
  photoStadium.traverse(node => { node.castShadow = false; });
  group.add(root, mappedPlan());

  const landmark = name => {
    const points = verification.get(name);
    const center = points.reduce((result, point) => result.map((value, i) => value + point[i] / points.length), [0, 0, 0]);
    const position = photoPoint(center);
    position[1] += 2;
    return position;
  };
  const landmarks = new Map([
    ['building-54', landmark('Building 54')],
    ['building-60', landmark('Building 60')],
    ['building-68', landmark('Building 68')],
    ['building-39', landmark('Building 39')],
    ['building-11', landmark('Building 11')],
    ['medical-center', landmark('Health services')],
    ['tower', landmark('Water tower')],
    ['parking-54', landmark('Stadium accessible parking')],
    ['parking-60', landmark('Stadium main parking')],
  ]);
  return { group, photoStadium, landmarks };
}

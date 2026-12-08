import assert from 'node:assert/strict';
import test from 'node:test';
import { geoToCampus, campusToGeo, ARRIVAL_WALK } from '../campus-geo.mjs';
import { campusControlPoints, mappedToRedraw, redrawToMapped, registrationCells } from '../campus-registration.mjs';

function near(a, b) {
  assert.equal(a.length, b.length);
  a.forEach((value, index) => assert.ok(Math.abs(value - b[index]) < 1e-7, `${a} differs from ${b}`));
}

function signedArea([[ax, az], [bx, bz], [cx, cz]]) {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

test('the photo registration preserves its control points and has a continuous inverse', () => {
  for (const [, mapped, traced] of campusControlPoints) {
    near(mappedToRedraw(mapped), traced);
    near(redrawToMapped(traced), mapped);
  }
  for (const cell of registrationCells) {
    const mapped = cell.map(index => campusControlPoints[index][1]);
    const traced = cell.map(index => campusControlPoints[index][2]);
    assert.ok(signedArea(mapped) * signedArea(traced) > 0);
    for (const weights of [[.2, .3, .5], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]) {
      const point = [0, 1].map(axis => mapped.reduce((sum, vertex, i) => sum + vertex[axis] * weights[i], 0));
      near(redrawToMapped(mappedToRedraw(point)), point);
    }
  }
  near(mappedToRedraw([1200, 1200]), [1200, 1200]);
});

test('the gate walk endpoints stay fixed with the overview path within four scene units', () => {
  near(mappedToRedraw(ARRIVAL_WALK[0]), ARRIVAL_WALK[0]);
  near(mappedToRedraw(ARRIVAL_WALK.at(-1)), ARRIVAL_WALK.at(-1));
  for (const [x, z] of ARRIVAL_WALK) {
    const [u, v] = mappedToRedraw([x, z]);
    assert.ok(Math.hypot(u - x, v - z) < 4);
  }
});

test('overview GPS can return to geographic coordinates', () => {
  const [lat, lng] = [26.30800586, 50.15288026];
  const [x, , z] = geoToCampus(lat, lng);
  const { latitude, longitude } = campusToGeo(...redrawToMapped(mappedToRedraw([x, z])));
  near([latitude, longitude], [lat, lng]);
});

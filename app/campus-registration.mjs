// OSM local campus coordinates matched to the approved SVG model. Fixed
// perimeter points return to the geographic frame outside the illustration.
// In particular the stadium, portal and authored walk retain the bowl frame.
export const campusControlPoints = [
  ["West boundary", [-1600, 0], [-1600, 0]],
  ["Northwest boundary", [-1600, -1500], [-1600, -1500]],
  ["North boundary", [0, -1500], [0, -1500]],
  ["Northeast boundary", [900, -1500], [900, -1500]],
  ["East boundary", [900, 0], [900, 0]],
  ["Southeast boundary", [900, 950], [900, 950]],
  ["South boundary", [0, 950], [0, 950]],
  ["Southwest boundary", [-1600, 950], [-1600, 950]],
  ["Stadium northwest", [-115, -90], [-115, -90]],
  ["Stadium northeast", [114, -90], [114, -90]],
  ["Stadium southwest", [-115, 88], [-115, 88]],
  ["Stadium southeast", [121, 88], [121, 88]],
  ["East Gate 3", [90, 32], [90, 32]],
  ["Photo gate walk approach", [141, 79], [141, 79]],
  ["Building 54", [193, 172], [205, 167]],
  ["Building 60", [92, 133], [98, 142]],
  ["Building 68", [-535, -602], [-524, -505]],
  ["Building 40", [-416, -632], [-421, -552]],
  ["Building 39", [-316, -500], [-314, -443]],
  ["Water Tower", [-683, -530], [-695, -419]],
  ["Building 11", [-648, -96], [-604, -31]],
  ["Building 59", [-513, -417], [-495, -326]],
  ["Building 9", [-637, -274], [-604, -206]],
  ["Building 20", [-772, -172], [-726, -100]],
  ["Building 24", [-576, -5], [-522, 26]],
  ["Building 76", [-435, 7], [-394, 15]],
  ["Building 70", [151, -671], [133, -636]],
  ["Building 58", [175, -794], [161, -754]],
  ["Medical Center", [-276, 100], [-244, 106]],
  ["Academic Belt western turn", [-887, -137], [-846, -139]],
  ["Academic Belt stadium junction", [-224, -276], [-167, -273]],
  ["Academic Belt southwest bend", [-485, 109], [-466, 116]],
  ["Academic Belt eastern bend", [332, -637], [331, -641]],
  ["Academic Belt northern apex", [-669, -1136], [-668, -1136]],
  ["Parking 60", [-75, 155], [-103, 153]],
  ["Parking 54", [192, 84], [206, 113]],
  ["Parking 59", [-315, -158], [-323, -159]],
];

// Shared Delaunay topology for both coordinate planes. The point ordering and
// signed area are covered by the registration test so the inverse stays unique.
const triangles = [
  [8, 9, 12], [10, 8, 12], [11, 12, 13], [4, 5, 14], [5, 6, 14], [11, 13, 14],
  [12, 11, 15], [11, 14, 15], [0, 1, 19], [16, 17, 21], [17, 18, 21], [19, 16, 21],
  [19, 21, 22], [19, 22, 23], [22, 20, 23], [24, 20, 25], [18, 17, 26], [2, 3, 27],
  [26, 17, 27], [8, 10, 28], [0, 19, 29], [19, 23, 29], [7, 0, 29], [23, 20, 29],
  [20, 24, 29], [21, 18, 30], [9, 8, 30], [26, 9, 30], [18, 26, 30], [6, 7, 31],
  [28, 6, 31], [24, 25, 31], [25, 28, 31], [7, 29, 31], [29, 24, 31], [4, 9, 32],
  [9, 26, 32], [3, 4, 32], [27, 3, 32], [26, 27, 32], [1, 2, 33], [17, 16, 33],
  [16, 19, 33], [19, 1, 33], [2, 27, 33], [27, 17, 33], [10, 12, 34], [12, 15, 34],
  [14, 6, 34], [15, 14, 34], [6, 28, 34], [28, 10, 34], [9, 4, 35], [12, 9, 35],
  [13, 12, 35], [4, 14, 35], [14, 13, 35], [20, 22, 36], [25, 20, 36], [8, 28, 36],
  [28, 25, 36], [30, 8, 36], [22, 21, 36], [21, 30, 36],
];

function cells(from, to) {
  return triangles.map(triangle => {
    const [[ax, az], [bx, bz], [cx, cz]] = triangle.map(index => campusControlPoints[index][from]);
    const [[x, z], [u, v], [r, s]] = triangle.map(index => campusControlPoints[index][to]);
    const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    return {
      ax, az, bx: bx - ax, bz: bz - az, cx: cx - ax, cz: cz - az, cross,
      minX: Math.min(ax, bx, cx), maxX: Math.max(ax, bx, cx),
      minZ: Math.min(az, bz, cz), maxZ: Math.max(az, bz, cz),
      x, z, u: u - x, v: v - z, r: r - x, s: s - z,
    };
  });
}

const forward = cells(1, 2);
const reverse = cells(2, 1);

function transform(x, z, domain) {
  for (const c of domain) {
    if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
    const dx = x - c.ax;
    const dz = z - c.az;
    const u = (dx * c.cz - dz * c.cx) / c.cross;
    const v = (dz * c.bx - dx * c.bz) / c.cross;
    if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) {
      return [c.x + u * c.u + v * c.r, c.z + u * c.v + v * c.s];
    }
  }
  return [x, z];
}

export const mappedToRedraw = ([x, z]) => transform(x, z, forward);
export const redrawToMapped = ([x, z]) => transform(x, z, reverse);
export const registrationCells = triangles;

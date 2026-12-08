// Glowing trail on the dashboard map from the graduate's live location to the
// gate. Points arrive in map coordinates; the width follows the camera so the
// trail reads at any zoom.
export function createLocationTrail(THREE) {
  const material = new THREE.ShaderMaterial({
    uniforms: { width: { value: 1 }, progress: { value: 0 } },
    // Opaque: the dashboard's map grading pass keeps only opaque pixels.
    side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false,
    vertexShader: `
      attribute vec3 side;
      attribute float edge, along;
      uniform float width;
      varying float across, alongRoute;
      void main(){
        across = edge;
        alongRoute = along / width;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + side * edge * width, 1.0);
      }`,
    fragmentShader: `
      uniform float progress;
      varying float across, alongRoute;
      void main(){
        float distance = abs(across);
        float wave = 1.0 - smoothstep(.6, 4.2, abs(mod(alongRoute - progress + 8.5, 17.0) - 8.5));
        float glow = pow(max(1.0 - distance, 0.0), 1.9) * mix(.34, .62, wave);
        float core = 1.0 - smoothstep(.10, .30, distance);
        vec3 color = mix(vec3(.25, .48, .88), vec3(.78, .9, 1.), core);
        if (distance > .82) discard;
        vec3 halo = mix(vec3(.16, .36, .78), color, core);
        gl_FragColor = vec4(mix(halo, vec3(.86, .95, 1.), wave * .6) * (1.0 + glow), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.name = 'Live location trail to the gate';
  mesh.renderOrder = 18;
  mesh.frustumCulled = false;
  mesh.visible = false;
  let key = '';
  function setPoints(points) {
    const next = points.map(p => p.map(v => v.toFixed(2)).join(',')).join(';');
    if (next === key) return;
    key = next;
    const positions = [], sides = [], edges = [], along = [], indices = [];
    let distance = 0;
    points.forEach(([x, y, z], index) => {
      if (index) distance += Math.hypot(x - points[index - 1][0], z - points[index - 1][2]);
      const from = points[Math.max(0, index - 1)], to = points[Math.min(points.length - 1, index + 1)];
      const dx = to[0] - from[0], dz = to[2] - from[2], length = Math.hypot(dx, dz) || 1;
      for (const edge of [-1, 1]) {
        positions.push(x, y, z);
        sides.push(-dz / length, 0, dx / length);
        edges.push(edge);
        along.push(distance);
      }
      if (index) { const n = index * 2; indices.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 3));
    geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 1));
    geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
    geometry.setIndex(indices);
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  }
  return {
    mesh,
    // width: half-width in map units; time in seconds drives the pulse.
    sample(points, width, time) {
      mesh.visible = !!points && points.length > 1;
      if (!mesh.visible) return;
      setPoints(points);
      material.uniforms.width.value = width;
      material.uniforms.progress.value = time * 6;
    },
  };
}

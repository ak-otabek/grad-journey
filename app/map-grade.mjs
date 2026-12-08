import * as THREE from './assets/three.module.js';

// Add cool shadows and keep the campus materials' hues and silhouette alpha.
export function createMapGrade() {
  const target = new THREE.WebGLRenderTarget(1, 1, {type:THREE.HalfFloatType, samples:4});
  const grade = new THREE.Scene();
  const screen = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    uniforms:{
      map:{value:target.texture},texel:{value:new THREE.Vector2(1,1)},
      shadow:{value:new THREE.Color(0x142339)}
    },
    depthTest:false,
    depthWrite:false,
    toneMapped:false,
    transparent:true,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 coord;
      uniform vec2 texel;
      uniform vec3 shadow;
      void main() {
        vec4 pixel = texture2D(map,coord);
        if (pixel.a < .002) discard;
        vec3 source = max(vec3(0.),pixel.rgb / pixel.a);
        vec3 weights = vec3(.2126, .7152, .0722);
        float luminance = dot(source,weights);
        // Compress highlights by luminance so brighter paving stays white
        // without washing the roof, sand and pitch colors out of the model.
        vec3 lit = source / (luminance + .72);
        float value = dot(lit,weights);
        vec3 east = texture2D(map, coord + vec2(texel.x,0.)).rgb;
        vec3 north = texture2D(map, coord + vec2(0.,texel.y)).rgb;
        float contours = length(vec2(dot(pixel.rgb-east,weights),dot(pixel.rgb-north,weights)));
        float detail = .013 * smoothstep(.13,.93,contours);
        float shadowWeight = .25 * (1. - smoothstep(.05,.42,value));
        float neutral = 1. - smoothstep(.08,.29,max(source.r,max(source.g,source.b)) / max(.01,luminance) - 1.);
        vec3 color = mix(lit * (.91 + .24 * neutral),shadow,shadowWeight) + detail;
        gl_FragColor = vec4(color, pixel.a);
        #include <colorspace_fragment>
      }
    `
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  grade.add(quad);
  return {
    resize(width, height) {
      target.setSize(width, height);
      material.uniforms.texel.value.set(1/width,1/height);
    },
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(grade, screen);
    }
  };
}

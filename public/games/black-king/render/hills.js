// hills.js: the heights of the floor on the graphics card. The sums are those of sim/ground.js, so what is drawn and what
// she stands on agree. One set of uniforms for every shader that follows the floor: syncHills once a frame moves them all.
// drape(material): a flat mesh with that material lies over the hills (its own y is then its height over the floor).
import * as THREE from '../vendor/three.module.js';
import { HILLS } from '../data/field.js';

export const hillUniforms = {
  uHill: { value: HILLS.map((h) => new THREE.Vector4(h.x, h.z, h.top, h.foot)) },
  uHigh: { value: HILLS.map(() => 0) }   // m each one stands now
};

// groundAt: x the height, yz how it changes along x and z.
export const HILL_GLSL = `
uniform vec4 uHill[${HILLS.length}];
uniform float uHigh[${HILLS.length}];
vec3 groundAt(vec2 p) {
  vec3 g = vec3(0.0);
  for (int i = 0; i < ${HILLS.length}; i++) {
    vec2 a = p - uHill[i].xy;
    float d = length(a), w = uHill[i].w - uHill[i].z;
    float t = clamp((uHill[i].w - d) / w, 0.0, 1.0);
    g.x += uHigh[i] * t * t * (3.0 - 2.0 * t);
    g.yz -= uHigh[i] * 6.0 * t * (1.0 - t) / w * a / max(d, 0.001);
  }
  return g;
}
`;

export function syncHills(world) {
  const now = world.field && world.field.hills;
  HILLS.forEach((h, i) => { hillUniforms.uHigh.value[i] = now ? h.high * now[i].now : 0; });
}

export function drape(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, hillUniforms);
    shader.vertexShader = HILL_GLSL + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 lain = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        lain = instanceMatrix * lain;
      #endif
      lain = modelMatrix * lain;
      lain.y += groundAt(lain.xz).x * step(lain.y, 2.0);   // not what lies on the ceiling
      vec4 mvPosition = viewMatrix * lain;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => 'draped';
  return material;
}

// fxParts.js: small parts the effect modules share: a glow material, a mesh that joins the scene hidden, and the
// usual maths for blends and ramps.
import * as THREE from '../vendor/three.module.js';

// A flat glowing material, see-through at its edges, drawn on both faces. Extra options go last.
export const glowMaterial = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, ...extra });

// Puts a mesh in the scene hidden, drawn in the given order, and gives it back.
export function addHidden(scene, mesh, order) {
  mesh.renderOrder = order; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
  return mesh;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
// Smoothstep: 0 at 0, 1 at 1, eased in between.
export const ease = (u) => u * u * (3 - 2 * u);
// Smoothstep from a to b: 0 at a, 1 at b, eased in between and held outside.
export const smooth = (a, b, x) => ease(clamp01((x - a) / (b - a)));

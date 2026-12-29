// figureView.js: how far an enemy is and whether the camera sees it, for its detail level and its posing (render/actors.js).
// Pure functions except setView, which only writes the frustum it is given.
import * as THREE from '../vendor/three.module.js';
import { FIGURES } from '../data/visuals.js';

// An enemy taller than a pawn counts as its distance times 1.7 / its height.
export function figureDistance(dist, height) {
  return height > 1.7 ? (dist * 1.7) / height : dist;
}

// The body's level (0 is the full one) for a figure `dist` metres away, given its last level. Going back toward the camera
// happens at 0.9 of each distance, so a figure on the line does not flicker. The ink outlines stay at any distance: a pale
// pawn is lost against the floor without them.
export function detailFor(dist, current = 0) {
  if (dist > FIGURES.far * (current === 2 ? 0.9 : 1)) return 2;
  return dist > FIGURES.mid * (current >= 1 ? 0.9 : 1) ? 1 : 0;
}

const pv = new THREE.Matrix4();
const sphere = new THREE.Sphere();

// Sets the frustum to what the camera sees now.
export function setView(frustum, camera) {
  camera.updateMatrixWorld();
  pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return frustum.setFromProjectionMatrix(pv);
}

// Whether a figure touches the view: a sphere round its middle, big enough for its weapon and its shadow.
export function touches(frustum, middle, height) {
  sphere.center.copy(middle);
  sphere.radius = 0.6 * height + 2.2;
  return frustum.intersectsSphere(sphere);
}

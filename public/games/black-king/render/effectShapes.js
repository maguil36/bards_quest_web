// effectShapes.js: what the effects are made of: small shapes (the flat ones lie in XY and face +Z), and `scatter`, the
// handful of particles most events throw.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';

// n particles fly off from `at`: up to spread / 2 m/s to each side, and rise = [at least, up to this much more] m/s up.
// emit: a particle set's (effects.js). life in s; lift: m above `at`.
export function scatter(emit, n, at, spread, rise, life, color, lift = 0) {
  for (let i = 0; i < n; i++) {
    emit(at.x, at.y + lift, at.z,
      (Math.random() - 0.5) * spread, rise[0] + Math.random() * rise[1], (Math.random() - 0.5) * spread, life, color);
  }
}

// A comic impact star: sharp points of uneven length.
export function starGeometry(points = 8, inner = 0.34) {
  const pos = [], n = points * 2;
  const at = (i) => {
    const k = i % n, a = (k / n) * Math.PI * 2;
    const r = k % 2 ? inner : 0.72 + 0.28 * ((k * 5) % 7) / 6;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < n; i++) pos.push(0, 0, 0, ...at(i), ...at(i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// A long thin diamond with a little bow: reads as a cut, not a dot.
export function slashGeometry() {
  const pos = [-1, 0, 0, 0, 0.12, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, -0.12, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function ringGeometry() {
  return new THREE.RingGeometry(0.42, 0.5, 28);
}

// A drop of ink: rounded lobes of uneven length, and a few loose drops round it.
export function splatGeometry() {
  const pos = [], n = 56;
  const r = (i) => {
    const a = ((i % n) / n) * Math.PI * 2;
    return 0.5 + 0.34 * Math.pow(Math.abs(Math.sin(a * 3.5 + 0.5 * Math.sin(a * 2))), 2.2) * (0.75 + 0.25 * Math.sin(a * 2 + 1));
  };
  const fan = (x, y, m, rad) => {
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2, b = ((i + 1) / m) * Math.PI * 2;
      pos.push(x, y, 0,
        x + Math.cos(a) * rad(i), y + Math.sin(a) * rad(i), 0,
        x + Math.cos(b) * rad(i + 1), y + Math.sin(b) * rad(i + 1), 0);
    }
  };
  fan(0, 0, n, r);
  for (const [x, y, s] of [
    [1.02, 0.3, 0.09], [-0.62, 0.86, 0.12], [-0.9, -0.42, 0.07], [0.3, -1.0, 0.1], [0.62, 0.92, 0.06]
  ]) fan(x, y, 10, () => s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Simple pieces as one geometry with position and normal only.
const merge = (pieces) => mergeGeometries(pieces.map((g) => g.toNonIndexed().deleteAttribute('uv')), false);

// Projectiles point along +Z. The arrow is also the one that stays where it hit (stuckArrows.js).
export const arrowGeometry = () => merge([
  new THREE.CylinderGeometry(0.03, 0.03, 1.1, 4).rotateX(Math.PI / 2),
  new THREE.ConeGeometry(0.09, 0.26, 4).rotateX(Math.PI / 2).translate(0, 0, 0.66),
  new THREE.BoxGeometry(0.16, 0.02, 0.1).translate(0, 0, -0.5)
]);

export function projectileGeometry(type) {
  switch (type) {
    case 'arrow': return arrowGeometry();
    case 'rocket': return merge([
      new THREE.CapsuleGeometry(0.11, 0.5, 3, 8).rotateX(Math.PI / 2),
      new THREE.ConeGeometry(0.11, 0.24, 8).rotateX(Math.PI / 2).translate(0, 0, 0.6),
      new THREE.BoxGeometry(0.02, 0.2, 0.14).translate(0, 0, -0.34),
      new THREE.BoxGeometry(0.2, 0.02, 0.14).translate(0, 0, -0.34)
    ]);
    case 'blaster': return new THREE.SphereGeometry(0.12, 8, 6).scale(1, 1, 3.2);
    case 'spell': return new THREE.IcosahedronGeometry(0.22, 1);
    case 'hex': return new THREE.TorusGeometry(0.28, 0.09, 6, 6);
    default: return new THREE.SphereGeometry(0.2, 8, 6);
  }
}

// foeDress.js: what a pawn wears, so its quirk shows from across the board (data/quirks.js), and the lead pawn's crown
// and cape. One merged mesh on the head bone, and one on the chest for the cape; all pieces share two materials.
// Sizes are for a 1.7 m body: the head is a ball of 0.12 m, 0.1 m above the head bone, and +z is the face.
import * as THREE from '../vendor/three.module.js';
import * as BGU from '../vendor/addons/BufferGeometryUtils.js';
import { toonMaterial, outlineMaterial } from './toon.js';

const BASE = 1.7, HEAD = 0.1;
const INK = 0x20202c, GOLD = 0xf2c230, RED = 0xd8342f, WHITE = 0xf7f3ea, STEEL = 0xb4bcc8;
const col = new THREE.Color();
// One piece: moved, turned (degrees) and painted.
function part(geo, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], scale) {
  const g = geo.index ? geo.toNonIndexed() : geo, D = Math.PI / 180;
  if (scale) g.scale(...scale);
  g.rotateX(rx * D);
  g.rotateY(ry * D);
  g.rotateZ(rz * D);
  g.translate(x, y, z);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  col.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}
const cyl = (r1, r2, h, n = 12, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ball = (r) => new THREE.SphereGeometry(r, 10, 8);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);

const HATS = {
  // Dark glasses and a quiff.
  showoff: () => [
    part(box(0.1, 0.055, 0.03), INK, [0.058, HEAD + 0.03, 0.115]),
    part(box(0.1, 0.055, 0.03), INK, [-0.058, HEAD + 0.03, 0.115]),
    part(box(0.25, 0.018, 0.02), INK, [0, HEAD + 0.05, 0.11]),
    part(ball(0.1), 0x6b3f1d, [0, HEAD + 0.11, 0.07], [-20, 0, 0], [0.9, 0.6, 1.1]),
    part(ball(0.075), 0x6b3f1d, [0, HEAD + 0.15, 0.13], [0, 0, 0], [0.9, 0.8, 0.8])
  ],
  // A nightcap that has given up.
  lazy: () => [
    part(cyl(0.125, 0.135, 0.05), WHITE, [0, HEAD + 0.07, 0], [-8, 0, 0]),
    part(cone(0.12, 0.2, 12), 0x5b7fd6, [0, HEAD + 0.18, -0.02], [-14, 0, 0]),
    part(cone(0.06, 0.24, 8), 0x5b7fd6, [0.1, HEAD + 0.2, -0.08], [-30, 0, -120]),
    part(ball(0.045), WHITE, [0.2, HEAD + 0.13, -0.12])
  ],
  // A headband, tied at the back with the ends flying.
  hothead: () => [
    part(cyl(0.128, 0.128, 0.045, 14), RED, [0, HEAD + 0.06, 0], [-6, 0, 0]),
    part(ball(0.032), RED, [0, HEAD + 0.05, -0.135]),
    part(box(0.035, 0.012, 0.22), RED, [0.05, HEAD + 0.02, -0.23], [-18, 20, 0]),
    part(box(0.035, 0.012, 0.2), RED, [-0.04, HEAD + 0.07, -0.23], [12, -14, 0]),
    part(box(0.07, 0.016, 0.03), INK, [0.05, HEAD + 0.025, 0.115], [0, 0, 26]),
    part(box(0.07, 0.016, 0.03), INK, [-0.05, HEAD + 0.025, 0.115], [0, 0, -26])
  ],
  // One enormous feather.
  dancer: () => [
    part(cyl(0.126, 0.126, 0.03, 14), GOLD, [0, HEAD + 0.055, 0]),
    part(ball(0.03), 0x39c5bb, [0, HEAD + 0.06, 0.125]),
    part(ball(0.09), 0xff5fa8, [0, HEAD + 0.25, 0.03], [-10, 0, 0], [0.45, 2, 0.8]),
    part(ball(0.07), 0xff9ccb, [0, HEAD + 0.42, -0.03], [-40, 0, 0], [0.45, 1.7, 0.8])
  ],
  // Top hat and monocle.
  polite: () => [
    part(cyl(0.19, 0.19, 0.022, 16), INK, [0, HEAD + 0.09, 0], [-5, 0, 6]),
    part(cyl(0.125, 0.115, 0.2, 14), INK, [-0.012, HEAD + 0.19, -0.01], [-5, 0, 6]),
    part(cyl(0.122, 0.12, 0.04, 14), 0x9c2f4f, [-0.004, HEAD + 0.115, -0.003], [-5, 0, 6]),
    part(new THREE.TorusGeometry(0.036, 0.009, 6, 14), GOLD, [-0.05, HEAD + 0.02, 0.12]),
    part(box(0.007, 0.12, 0.007), GOLD, [-0.083, HEAD - 0.045, 0.105])
  ],
  // A saucepan. The handle is at the front.
  clumsy: () => [
    part(cyl(0.142, 0.15, 0.15, 14), STEEL, [0, HEAD + 0.1, 0], [6, 0, -14]),
    part(new THREE.TorusGeometry(0.15, 0.014, 6, 16), STEEL, [-0.018, HEAD + 0.03, 0.008], [96, 0, -14]),
    part(box(0.035, 0.022, 0.26), INK, [0.06, HEAD + 0.1, 0.26], [8, 14, 0])
  ],
  // The lead pawn: a crown made for a much bigger head.
  royal: () => {
    const out = [
      part(cyl(0.2, 0.165, 0.09, 14, true), GOLD, [0.012, HEAD + 0.1, 0], [-6, 0, -8]),
      part(cyl(0.16, 0.16, 0.05, 14), RED, [0.012, HEAD + 0.1, 0], [-6, 0, -8]),
      part(cyl(0.178, 0.172, 0.04, 14), WHITE, [0.006, HEAD + 0.062, 0], [-6, 0, -8])
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, x = Math.sin(a) * 0.19, z = Math.cos(a) * 0.19;
      out.push(
        part(cone(0.05, 0.14, 4), GOLD, [x + 0.03, HEAD + 0.2 - x * 0.14 + z * 0.1, z]),
        part(ball(0.024), i % 2 ? RED : 0x3f7fe0, [x + 0.045, HEAD + 0.285 - x * 0.14 + z * 0.1, z])
      );
    }
    return out;
  }
};
// The lead pawn's cape: an open cone down its back, with an ermine collar and hem.
const CAPES = {
  royal: () => {
    const g = new THREE.CylinderGeometry(0.17, 0.4, 0.95, 12, 3, true, Math.PI * 0.62, Math.PI * 0.76), back = g.clone();
    const idx = back.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const k = idx[i];
      idx[i] = idx[i + 1];
      idx[i + 1] = k;
    }
    back.computeVertexNormals();
    return [
      part(g, RED, [0, -0.28, 0.02]),
      part(back, 0x8e1f2b, [0, -0.28, 0.02]),
      part(new THREE.TorusGeometry(0.15, 0.05, 6, 14), WHITE, [0, 0.2, 0], [84, 0, 0]),
      part(new THREE.TorusGeometry(0.4, 0.035, 5, 14, Math.PI * 0.76), WHITE, [0, -0.755, 0.02], [90, 158.4, 0])
    ];
  }
};
// Things held in the left hand while watching an Abuse, by clip.
const HELD = {
  quirk_watchPopcorn: () => {
    const out = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push(part(box(0.052, 0.17, 0.012), i % 2 ? RED : WHITE, [0, 0, 0.062]).rotateY(a).translate(0, 0.05, 0));
    }
    for (let i = 0; i < 9; i++) {
      out.push(part(ball(0.03), i % 3 ? 0xfff3c4 : 0xffe07a,
        [Math.sin(i * 2.4) * 0.045, 0.15 + (i % 3) * 0.02, Math.cos(i * 2.4) * 0.045]));
    }
    return out;
  }
};
const geos = new Map();
let mat = null, ink = null;
function geoOf(kind, table, name) {
  const key = kind + name;
  if (!geos.has(key)) {
    geos.set(key, table[name]
      ? BGU.mergeGeometries(table[name]().map((g) => (g.index ? g.toNonIndexed() : g)), false)
      : null);
  }
  return geos.get(key);
}
function wear(bone, geo, s) {
  mat = mat || Object.assign(toonMaterial(0xffffff, { owned: true }), { vertexColors: true });
  ink = ink || outlineMaterial(undefined, 0.012);
  const mesh = new THREE.Mesh(geo, mat), line = new THREE.Mesh(geo, ink);
  line.userData.outline = true;   // the ink hull: ritardandoFx.js leaves it out of the pieces it cuts
  mesh.add(line);
  mesh.scale.setScalar(s);
  mesh.frustumCulled = false; line.frustumCulled = false;
  bone.add(mesh);
  return mesh;
}
// Puts the costume of `quirk` (or none) on a rig, and what `clip` holds in its hand. Call it every frame: it only works
// when one of them changes.
export function dress(vis, quirk, clip = null) {
  const name = quirk || '', held = HELD[clip] ? clip : '';
  if (vis.rig && vis.rig.bones && (vis.held?.name || '') !== held) {
    vis.held?.mesh?.removeFromParent();
    vis.held = { name: held, mesh: held ? wear(vis.rig.bones['hand.L'], geoOf('held', HELD, held), vis.height / BASE) : null };
  }
  if (!vis.rig || !vis.rig.bones || (vis.dress && vis.dress.name === name && vis.dress.rig === vis.rig)) return;
  if (vis.dress) for (const m of vis.dress.meshes) m.removeFromParent();
  const s = vis.height / BASE, meshes = [], hat = geoOf('hat', HATS, name), cape = geoOf('cape', CAPES, name);
  if (hat) meshes.push(wear(vis.rig.bones.head, hat, s));
  if (cape) meshes.push(wear(vis.rig.bones.chest, cape, s));
  vis.dress = { name, rig: vis.rig, meshes };
}

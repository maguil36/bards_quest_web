// islands.js: the landmarks that stand out of the battlefield (the file keeps its plan name). The Prospit castle
// (gold and white, onion spires) and the Derse castle (purple and black, needle spires) at their sites, giant chess
// pieces standing and fallen, and the flags on the spires. All in one merged toon mesh.
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { COLORS } from '../../data/visuals.js';
import { toonMaterial } from '../toon.js';
import { CASTLE_SITES, heightAt, yawToArena, makePiece } from './layout.js';

const WHITE = 0xf7efd9, BLACK = 0x3a2a4f;

// A castle in a local frame: `add` takes positions in the castle's own space (front = +z) and turns them into the world.
function frameAdder(parts, cx, cy, cz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (geo, hex, o = {}) => {
    const { x = 0, y = 0, z = 0 } = o;
    const wx = cx + x * c + z * s, wz = cz - x * s + z * c;
    parts.push(makePiece(geo, hex, { ...o, x: wx, y: cy + y, z: wz, ry: (o.ry || 0) + yaw }));
  };
}

// An onion dome for a tower top: a bulb profile.
const ONION = [[0.01, 0], [2.8, 1], [3.9, 3], [4.2, 5], [3.8, 7.5], [2.6, 10], [1.2, 12.5], [0.5, 13.5], [0.01, 14.5]]
  .map(([x, y]) => new THREE.Vector2(x, y));

function flagAt(parts, add, x, y, z, hex) {
  const flag = new THREE.BufferGeometry();
  flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 3.2, -0.5, 0.2, 0, -1.8, 0], 3));
  add(new THREE.CylinderGeometry(0.12, 0.14, 7, 4), 0x8a7a6a, { x, y: y + 3.5, z, flat: true });
  add(flag, hex, { x, y: y + 6.4, z, flat: true });
}

function prospitCastle(parts, site) {
  const yaw = yawToArena(site.x, site.z), cy = heightAt(site.x, site.z) - 0.5;
  const add = frameAdder(parts, site.x, cy, site.z, yaw);
  add(new THREE.BoxGeometry(22, 18, 22), WHITE, { y: 9, flat: true });
  add(new THREE.BoxGeometry(6, 9, 2), COLORS.castleGold, { z: 11.5, y: 4.5, flat: true });
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(1.8, 2, 1.8), WHITE, { x: i * 2.8, y: 19, z: 11, flat: true });
  const corners = [[-11, -11], [11, -11], [-11, 11], [11, 11]];
  for (const [x, z] of corners) {
    add(new THREE.CylinderGeometry(3.4, 3.6, 34, 12), WHITE, { x, y: 17, z });
    add(new THREE.LatheGeometry(ONION, 12), COLORS.castleGold, { x, y: 34, z });
    add(new THREE.ConeGeometry(0.5, 9, 6), COLORS.castleGold, { x, y: 48, z });
    flagAt(parts, add, x, 48, z, COLORS.pennantGold);
  }
  add(new THREE.CylinderGeometry(4.2, 4.4, 46, 12), WHITE, { y: 23, z: -3 });
  add(new THREE.LatheGeometry(ONION, 12), COLORS.castleGold, { y: 46, z: -3 });
  add(new THREE.ConeGeometry(0.6, 12, 6), COLORS.castleGold, { y: 60, z: -3 });
  flagAt(parts, add, 0, 60, -3, COLORS.pennantGold);
}

function derseCastle(parts, site) {
  const yaw = yawToArena(site.x, site.z), cy = heightAt(site.x, site.z) - 0.5;
  const add = frameAdder(parts, site.x, cy, site.z, yaw);
  add(new THREE.BoxGeometry(22, 16, 22), COLORS.castleDark, { y: 8, flat: true });
  add(new THREE.BoxGeometry(6, 10, 2), COLORS.castleBlack, { z: 11.5, y: 5, flat: true });
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(1.4, 2.4, 1.4), COLORS.castleDark, { x: i * 2.8, y: 17.2, z: 11, flat: true });
  const towers = [[-11, -11, 34], [11, -11, 30], [-11, 11, 30], [11, 11, 34]];
  for (const [x, z, h] of towers) {
    add(new THREE.CylinderGeometry(2.2, 2.6, h, 8), COLORS.castleDark, { x, y: h / 2, z });
    add(new THREE.ConeGeometry(3.0, 20, 8), COLORS.castleBlack, { x, y: h + 10, z });
    flagAt(parts, add, x, h + 20, z, COLORS.pennantPurple);
  }
  add(new THREE.CylinderGeometry(2.6, 3.2, 40, 8), COLORS.castleBlack, { y: 20, z: -3 });
  add(new THREE.ConeGeometry(2.6, 26, 8), COLORS.castleBlack, { y: 53, z: -3 });
  add(new THREE.ConeGeometry(0.5, 10, 6), COLORS.pennantPurple, { y: 71, z: -3 });
}

// The pieces are turned on a lathe, the way real ones are: a stepped foot, a hollow stem, collars, and a head.
// Lengths in metres. `foot` draws the part they share and leaves the pen at the top of the stem.
const SEG = 26, CURVE = 5;
function foot(p, R, neck, y) {
  p.moveTo(0.01, 0); p.lineTo(R, 0); p.lineTo(R, 1.3);
  p.quadraticCurveTo(R, 2.3, R * 0.86, 2.4); p.lineTo(R * 0.86, 3); p.quadraticCurveTo(R * 0.84, 4.2, R * 0.62, 4.6);
  p.quadraticCurveTo(neck, 6.4, neck, y);
}
const collar = (p, r, y, t = 0.9) => { p.lineTo(r, y + 0.1); p.quadraticCurveTo(r + 0.35, y + t / 2, r, y + t - 0.1); };
const ball = (p, y, r, from = 1.15) => p.absarc(0, y, r, -Math.PI / 2 + from, Math.PI / 2, false);
const HEADS = {
  pawn: { R: 5, neck: 1.7, y: 8.2, top: 3, draw(p) { collar(p, 3.1, 8.2); p.lineTo(1.7, 9.4); ball(p, 12, 2.9, 0.65); } },
  rook: { R: 6, neck: 3.2, y: 12, top: 4.9, draw(p) { collar(p, 4.2, 12); p.lineTo(3.6, 13); p.quadraticCurveTo(3.8, 14, 4.9, 14.4); p.lineTo(4.9, 17.2); p.lineTo(3.4, 17.2); p.lineTo(3.4, 16); p.lineTo(0.01, 16); } },
  bishop: { R: 5.6, neck: 1.8, y: 13, top: 3, draw(p) { collar(p, 3.6, 13); collar(p, 2.8, 14); p.lineTo(1.9, 15); p.quadraticCurveTo(4.6, 17, 2.7, 20); p.quadraticCurveTo(1.6, 21.8, 0.6, 22.4); ball(p, 23.1, 0.95, 0.6); } },
  queen: { R: 6, neck: 1.9, y: 16.5, top: 4.2, draw(p) { collar(p, 4, 16.5); collar(p, 3.1, 17.5); p.lineTo(2.1, 18.5); p.quadraticCurveTo(2.5, 21.6, 4.3, 23.6); p.lineTo(3.4, 23.6); p.quadraticCurveTo(2.6, 25.4, 0.9, 25.6); ball(p, 26.5, 1.1, 0.6); } },
  king: { R: 6.3, neck: 2.1, y: 18, top: 4.2, draw(p) { collar(p, 4.3, 18); collar(p, 3.3, 19); p.lineTo(2.3, 20); p.quadraticCurveTo(2.6, 23, 4.2, 25); p.quadraticCurveTo(3.6, 26.6, 0.9, 27); p.lineTo(0.01, 27.2); } },
  knight: { R: 5.8, neck: 4, y: 5.2, top: 3, draw(p) { collar(p, 4.3, 5.2); p.lineTo(0.01, 6.2); } }
};

// A horse's head from the side, looking along +x. The mane is a second, thinner slab that sticks out behind it.
function horse(add, hex, trim) {
  const head = new THREE.Shape();
  head.moveTo(-3.2, 5.6); head.quadraticCurveTo(-5, 10, -3.6, 14.6); head.quadraticCurveTo(-2.6, 18, -0.5, 19.2);
  head.lineTo(-0.5, 21.6); head.quadraticCurveTo(0.9, 20.8, 1.1, 19); head.quadraticCurveTo(3.4, 18, 4.6, 15.8);
  head.quadraticCurveTo(6.2, 14, 6.5, 12.6); head.quadraticCurveTo(6.4, 11.2, 5, 11.2); head.quadraticCurveTo(3.4, 12.2, 1.8, 12);
  head.quadraticCurveTo(1.4, 10.4, 2.8, 8.6); head.quadraticCurveTo(3.6, 7.2, 3.2, 5.6); head.closePath();
  const slab = (shape, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -depth / 2); return g; };
  add(slab(head, 2, 0.8), hex, { flat: true });
  const mane = new THREE.Shape();
  mane.moveTo(-3, 6.4); mane.quadraticCurveTo(-5.8, 9, -5.6, 11); mane.lineTo(-4.9, 11.2); mane.quadraticCurveTo(-5.6, 13, -5, 15); mane.lineTo(-4.2, 15); mane.quadraticCurveTo(-4.2, 17.4, -3, 18.6); mane.lineTo(-1, 20); mane.lineTo(-1.4, 12); mane.closePath();
  add(slab(mane, 0.7, 0.25), trim, { flat: true });
  for (const z of [-1.75, 1.75]) add(new THREE.SphereGeometry(0.42, 8, 6), trim, { x: 2, y: 16.4, z });
}

function pieceParts(type, hex, trim, add) {
  const P = HEADS[type], path = new THREE.Path();
  foot(path, P.R, P.neck, P.y);
  P.draw(path);
  add(new THREE.LatheGeometry(path.getPoints(CURVE), SEG), hex);
  add(new THREE.TorusGeometry(P.R * 0.87, 0.26, 6, SEG), trim, { y: 2.7, rx: Math.PI / 2 });
  if (type === 'rook') for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(new THREE.BoxGeometry(1.5, 2, 2.7), hex, { x: Math.cos(a) * 4.15, y: 18, z: Math.sin(a) * 4.15, ry: -a, flat: true }); }
  if (type === 'queen') for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(new THREE.ConeGeometry(0.85, 2.2, 6), hex, { x: Math.cos(a) * 3.8, y: 24.4, z: Math.sin(a) * 3.8 }); add(new THREE.SphereGeometry(0.42, 7, 5), trim, { x: Math.cos(a) * 3.8, y: 25.7, z: Math.sin(a) * 3.8 }); }
  if (type === 'king') { add(new THREE.BoxGeometry(1, 4.6, 0.9), trim, { y: 29.2, flat: true }); add(new THREE.BoxGeometry(3.4, 1, 0.9), trim, { y: 29.6, flat: true }); }
  if (type === 'bishop') add(new THREE.BoxGeometry(0.45, 4, 3.4), trim, { x: 1.7, y: 19.6, z: 0, rz: -0.7, flat: true });
  if (type === 'knight') horse(add, hex, trim);
  return P;
}

// A giant piece, standing or fallen on its side. Each part is built in the piece's own frame, then the whole piece
// gets one pose matrix. A fallen one rests on the edge of its foot and on its head, a little sunk into the ground.
function giantPiece(parts, type, hex, x, z, { scale = 1, lying = false, yaw = 0 } = {}) {
  const local = [], trim = hex === WHITE ? COLORS.castleGold : COLORS.pennantPurple;
  const P = pieceParts(type, hex, trim, (geo, colour, o = {}) => local.push(makePiece(geo, colour, o)));
  const pose = new THREE.Matrix4().compose(
    new THREE.Vector3(x, heightAt(x, z) + (lying ? P.R * 0.86 * scale : -0.3), z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, lying ? Math.PI / 2 + 0.1 : 0)),
    new THREE.Vector3(scale, scale, scale)
  );
  for (const g of local) parts.push(g.applyMatrix4(pose));
}

export function createLandmarks(parent) {
  const parts = [];
  prospitCastle(parts, CASTLE_SITES.prospit);
  derseCastle(parts, CASTLE_SITES.derse);
  // Standing giants: white on the Prospit side, black on the Derse side, a few between.
  const standing = [
    ['pawn', WHITE, -0.9, 80, 1.0], ['rook', WHITE, -0.5, 95, 1.0], ['bishop', WHITE, -0.2, 110, 1.0],
    ['knight', BLACK, 2.2, 92, 1.0], ['queen', BLACK, 2.7, 105, 1.0], ['king', BLACK, 2.95, 130, 1.0],
    ['knight', WHITE, 0.9, 150, 1.0], ['pawn', BLACK, -2.5, 120, 1.0]
  ];
  for (const [type, hex, a, r, sc] of standing) giantPiece(parts, type, hex, Math.cos(a) * r, Math.sin(a) * r, { scale: sc, yaw: a * 0.7 });
  // Fallen: a rook and a queen toppled on the field, and a bishop.
  giantPiece(parts, 'rook', BLACK, Math.cos(1.5) * 72, Math.sin(1.5) * 72, { lying: true, yaw: 0.4 });
  giantPiece(parts, 'queen', WHITE, Math.cos(-2.1) * 84, Math.sin(-2.1) * 84, { lying: true, yaw: 1.2 });
  giantPiece(parts, 'bishop', WHITE, Math.cos(0.2) * 124, Math.sin(0.2) * 124, { lying: true, yaw: -0.3 });

  const mat = toonMaterial(0xffffff, { owned: true });
  mat.vertexColors = true;
  mat.needsUpdate = true;
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), mat);
  parent.add(mesh);
  return mesh;
}

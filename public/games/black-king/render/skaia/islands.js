// islands.js: the landmarks that stand out of the battlefield (the file keeps its plan name). The Prospit castle
// (gold and white, onion spires) and the Derse castle (purple and black, needle spires) at their sites, giant chess
// pieces standing and fallen, and the flags on the spires. Each castle and each piece is one item with three levels
// of detail: the same shapes with fewer segments (level 0 is the full model).
import * as THREE from '../../vendor/three.module.js';
import { COLORS } from '../../data/visuals.js';
import { CASTLE_SITES, heightAt, outside, yawToArena, makePiece } from './layout.js';
import { makeItem, weld } from './scenerySet.js';

const WHITE = 0xf7efd9, BLACK = 0x3a2a4f;
const LEVELS = [0, 1, 2];

// Radial segments of a castle's round parts per level. A part with fewer of its own keeps that count.
const CASTLE_SEG = { prospit: [12, 8, 6], derse: [8, 6, 5] };
// Pieces: the lathe's segments and curve samples per level. Balls and trims follow the segments.
const SEG = [26, 14, 8], CURVE = [5, 3, 2];

// The parts of one item at one level. add() places a piece and notes its round parts (cylinders, cones, lathes): their
// radius and segment count give the error of a lower level.
function bagOf() {
  const bag = { parts: [], rounds: [] };
  bag.add = (geo, hex, o = {}) => {
    const p = geo.parameters;
    if (p && 'radiusTop' in p) bag.rounds.push({ R: Math.max(p.radiusTop, p.radiusBottom), n: p.radialSegments });
    else if (p && 'points' in p) bag.rounds.push({ R: Math.max(...p.points.map((v) => v.x)), n: p.segments });
    bag.parts.push(makePiece(geo, hex, o));
  };
  return bag;
}

// A castle in a local frame: `add` takes positions in the castle's own space (front = +z) and turns them into the world.
function framed(bag, cx, cy, cz, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (geo, hex, o = {}) => {
    const { x = 0, y = 0, z = 0 } = o;
    bag.add(geo, hex, { ...o, x: cx + x * c + z * s, y: cy + y, z: cz - x * s + z * c, ry: (o.ry || 0) + yaw });
  };
}

// The error of a level, in metres: each round part's outline shrinks by
// R * (cos(PI / n0) - cos(PI / n)) against the full one.
function roundError(full, rounds) {
  let e = 0;
  full.forEach((r, i) => { e = Math.max(e, r.R * (Math.cos(Math.PI / r.n) - Math.cos(Math.PI / rounds[i].n))); });
  return e;
}

// An onion dome for a tower top: a bulb profile.
const ONION = [[0.01, 0], [2.8, 1], [3.9, 3], [4.2, 5], [3.8, 7.5], [2.6, 10], [1.2, 12.5], [0.5, 13.5], [0.01, 14.5]]
  .map(([x, y]) => new THREE.Vector2(x, y));
const CORNERS = [[-11, -11], [11, -11], [-11, 11], [11, 11]];

function flagAt(add, x, y, z, hex) {
  const flag = new THREE.BufferGeometry();
  flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 3.2, -0.5, 0.2, 0, -1.8, 0], 3));
  add(new THREE.CylinderGeometry(0.12, 0.14, 7, 4), 0x8a7a6a, { x, y: y + 3.5, z, flat: true });
  add(flag, hex, { x, y: y + 6.4, z, flat: true });
}

function buildProspit(site, level) {
  const yaw = yawToArena(site.x, site.z), cy = heightAt(site.x, site.z) - 0.5;
  const bag = bagOf(), add = framed(bag, site.x, cy, site.z, yaw);
  const seg = (n) => Math.min(n, CASTLE_SEG.prospit[level]);
  add(new THREE.BoxGeometry(22, 18, 22), WHITE, { y: 9, flat: true });
  add(new THREE.BoxGeometry(6, 9, 2), COLORS.castleGold, { z: 11.5, y: 4.5, flat: true });
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(1.8, 2, 1.8), WHITE, { x: i * 2.8, y: 19, z: 11, flat: true });
  for (const [x, z] of CORNERS) {
    add(new THREE.CylinderGeometry(3.4, 3.6, 34, seg(12)), WHITE, { x, y: 17, z });
    add(new THREE.LatheGeometry(ONION, seg(12)), COLORS.castleGold, { x, y: 34, z });
    add(new THREE.ConeGeometry(0.5, 9, seg(6)), COLORS.castleGold, { x, y: 48, z });
    flagAt(add, x, 48, z, COLORS.pennantGold);
  }
  add(new THREE.CylinderGeometry(4.2, 4.4, 46, seg(12)), WHITE, { y: 23, z: -3 });
  add(new THREE.LatheGeometry(ONION, seg(12)), COLORS.castleGold, { y: 46, z: -3 });
  add(new THREE.ConeGeometry(0.6, 12, seg(6)), COLORS.castleGold, { y: 60, z: -3 });
  flagAt(add, 0, 60, -3, COLORS.pennantGold);
  return bag;
}

function buildDerse(site, level) {
  const yaw = yawToArena(site.x, site.z), cy = heightAt(site.x, site.z) - 0.5;
  const bag = bagOf(), add = framed(bag, site.x, cy, site.z, yaw);
  const seg = (n) => Math.min(n, CASTLE_SEG.derse[level]);
  add(new THREE.BoxGeometry(22, 16, 22), COLORS.castleDark, { y: 8, flat: true });
  add(new THREE.BoxGeometry(6, 10, 2), COLORS.castleBlack, { z: 11.5, y: 5, flat: true });
  for (let i = -4; i <= 4; i++) add(new THREE.BoxGeometry(1.4, 2.4, 1.4), COLORS.castleDark, { x: i * 2.8, y: 17.2, z: 11, flat: true });
  const towers = [[-11, -11, 34], [11, -11, 30], [-11, 11, 30], [11, 11, 34]];
  for (const [x, z, h] of towers) {
    add(new THREE.CylinderGeometry(2.2, 2.6, h, seg(8)), COLORS.castleDark, { x, y: h / 2, z });
    add(new THREE.ConeGeometry(3.0, 20, seg(8)), COLORS.castleBlack, { x, y: h + 10, z });
    flagAt(add, x, h + 20, z, COLORS.pennantPurple);
  }
  add(new THREE.CylinderGeometry(2.6, 3.2, 40, seg(8)), COLORS.castleBlack, { y: 20, z: -3 });
  add(new THREE.ConeGeometry(2.6, 26, seg(8)), COLORS.castleBlack, { y: 53, z: -3 });
  add(new THREE.ConeGeometry(0.5, 10, seg(6)), COLORS.pennantPurple, { y: 71, z: -3 });
  return bag;
}

// A horse's head from the side, looking along +x. The mane is a second, thinner slab that sticks out behind it.
function horse(add, hex, trim, level) {
  const head = new THREE.Shape();
  head.moveTo(-3.2, 5.6); head.quadraticCurveTo(-5, 10, -3.6, 14.6); head.quadraticCurveTo(-2.6, 18, -0.5, 19.2);
  head.lineTo(-0.5, 21.6); head.quadraticCurveTo(0.9, 20.8, 1.1, 19); head.quadraticCurveTo(3.4, 18, 4.6, 15.8);
  head.quadraticCurveTo(6.2, 14, 6.5, 12.6); head.quadraticCurveTo(6.4, 11.2, 5, 11.2); head.quadraticCurveTo(3.4, 12.2, 1.8, 12);
  head.quadraticCurveTo(1.4, 10.4, 2.8, 8.6); head.quadraticCurveTo(3.6, 7.2, 3.2, 5.6); head.closePath();
  const slab = (shape, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2,
      curveSegments: CURVE[level],
    });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  add(slab(head, 2, 0.8), hex, { flat: true });
  const mane = new THREE.Shape();
  mane.moveTo(-3, 6.4); mane.quadraticCurveTo(-5.8, 9, -5.6, 11); mane.lineTo(-4.9, 11.2);
  mane.quadraticCurveTo(-5.6, 13, -5, 15); mane.lineTo(-4.2, 15);
  mane.quadraticCurveTo(-4.2, 17.4, -3, 18.6); mane.lineTo(-1, 20); mane.lineTo(-1.4, 12);
  mane.closePath();
  add(slab(mane, 0.7, 0.25), trim, { flat: true });
  for (const z of [-1.75, 1.75]) add(new THREE.SphereGeometry(0.42, inStep(8, level), inStep(6, level)), trim, { x: 2, y: 16.4, z });
}

// The pieces are turned on a lathe, the way real ones are: a stepped foot, a hollow stem, collars, and a head.
// Lengths in metres. `foot` draws the part they share and leaves the pen at the top of the stem.
function foot(p, R, neck, y) {
  p.moveTo(0.01, 0); p.lineTo(R, 0); p.lineTo(R, 1.3);
  p.quadraticCurveTo(R, 2.3, R * 0.86, 2.4); p.lineTo(R * 0.86, 3); p.quadraticCurveTo(R * 0.84, 4.2, R * 0.62, 4.6);
  p.quadraticCurveTo(neck, 6.4, neck, y);
}
const collar = (p, r, y, t = 0.9) => { p.lineTo(r, y + 0.1); p.quadraticCurveTo(r + 0.35, y + t / 2, r, y + t - 0.1); };
const ball = (p, y, r, from = 1.15) => p.absarc(0, y, r, -Math.PI / 2 + from, Math.PI / 2, false);
const HEADS = {
  pawn: {
    R: 5, neck: 1.7, y: 8.2, top: 3,
    draw(p) {
      collar(p, 3.1, 8.2);
      p.lineTo(1.7, 9.4);
      ball(p, 12, 2.9, 0.65);
    },
  },
  rook: {
    R: 6, neck: 3.2, y: 12, top: 4.9,
    draw(p) {
      collar(p, 4.2, 12);
      p.lineTo(3.6, 13); p.quadraticCurveTo(3.8, 14, 4.9, 14.4);
      p.lineTo(4.9, 17.2); p.lineTo(3.4, 17.2);
      p.lineTo(3.4, 16); p.lineTo(0.01, 16);
    },
  },
  bishop: {
    R: 5.6, neck: 1.8, y: 13, top: 3,
    draw(p) {
      collar(p, 3.6, 13); collar(p, 2.8, 14);
      p.lineTo(1.9, 15); p.quadraticCurveTo(4.6, 17, 2.7, 20);
      p.quadraticCurveTo(1.6, 21.8, 0.6, 22.4);
      ball(p, 23.1, 0.95, 0.6);
    },
  },
  queen: {
    R: 6, neck: 1.9, y: 16.5, top: 4.2,
    draw(p) {
      collar(p, 4, 16.5); collar(p, 3.1, 17.5);
      p.lineTo(2.1, 18.5); p.quadraticCurveTo(2.5, 21.6, 4.3, 23.6);
      p.lineTo(3.4, 23.6); p.quadraticCurveTo(2.6, 25.4, 0.9, 25.6);
      ball(p, 26.5, 1.1, 0.6);
    },
  },
  king: {
    R: 6.3, neck: 2.1, y: 18, top: 4.2,
    draw(p) {
      collar(p, 4.3, 18); collar(p, 3.3, 19);
      p.lineTo(2.3, 20); p.quadraticCurveTo(2.6, 23, 4.2, 25);
      p.quadraticCurveTo(3.6, 26.6, 0.9, 27); p.lineTo(0.01, 27.2);
    },
  },
  knight: {
    R: 5.8, neck: 4, y: 5.2, top: 3,
    draw(p) {
      collar(p, 4.3, 5.2);
      p.lineTo(0.01, 6.2);
    },
  },
};

// Sphere segments in step with the lathe: level 0 keeps the counts it has.
function inStep(n, level) {
  return Math.max(3, Math.round((n * SEG[level]) / SEG[0]));
}

function pieceParts(type, hex, trim, add, level) {
  const P = HEADS[type], path = new THREE.Path();
  foot(path, P.R, P.neck, P.y);
  P.draw(path);
  add(new THREE.LatheGeometry(path.getPoints(CURVE[level]), SEG[level]), hex);
  add(new THREE.TorusGeometry(P.R * 0.87, 0.26, 6, SEG[level]), trim, { y: 2.7, rx: Math.PI / 2 });
  if (type === 'rook') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(new THREE.BoxGeometry(1.5, 2, 2.7), hex, { x: Math.cos(a) * 4.15, y: 18, z: Math.sin(a) * 4.15, ry: -a, flat: true });
    }
  }
  if (type === 'queen') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.85, 2.2, 6), hex, { x: Math.cos(a) * 3.8, y: 24.4, z: Math.sin(a) * 3.8 });
      add(new THREE.SphereGeometry(0.42, inStep(7, level), inStep(5, level)), trim,
        { x: Math.cos(a) * 3.8, y: 25.7, z: Math.sin(a) * 3.8 });
    }
  }
  if (type === 'king') {
    add(new THREE.BoxGeometry(1, 4.6, 0.9), trim, { y: 29.2, flat: true });
    add(new THREE.BoxGeometry(3.4, 1, 0.9), trim, { y: 29.6, flat: true });
  }
  if (type === 'bishop') add(new THREE.BoxGeometry(0.45, 4, 3.4), trim, { x: 1.7, y: 19.6, z: 0, rz: -0.7, flat: true });
  if (type === 'knight') horse(add, hex, trim, level);
  return P;
}

// A giant piece, standing or fallen on its side. Each part is built in the piece's own frame, then the whole piece
// gets one pose matrix. A fallen one rests on the edge of its foot and on its head, a little sunk into the ground.
function buildGiant(type, hex, x, z, { scale = 1, lying = false, yaw = 0 }, level) {
  const trim = hex === WHITE ? COLORS.castleGold : COLORS.pennantPurple;
  const bag = bagOf();
  const P = pieceParts(type, hex, trim, (geo, colour, o = {}) => bag.add(geo, colour, o), level);
  const pose = new THREE.Matrix4().compose(
    new THREE.Vector3(x, heightAt(x, z) + (lying ? P.R * 0.86 * scale : -0.3), z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, lying ? Math.PI / 2 + 0.1 : 0)),
    new THREE.Vector3(scale, scale, scale)
  );
  for (const g of bag.parts) g.applyMatrix4(pose);
  return bag;
}

// A piece as one mesh with vertex colours, its foot at the origin, `h` m tall: the statues on the board (render/fieldFx.js).
export function pieceGeometry(type, dark, h) {
  const bag = bagOf();
  pieceParts(type, dark ? COLORS.statueBlack : COLORS.statueWhite, dark ? COLORS.pennantPurple : COLORS.castleGold, bag.add, 0);
  const g = weld(bag.parts);
  g.computeBoundingBox();
  const s = h / g.boundingBox.max.y;
  return g.scale(s, s, s);
}

// The narrowest the stem gets, from just above the ground to the top of the stem (the solid inside it).
function stemRadius(type) {
  const P = HEADS[type], path = new THREE.Path();
  foot(path, P.R, P.neck, P.y);
  P.draw(path);
  let r = Infinity;
  for (const v of path.getPoints(64)) if (v.y > 0 && v.y <= P.y) r = Math.min(r, v.x);
  return r;
}

// One item: its levels built by `build(level)`, welded, with the errors of the lower levels.
function landmark(name, kind, build, solid) {
  const bags = LEVELS.map((l) => build(l));
  const geos = bags.map((b) => weld(b.parts));
  const errs = bags.map((b) => roundError(bags[0].rounds, b.rounds));
  return makeItem(name, kind, geos, errs, solid);
}

// Castles, standing and fallen giant pieces, one at a time, so the caller can rest in between. The solids are the keep
// (a castle's box is 22 m across, so 11 m is the widest cylinder inside it, 16 m above its base, which sits 0.5 m under
// the ground) and the stem of each standing piece.
export function* landmarkItems() {
  yield landmark('castle_prospit', 'castle', (l) => buildProspit(CASTLE_SITES.prospit, l),
    { x: CASTLE_SITES.prospit.x, z: CASTLE_SITES.prospit.z, r: 11, h: 15.5 });
  yield landmark('castle_derse', 'castle', (l) => buildDerse(CASTLE_SITES.derse, l),
    { x: CASTLE_SITES.derse.x, z: CASTLE_SITES.derse.z, r: 11, h: 15.5 });
  // Standing giants: white on the Prospit side, black on the Derse side, a few between.
  const standing = [
    ['pawn', WHITE, -0.9, 80, 1.0], ['rook', WHITE, -0.5, 95, 1.0], ['bishop', WHITE, -0.2, 110, 1.0],
    ['knight', BLACK, 2.2, 92, 1.0], ['queen', BLACK, 2.7, 105, 1.0], ['king', BLACK, 2.95, 130, 1.0],
    ['knight', WHITE, 0.9, 150, 1.0], ['pawn', BLACK, -2.5, 120, 1.0]
  ];
  for (const [k, [type, hex, a, r, sc]] of standing.entries()) {
    const [x, z] = outside(Math.cos(a) * r, Math.sin(a) * r, 13), o = { scale: sc, yaw: a * 0.7 };
    // The stem stands 0.3 m into the ground, so its top is P.y - 0.3 above the ground.
    const solid = { x, z, r: stemRadius(type) * sc, h: HEADS[type].y * sc - 0.3 };
    yield landmark(`piece_${type}_${k}`, 'standing', (l) => buildGiant(type, hex, x, z, o, l), solid);
  }
  // Fallen: a rook and a queen toppled on the field, and a bishop.
  const fallen = [
    ['rook', BLACK, Math.cos(1.5) * 72, Math.sin(1.5) * 72, 0.4],
    ['queen', WHITE, Math.cos(-2.1) * 84, Math.sin(-2.1) * 84, 1.2],
    ['bishop', WHITE, Math.cos(0.2) * 124, Math.sin(0.2) * 124, -0.3]
  ];
  for (const [k, [type, hex, fx, fz, yaw]] of fallen.entries()) {
    const [x, z] = outside(fx, fz, 28);   // the longest is 27 m, whichever way it lies
    yield landmark(`fallen_${type}_${k}`, 'fallen', (l) => buildGiant(type, hex, x, z, { lying: true, yaw }, l), null);
  }
}

// scenery.test.mjs: the Skaia landscape in Node, with no WebGL. Geometry is built and checked; the sets are driven
// without a renderer; the horizon is checked against rays marched over the ground.
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, near } from './kit.mjs';
import { createBattlefield } from '../render/skaia/battlefield.js';
import { landmarkItems } from '../render/skaia/islands.js';
import { createScenerySet, pickLevel } from '../render/skaia/scenerySet.js';
import { createHorizon } from '../render/skaia/horizon.js';
import { pictureOff, pictureFrame, createImpostors } from '../render/skaia/impostors.js';
import { heightAt, seeded, HALF, TERRAIN_HALF, CASTLE_SITES } from '../render/skaia/layout.js';
import { SCENERY } from '../data/visuals.js';
import { weldVertices } from '../render/skaia/layout.js';
import { mergeVertices } from '../vendor/addons/BufferGeometryUtils.js';

// The level 0 landscape as the code made it when the arena became 128 m wide: triangles, boxes and the area of each vertex
// colour. A change here means that the landscape looks different, on purpose or not.
const OLD = {
  props: {
    tris: 5506, box: [[-211.921, -0.3, -209.594], [222.144, 21.796, 179.728]],
    areas: { '0.323,0.175,0.084': 690.08, '0.212,0.552,0.156': 3046.79, '0.694,0.552,0.144': 2154.31, '0.254,0.195,0.144': 149.91, '1.000,0.680,0.144': 25.97, '0.195,0.072,0.527': 25.97 }
  },
  landmarks: {
    tris: 31673, box: [[-196.313, -1.912, -169.643], [189.643, 75.2, 146.313]],
    areas: { '0.930,0.863,0.694': 11627.78, '1.000,0.680,0.144': 2168.08, '0.254,0.195,0.144': 46.94, '0.070,0.028,0.147': 4544.57, '0.016,0.010,0.027': 2012.97, '0.195,0.072,0.527': 446.62, '0.042,0.023,0.078': 3857.08 }
  }
};

const uniforms = () => ({ uSun: { value: new THREE.Vector3(0, 1, 0) }, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uHor: { value: new THREE.Color() } });
let world = null;
function build() {
  if (!world) {
    const field = createBattlefield(uniforms(), 11);
    world = { tiles: field.tiles, props: field.props, landmarks: [...landmarkItems()], terrainMaterial: field.terrainMaterial, propMaterial: field.propMaterial };
  }
  return world;
}

const tris = (g) => (g.index ? g.index.count / 3 : g.attributes.position.count / 3);
const sumTris = (items, l) => items.reduce((a, it) => a + tris(it.lods[l].geo), 0);

// Per item and per level, the geometry as the set draws it.
function landscapeOf(items, l = 0) {
  const box = new THREE.Box3(), areas = {};
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const it of items) {
    const g = it.lods[l].geo, p = g.attributes.position, col = g.attributes.color, idx = g.index;
    box.union(new THREE.Box3().setFromBufferAttribute(p));
    for (let t = 0; t < idx.count; t += 3) {
      const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
      a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2);
      const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
      const key = [col.getX(i0), col.getY(i0), col.getZ(i0)].map((v) => v.toFixed(3)).join(',');
      areas[key] = (areas[key] || 0) + area;
    }
  }
  return { box, areas };
}

// The eye and the horizon in the arena, and the truth: rays marched over the ground and the solids.
function marchRay(eye, p, fp, solids) {
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, L = Math.hypot(dx, dy, dz);
  for (let s = 0.5; s < L - 2; s += 0.5) {
    const t = s / L, x = eye.x + dx * t, y = eye.y + dy * t, z = eye.z + dz * t;
    if ((x - fp.x) ** 2 + (z - fp.z) ** 2 <= fp.r * fp.r) continue;
    if (y < heightAt(x, z)) return true;
    for (const so of solids) {
      if ((x - so.x) ** 2 + (z - so.z) ** 2 <= so.r * so.r && y < heightAt(so.x, so.z) + so.h) return true;
    }
  }
  return false;
}

test('level 0 landscape: the triangles, boxes and colour areas that were saved', () => {
  const w = build();
  eq(sumTris(w.props, 0), OLD.props.tris, 'props triangles');
  eq(sumTris(w.landmarks, 0), OLD.landmarks.tris, 'landmark triangles');
  for (const [name, items] of [['props', w.props], ['landmarks', w.landmarks]]) {
    const { box, areas } = landscapeOf(items, 0);
    const old = OLD[name];
    near(box.min.x, old.box[0][0], 0.002, `${name} min x`); near(box.min.y, old.box[0][1], 0.002, `${name} min y`); near(box.min.z, old.box[0][2], 0.002, `${name} min z`);
    near(box.max.x, old.box[1][0], 0.002, `${name} max x`); near(box.max.y, old.box[1][1], 0.002, `${name} max y`); near(box.max.z, old.box[1][2], 0.002, `${name} max z`);
    eq(Object.keys(areas).length, Object.keys(old.areas).length, `${name} colour count`);
    for (const [k, v] of Object.entries(old.areas)) near(areas[k], v, 0.02, `${name} area ${k}`);
  }
});

test('weldVertices gives what mergeVertices gives, for a geometry with an index and one without', () => {
  for (const g of [new THREE.LatheGeometry([[0.01, 0], [2, 1], [0.5, 3]].map(([x, y]) => new THREE.Vector2(x, y)), 14), new THREE.IcosahedronGeometry(1.7, 1)]) {
    const mine = weldVertices(g), theirs = mergeVertices(g);
    eq([...mine.index.array].join(), [...theirs.index.array].join(), 'index');
    for (const k of Object.keys(theirs.attributes)) eq([...mine.attributes[k].array].join(), [...theirs.attributes[k].array].join(), k);
  }
});

test('every item is indexed and welded', () => {
  const w = build();
  for (const it of [...w.props, ...w.landmarks, ...w.tiles]) {
    for (const l of it.lods) ok(l.geo.index && l.geo.index.count > 0, `${it.name} has no index`);
  }
});

test('each level of an item has fewer triangles than the one before, and costs more error', () => {
  const w = build();
  for (const it of w.landmarks) {
    for (let l = 1; l < it.lods.length; l++) {
      ok(tris(it.lods[l].geo) < tris(it.lods[l - 1].geo), `${it.name} level ${l} is not coarser`);
      ok(it.lods[l].err >= it.lods[l - 1].err, `${it.name} level ${l} error falls`);
    }
    eq(it.lods[0].err, 0, `${it.name} level 0 error`);
  }
  ok(w.tiles.every((t) => t.lods.length === 1), 'the ground has one level');
});

test('castle and piece geometry: the castles keep their radial counts and flags', () => {
  const w = build();
  const castle = w.landmarks.find((it) => it.name === 'castle_prospit');
  ok(castle.top > 70 && castle.top < 71, `Prospit top ${castle.top}`);
  ok(Math.hypot(castle.centre.x - CASTLE_SITES.prospit.x, castle.centre.z - CASTLE_SITES.prospit.z) < 40, 'Prospit centre near its site');
  const pawn = w.landmarks.find((it) => it.name.startsWith('piece_pawn'));
  near(pawn.solid.r, 1.7, 1e-6, 'pawn stem radius is the neck');
});

test('pickLevel: the coarsest level under the limit, with hysteresis going coarser', () => {
  const errs = [0, 0.5, 2];
  eq(pickLevel(errs, 1000, 1000, 0), 1, 'coarsest under the limit');
  eq(pickLevel(errs, 10, 1000, 0), 0, 'close up stays at level 0');
  // At 1000 m and 1000 px per metre, an error of e metres is e pixels.
  const M = SCENERY.maxError, at = (px, now) => pickLevel([0, px], 1000, 1000, now);
  eq(at(M * 0.9, 0), 0, 'not coarser until it is under 0.8 of the limit');
  eq(at(M * 0.75, 0), 1, 'then coarser');
  eq(at(M * 0.9, 1), 1, 'and it stays so up to the limit');
  eq(at(M * 1.05, 1), 0, 'past it, back to level 0');
  eq(pickLevel([0, 0.5], 0.2, 100, 0), 0, 'distance is at least 1 m');
});

test('pictureOff: zero when nothing moved, grows with the angle and the size change', () => {
  const centre = { x: 0, y: 10, z: 100 };
  const eye = { x: 0, y: 1.5, z: 0 };
  eq(pictureOff(eye, eye, centre, 20, 1000), 0, 'nothing moved');
  const side1 = pictureOff(eye, { x: 1, y: 1.5, z: 0 }, centre, 20, 1000);
  const side3 = pictureOff(eye, { x: 3, y: 1.5, z: 0 }, centre, 20, 1000);
  ok(side1 > 0 && side3 > side1 * 2.5, `grows with the angle (${side1}, ${side3})`);
  ok(pictureOff(eye, { x: 0, y: 1.5, z: 20 }, centre, 20, 1000) > 0, 'a move toward the item changes its size');
  ok(side3 > 5.5 && side3 < 6.5, `3 m sideways at 100 m with halfDepth 20 m: ${side3}`);
});

test('pictureFrame: every corner of every castle and piece is inside its picture, from all round and from above', () => {
  const eye = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(), p = new THREE.Vector3();
  let tight = Infinity;
  for (const it of build().landmarks) for (const aspect of it.kind === 'fallen' ? [2] : [0.5]) for (let k = 0; k < 12; k++) {
    eye.set(Math.cos(k * 0.52) * 38, [1, 6, 20][k % 3], Math.sin(k * 0.52) * 38);
    const f = pictureFrame(it, eye, aspect);
    cam.position.copy(eye); cam.lookAt(it.centre.x, it.centre.y, it.centre.z); cam.updateMatrixWorld();
    const pos = it.lods[0].geo.attributes.position;
    let most = 0;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(cam.matrixWorldInverse);
      most = Math.max(most, Math.abs(p.x / p.z) / f.tanX, Math.abs(p.y / p.z) / f.tanY);
      ok(-p.z >= f.D - f.reach - 1e-6, `${it.name}: a corner is before its front`);
    }
    ok(most <= 1, `${it.name} from ${k}: reaches ${most.toFixed(3)} of its picture`);
    if (it.kind !== 'fallen') tight = Math.min(tight, most);   // one that lies pointing at the eye is narrow
  }
  ok(tight > 0.7, `no picture is mostly air (${tight.toFixed(2)})`);
});

test('a piece is a picture only while its quad stands: a walk to and fro, turning, with things hidden on the way', () => {
  const w = build(), none = () => {}, v4 = new THREE.Vector4();
  const renderer = { getRenderTarget: () => null, setRenderTarget: none, getClearColor: none, setClearColor: none, getClearAlpha: () => 1, getScissorTest: () => false, setScissorTest: none,
    getViewport: () => v4, setViewport: none, getScissor: () => v4, setScissor: none, clear: none, render: none, autoClear: true };
  const pics = createImpostors({ items: w.landmarks, others: [...w.tiles, ...w.props], material: w.propMaterial, fog: new THREE.Fog(0xffffff, 150, 330), lights: [] });
  const cam = new THREE.PerspectiveCamera(55, 1.6, 0.1, 1000), pos = pics.mesh.geometry.attributes.position.array, rnd = seeded(5);
  const wants = (it) => Math.hypot(it.centre.x - cam.position.x, it.centre.z - cam.position.z) > SCENERY.pictureFrom && !it.away;
  let seen = 0, put = 0;
  for (let f = 0; f < 4000; f++) {
    const a = Math.sin(f / 90) * 3;   // back over the same ground again and again
    cam.position.set(Math.cos(a) * 30, 3, Math.sin(a) * 30);
    cam.lookAt(cam.position.x + Math.cos(f / 37), 3, cam.position.z + Math.sin(f / 37));
    if (f % 20 === 0) for (const it of w.landmarks) it.away = rnd() < 0.2;   // behind a hill
    pics.update(renderer, cam, 1300, wants);
    w.landmarks.forEach((it, i) => {
      const wide = Math.hypot(pos[i * 12 + 3] - pos[i * 12], pos[i * 12 + 4] - pos[i * 12 + 1], pos[i * 12 + 5] - pos[i * 12 + 2]);
      eq(wide > 1, it.pictured, `frame ${f}, ${it.name}: drawn once, as a picture or in 3D`);
      if (it.pictured) seen++; else put++;
    });
  }
  ok(seen > 5000 && put > 5000, `both ways were seen (${seen}, ${put})`);
  for (const it of w.landmarks) { it.pictured = false; delete it.away; }
});

test('horizon: items closer than 10 m are never hidden, and an unwalked horizon hides nothing', () => {
  const flat = createHorizon({ heightAt: () => 0, solids: [], half: HALF, extent: TERRAIN_HALF });
  const hill = { footprint: { x: 5, z: 0, r: 1 }, top: 0, centre: { x: 5, y: 0, z: 0 } };
  eq(flat.hides(hill), false, 'before any walk');
  flat.update({ x: 0, y: 1.5, z: 0 });
  eq(flat.hides(hill), false, 'nearer than 10 m');
});

test('horizon: a hill is hidden behind a hill, and what is hidden is not in the way', () => {
  // A wall of ground just past the arena, 30 m high, 20 m wide: a small item behind it is hidden, one beside it is not.
  const wall = (x, z) => (x > HALF + 4 && x < HALF + 8 && Math.abs(z) < 10 ? 30 : 0), far = HALF * 2;
  const h = createHorizon({ heightAt: wall, solids: [], half: HALF, extent: TERRAIN_HALF });
  h.update({ x: 0, y: 1.5, z: 0 });
  const behind = { footprint: { x: far, z: 0, r: 2 }, top: 4, centre: { x: far, y: 2, z: 0 } };
  const beside = { footprint: { x: far, z: 80, r: 2 }, top: 4, centre: { x: far, y: 2, z: 80 } };
  eq(h.hides(behind), true, 'behind the wall');
  eq(h.hides(beside), false, 'beside the wall');
});

test('horizon truth: for 60 eyes in the arena, every item and tile it says is hidden has no clear ray', () => {
  const w = build();
  const solids = w.landmarks.filter((it) => it.solid).map((it) => it.solid);
  const horizon = createHorizon({ heightAt, solids, half: HALF, extent: TERRAIN_HALF });
  const items = [...w.landmarks, ...w.props, ...w.tiles];
  const rnd = seeded(41);
  // Points on each item: a tile's own ground points, or points on the top half of its bounding cylinder.
  const groundPts = new Map();
  for (const t of w.tiles) {
    const p = t.lods[0].geo.attributes.position, pts = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (Math.abs(y - heightAt(x, z)) < 1e-3) pts.push({ x, y, z });
    }
    groundPts.set(t, pts);
  }
  const pointOn = (it) => {
    if (it.kind === 'tile') {
      const pts = groundPts.get(it);
      return pts[Math.floor(rnd() * pts.length)];
    }
    const bb = it.lods[0].geo.boundingBox;
    const a = rnd() * Math.PI * 2, y = (bb.min.y + bb.max.y) / 2 + rnd() * (bb.max.y - (bb.min.y + bb.max.y) / 2);
    return { x: it.footprint.x + it.footprint.r * Math.cos(a), y, z: it.footprint.z + it.footprint.r * Math.sin(a) };
  };
  let hiddenTiles = 0, checked = 0;
  const started = Date.now();
  for (let e = 0; e < 60; e++) {
    const eye = { x: (rnd() - 0.5) * HALF * 1.8, y: 0.5 + rnd() * 19.5, z: (rnd() - 0.5) * HALF * 1.8 };
    horizon.update(eye);
    for (const it of items) {
      if (!horizon.hides(it)) continue;
      if (it.kind === 'tile') hiddenTiles++;
      checked++;
      for (let r = 0; r < 40; r++) {
        const p = pointOn(it);
        ok(marchRay(eye, p, it.footprint, solids), `eye ${JSON.stringify(eye)} reaches hidden ${it.name} at ${JSON.stringify(p)}`);
      }
    }
  }
  const ms = Date.now() - started;
  ok(checked > 60, `only ${checked} hidden items were checked`);
  ok(ms < 10000, `the truth test took ${ms} ms`);
  // From inside a wide arena the hills outside are low on the horizon, so fewer tiles are behind one.
  ok(hiddenTiles / 60 >= 3, `mean hidden tiles per eye ${hiddenTiles / 60} of ${w.tiles.length}`);
});

test('tiles: every vertex is on the ground, and the parts cover the tile and are as high as it is', () => {
  for (const t of build().tiles) {
    const p = t.lods[0].geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      near(y, heightAt(x, z), 1e-3, `${t.name} vertex ${i}`);
      ok(t.parts.some((q) => Math.hypot(q.x - x, q.z - z) <= q.r + 1e-3 && q.top >= y - 1e-3), `${t.name} vertex ${i} is in a part`);
    }
  }
});

test('tiles: no cell wholly under the arena floor is drawn at level 0', () => {
  const w = build();
  for (const t of w.tiles) {
    const p = t.lods[0].geo.attributes.position, idx = t.lods[0].geo.index;
    for (let k = 0; k < idx.count; k += 3) {
      const pts = [0, 1, 2].map((j) => ({ x: p.getX(idx.getX(k + j)), z: p.getZ(idx.getX(k + j)) }));
      if (!pts.every((q) => Math.abs(q.x) <= HALF && Math.abs(q.z) <= HALF)) continue;
      // All three inside the arena: the cell's fourth corner must lie outside it.
      const xs = pts.map((q) => q.x), zs = pts.map((q) => q.z);
      const corners = [[Math.min(...xs), Math.min(...zs)], [Math.min(...xs), Math.max(...zs)], [Math.max(...xs), Math.min(...zs)], [Math.max(...xs), Math.max(...zs)]];
      const missing = corners.find(([cx, cz]) => !pts.some((q) => Math.abs(q.x - cx) < 1e-3 && Math.abs(q.z - cz) < 1e-3));
      ok(missing && (Math.abs(missing[0]) > HALF || Math.abs(missing[1]) > HALF), `${t.name} has a cell wholly under the floor`);
    }
  }
});

test('scenery set: items off when hidden or pictured, coarse levels far away', () => {
  const w = build();
  const flat = createHorizon({ heightAt: () => 0, solids: [], half: HALF, extent: TERRAIN_HALF });
  const set = createScenerySet(w.landmarks, w.propMaterial);
  eq(set.mesh.instanceCount ?? w.landmarks.length, w.landmarks.length, 'one instance per item');
  const far = { x: 3000, y: 2, z: 0 };
  flat.update(far);
  set.update(far, 1000, flat);
  const s = set.stats();
  eq(s.inUse, w.landmarks.length, 'all in use');
  ok(s.levels[2] > 0, `far items use level 2: ${JSON.stringify(s.levels)}`);
  ok(set.mesh.getGeometryIdAt(0) !== undefined, 'instance 0 has a geometry');
  w.landmarks[0].pictured = true;
  set.update(far, 1000, flat);
  eq(set.mesh.getVisibleAt(0), false, 'a picture takes its item out of the set');
  eq(set.mesh.getVisibleAt(1), true, 'the others stay');
  eq(set.stats().pictured, 1, 'one pictured');
  w.landmarks[0].pictured = false;
  set.update(far, 1000, flat);
  eq(set.mesh.getVisibleAt(0), true, 'back in the set');
});

test('scenery set: an item hidden by the land is off', () => {
  const w = build();
  const set = createScenerySet(w.tiles.slice(0, 4), w.terrainMaterial);
  const hides = { hides: () => true };
  set.update({ x: 0, y: 2, z: 0 }, 1000, hides);
  eq(set.stats().hidden, 4, 'all hidden');
  eq(set.mesh.getVisibleAt(2), false, 'instance off');
});

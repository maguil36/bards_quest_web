// slicer.test.mjs: cutting closed meshes by a plane (render/slicer.js, plain-array maths), cutting the parts of a piece
// again, and the pieces of Raucous Ritardando as they are cut and recut (render/pieces.js, render/ritardandoFx.js).
import * as THREE from '../vendor/three.module.js';
import { test, ok, near, eq } from './kit.mjs';
import { cutMesh, cutPart, meshVolume, isClosed } from '../render/slicer.js';
import { clusters, partOf } from '../render/pieces.js';
import { createRitardandoFx } from '../render/ritardandoFx.js';

// Prism from a CCW polygon (fan-capped, so the polygon must be star-shaped from its first vertex).
function prism(poly, z0, z1) {
  const pos = [];
  const n = poly.length;
  for (const [x, y] of poly) pos.push(x, y, z0);
  for (const [x, y] of poly) pos.push(x, y, z1);
  const idx = [];
  for (let i = 1; i + 1 < n; i++) {
    idx.push(0, i + 1, i);            // bottom, facing -z
    idx.push(n, n + i, n + i + 1);    // top, CCW from +z
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    idx.push(i, j, n + j, i, n + j, n + i);
  }
  return fixOutward(pos, idx);
}

// Flip the whole mesh if its signed volume is negative.
function fixOutward(pos, idx) {
  if (meshVolume(pos, idx) < 0) {
    for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
  }
  return { pos, idx };
}

// Sphere with one vertex per pole, so it is watertight by index. Rings in between are quads split in two.
function uvSphere(r, rings, segs) {
  const pos = [0, r, 0];                       // north pole = 0
  const ring = (i, j) => 1 + (i - 1) * segs + (j % segs);
  for (let i = 1; i < rings; i++) {
    const th = (i / rings) * Math.PI;
    for (let j = 0; j < segs; j++) {
      const ph = (j / segs) * Math.PI * 2;
      pos.push(r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph));
    }
  }
  const south = pos.length / 3;
  pos.push(0, -r, 0);
  const idx = [];
  for (let j = 0; j < segs; j++) idx.push(0, ring(1, j), ring(1, j + 1));
  for (let i = 1; i < rings - 1; i++) {
    for (let j = 0; j < segs; j++) {
      idx.push(ring(i, j), ring(i + 1, j), ring(i + 1, j + 1));
      idx.push(ring(i, j), ring(i + 1, j + 1), ring(i, j + 1));
    }
  }
  for (let j = 0; j < segs; j++) idx.push(south, ring(rings - 1, j + 1), ring(rings - 1, j));
  return fixOutward(pos, idx);
}

const CUBE = prism([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], -0.5, 0.5);
// L shape, area 3, depth 1 (volume 3). Its first vertex sees every other vertex, so the fan caps are valid.
const L = prism([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], 0, 1);

function checkSplit(mesh, plane, expectVolume, tol = 0.01) {
  const res = cutMesh(mesh.pos, mesh.idx, plane);
  ok(res, 'expected the plane to cut the mesh');
  const vf = meshVolume(res.front.positions, res.front.indices);
  const vb = meshVolume(res.back.positions, res.back.indices);
  ok(isClosed(res.front.indices), 'front half is not closed');
  ok(isClosed(res.back.indices), 'back half is not closed');
  ok(vf > 0 && vb > 0, `halves should have positive volume, got ${vf} ${vb}`);
  near(vf + vb, expectVolume, expectVolume * tol, 'halves add up to the whole');
  return { vf, vb, res };
}

test('cube cut through the middle gives two closed halves of half the volume', () => {
  const { vf, vb, res } = checkSplit(CUBE, { n: [1, 0, 0], d: 0 }, 1);
  near(vf, 0.5, 0.005, 'front volume');
  near(vb, 0.5, 0.005, 'back volume');
  ok(res.front.capStart < res.front.indices.length, 'front has a cap group');
  // The triangulated faces add points on the cut, so the loop is an octagon; its area must still be 1.
  let area = 0;
  const P = res.front.positions, I = res.front.indices;
  for (let t = res.front.capStart; t < I.length; t += 3) {
    const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  near(area, 1, 0.01, 'cap area');
});

test('cube cut on a diagonal plane still closes', () => {
  const n = [1 / Math.SQRT2, 0, 1 / Math.SQRT2];
  checkSplit(CUBE, { n, d: 0.1 }, 1);
});

test('sphere cut off-centre: halves close and add up to the whole mesh', () => {
  const S = uvSphere(1, 24, 32);
  const whole = meshVolume(S.pos, S.idx);
  ok(isClosed(S.idx), 'test sphere must be closed');
  checkSplit(S, { n: [0, 1, 0], d: 0.2 }, whole);
});

test('sphere cut through a ring of vertices (on-plane vertices) still closes', () => {
  const S = uvSphere(1, 24, 32);
  const whole = meshVolume(S.pos, S.idx);
  checkSplit(S, { n: [0, 1, 0], d: 0 }, whole);
});

test('non-convex L prism cut through its reflex corner closes and adds up', () => {
  const { vf, vb } = checkSplit(L, { n: [1, 0, 0], d: 1.5 }, 3);
  near(vf, 0.5, 0.01, 'piece beyond x = 1.5');
  near(vb, 2.5, 0.03, 'rest of the L');
});

test('non-convex L prism cut across the notch in y', () => {
  checkSplit(L, { n: [0, 1, 0], d: 1.5 }, 3);
});

test('a plane that misses returns null', () => {
  eq(cutMesh(CUBE.pos, CUBE.idx, { n: [0, 1, 0], d: 5 }), null, 'plane above the cube');
  eq(cutMesh(L.pos, L.idx, { n: [1, 0, 0], d: -3 }), null, 'plane behind the L');
});

test('2,000 triangles cut in under 5 ms (best of 5 after warm-up)', () => {
  const S = uvSphere(1, 34, 34);
  ok(S.idx.length / 3 >= 2000, `sphere triangle count ${S.idx.length / 3}`);
  const plane = { n: [0.3, 0.8, 0.1], d: 0.15 };
  cutMesh(S.pos, S.idx, plane); // warm-up
  let best = Infinity;
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    const r = cutMesh(S.pos, S.idx, plane);
    const dt = performance.now() - t0;
    ok(r, 'the timed cut must cut');
    best = Math.min(best, dt);
  }
  ok(best < 5, `cut took ${best.toFixed(2)} ms`);
});

// ---------- cutting a cut again: the old faces are kept apart ----------

// The triangles of a closed mesh as a part: every vertex a side, no index.
function partOfMesh(m) {
  const pos = new Float32Array(m.idx.length * 3);
  m.idx.forEach((v, i) => { pos[i * 3] = m.pos[v * 3]; pos[i * 3 + 1] = m.pos[v * 3 + 1]; pos[i * 3 + 2] = m.pos[v * 3 + 2]; });
  return { pos, sides: m.idx.length };
}
const volOfPart = (p) => meshVolume(p.pos, Array.from({ length: p.pos.length / 3 }, (_, i) => i));

test('cutMesh with capFrom: a cube cut twice keeps its old cut face apart from the sides, and the volumes add up', () => {
  const first = cutMesh(CUBE.pos, CUBE.idx, { n: [1, 0, 0], d: 0 }).front;
  const second = cutMesh(first.positions, first.indices, { n: [0, 1, 0], d: 0 }, first.capStart);
  ok(second, 'the second cut cuts');
  // Triangles with all three corners on the old face (x = 0) in a range of the index list.
  const onOld = (h, from, to) => {
    let n = 0;
    for (let t = from; t < to; t += 3) if ([0, 1, 2].every((k) => Math.abs(h.positions[h.indices[t + k] * 3]) < 1e-6)) n++;
    return n;
  };
  for (const h of [second.front, second.back]) {
    ok(isClosed(h.indices), 'the half is closed');
    eq(onOld(h, 0, h.capStart), 0, 'no side lies on the old face');
    ok(onOld(h, h.capStart, h.indices.length) > 0, 'the old face is among the cut faces');
  }
  near(meshVolume(second.front.positions, second.front.indices) + meshVolume(second.back.positions, second.back.indices), 0.5, 0.005, 'volumes add up');
});

test('cutPart: a part is cut in two, sides first; a plane that misses it gives null; a cut part is cut again', () => {
  const p = partOfMesh(CUBE);
  const r = cutPart(p, { n: [1, 0, 0], d: 0.2 });
  ok(r && r.front && r.back, 'cut in two');
  eq(r.front.pos.length % 9, 0, 'whole triangles');
  ok(r.front.sides > 0 && r.front.sides < r.front.pos.length / 3, 'sides, then the cut face');
  near(volOfPart(r.front) + volOfPart(r.back), volOfPart(p), 1e-3, 'the volumes add up');
  eq(cutPart(p, { n: [0, 1, 0], d: 5 }), null, 'a plane that misses');
  const again = cutPart(r.front, { n: [0, 1, 0], d: 0 });
  ok(again && again.front && again.back, 'the half is cut again');
  ok(again.front.sides < again.front.pos.length / 3, 'its old face is still a cut face');
  near(volOfPart(again.front) + volOfPart(again.back), volOfPart(r.front), 1e-3, 'the second cut adds up');
});

// ---------- the pieces of a body, cut again (render/pieces.js, render/ritardandoFx.js) ----------

test('clusters: boxes that touch hang together, transitively; boxes apart are two pieces', () => {
  const box = (x) => { const g = new THREE.BoxGeometry(0.2, 0.2, 0.2).toNonIndexed(); g.translate(x, 0, 0); return partOf(g); };
  eq(clusters([box(0), box(0.2)]).length, 1, 'touching: one piece');
  eq(clusters([box(0.4), box(0), box(0.2)]).length, 1, 'a chain: one piece');
  eq(clusters([box(0), box(0.25)]).length, 2, 'a gap of 5 cm: two pieces');
});

// A body standing on (x, 0, z): a capsule, or the box given, as the actors hand it to render/ritardandoFx.js.
function bodyAt(scene, id, x, z, make = () => new THREE.CapsuleGeometry(0.4, 1.2, 4, 8), y = 0.8) {
  const root = new THREE.Group(), m = new THREE.Mesh(make());
  m.position.y = y;
  root.add(m);
  root.position.set(x, 0, z);
  scene.add(root);
  root.updateMatrixWorld(true);   // the slicer reads the world matrices, which the renderer would have set
  return { id, root, color: 0xffffff, height: 1.6, radius: 0.4, ent: { pos: { x, y: 0, z }, up: { x: 0, y: 1, z: 0 } } };
}
const actorsOf = (bodies) => {
  const byId = new Map(bodies.map((b) => [b.id, b]));
  return { visual: (id) => byId.get(id) || null, markCut: () => true, mark() {} };
};
const fakeWorld = () => ({ motif: null, player: null, enemies: [], enemyTimeScale: 1, timeScale: 1 });
const cutAt = (origin, normal, ids) => ({ type: 'cut', origin, normal, look: { x: 0, y: 0, z: -1 }, enemyIds: ids, killed: ids, heavy: false, final: false, hold: 0 });
const frames = (fx, world, actors, n) => { for (let i = 0; i < n; i++) fx.update(1 / 60, world, null, actors); };
const X = { x: 1, y: 0, z: 0 }, Y = { x: 0, y: 1, z: 0 }, Z = { x: 0, y: 0, z: 1 };
const O = { x: 0, y: 1.2, z: -3 };

test('ritardando pieces: a second and a third cut cut the pieces again, and raise their number', () => {
  const scene = new THREE.Scene(), body = bodyAt(scene, 1, 0, -3);
  const actors = actorsOf([body]), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  fx.handle([cutAt(O, X, [1])], world, actors);
  frames(fx, world, actors, 10);
  eq(fx.stats().pieces, 2, 'the body is two halves');
  fx.handle([cutAt(O, Y, [])], world, actors);
  frames(fx, world, actors, 10);
  const second = fx.stats().pieces;
  ok(second > 2, `a second cut: ${second} pieces`);
  fx.handle([cutAt(O, Z, [])], world, actors);
  frames(fx, world, actors, 10);
  ok(fx.stats().pieces > second, `a third cut: ${fx.stats().pieces} pieces`);
  ok(fx.stats().recuts >= 2, 'the recut pieces are counted');
});

test('ritardando pieces: a piece out of the cut\'s reach is left alone', () => {
  const scene = new THREE.Scene(), near = bodyAt(scene, 1, 0, -3), far = bodyAt(scene, 2, 0, -12);
  const actors = actorsOf([near, far]), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  fx.handle([cutAt(O, X, [1, 2])], world, actors);
  frames(fx, world, actors, 10);
  const farBefore = fx.pieces().filter((m) => m.position.z < -8);
  eq(farBefore.length, 2, 'the far body is two halves');
  fx.handle([cutAt(O, X, [])], world, actors);
  frames(fx, world, actors, 10);
  const farAfter = fx.pieces().filter((m) => m.position.z < -8);
  eq(farAfter.length, 2, 'the far halves are still two');
  ok(farAfter.every((m) => farBefore.includes(m)), 'and they are the same pieces, untouched');
});

test('ritardando pieces: crumbs (radius under 0.07 m) are not cut again', () => {
  const scene = new THREE.Scene(), C = { x: 0, y: 0.03, z: -3 };
  const crumb = bodyAt(scene, 1, 0, -3, () => new THREE.BoxGeometry(0.06, 0.06, 0.06), 0.03);
  const actors = actorsOf([crumb]), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  fx.handle([cutAt(C, X, [1])], world, actors);
  frames(fx, world, actors, 10);
  const before = fx.pieces();
  eq(before.length, 2, 'two halves');
  fx.handle([cutAt(C, Y, [])], world, actors);
  frames(fx, world, actors, 10);
  const after = fx.pieces();
  eq(after.length, 2, 'not cut again');
  ok(after.every((m) => before.includes(m)), 'the same halves');
});

test('ritardando pieces: never more than 120 pieces fly at once', () => {
  const scene = new THREE.Scene(), bodies = [];
  for (let i = 0; i < 80; i++) bodies.push(bodyAt(scene, i + 1, i * 1.2 - 48, -20));
  const actors = actorsOf(bodies), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  for (const b of bodies) fx.handle([cutAt({ x: b.ent.pos.x, y: 1.2, z: -20 }, X, [b.id])], world, actors);
  frames(fx, world, actors, 200);
  ok(fx.pieces().length <= 120, `${fx.pieces().length} pieces`);
  eq(fx.pieces().length, 120, 'the pool is full');
});

test('ritardando pieces: the cutting of a frame takes its budget; the rest waits for the next frame', () => {
  const scene = new THREE.Scene(), bodies = [];
  // Twelve bodies straight ahead of her, all cut by one plane through her chest (x = 0), as a cut through the line does.
  for (let i = 0; i < 12; i++) bodies.push(bodyAt(scene, i + 1, 0, -3 - i * 1.2));
  const actors = actorsOf(bodies), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  // A clock that moves 1 ms each time it is read: the frame's budget (3 ms) runs out after a few bodies.
  const clock = { t: 0 }, real = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  Object.defineProperty(globalThis, 'performance', { value: { now: () => (clock.t += 1) }, configurable: true, writable: true });
  try {
    fx.handle([cutAt(O, X, bodies.map((b) => b.id))], world, actors);
    fx.update(1 / 60, world, null, actors);
    ok(fx.stats().jobs > 0, `after one frame ${fx.stats().jobs} bodies wait`);
    for (let i = 0; i < 200 && fx.stats().jobs > 0; i++) frames(fx, world, actors, 1);
    eq(fx.stats().jobs, 0, 'all of them are cut in the end');
    const p0 = fx.pieces().length;
    // A cut across them now: the pieces in reach are cut again, a few parts a frame, so the recut takes more than one frame.
    fx.handle([cutAt(O, Y, [])], world, actors);
    fx.update(1 / 60, world, null, actors);
    const p1 = fx.pieces().length;
    frames(fx, world, actors, 30);
    ok(p1 >= p0 && p1 < fx.pieces().length, `a recut takes more than one frame: ${p0}, ${p1}, ${fx.pieces().length}`);
  } finally {
    Object.defineProperty(globalThis, 'performance', real);
  }
});

test('ritardando pieces: reset clears the pieces and the jobs', () => {
  const scene = new THREE.Scene(), body = bodyAt(scene, 1, 0, -3);
  const actors = actorsOf([body]), world = fakeWorld(), fx = createRitardandoFx(scene, null, null);
  fx.handle([cutAt(O, X, [1])], world, actors);
  frames(fx, world, actors, 10);
  ok(fx.pieces().length > 0, 'pieces are flying');
  fx.reset();
  eq(fx.pieces().length, 0, 'no pieces');
  eq(fx.stats().jobs, 0, 'no jobs');
});

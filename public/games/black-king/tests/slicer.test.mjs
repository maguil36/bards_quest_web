// slicer.test.mjs: cutting closed meshes by a plane (render/slicer.js, plain-array maths).
import { test, ok, near, eq } from './kit.mjs';
import { cutMesh, meshVolume, isClosed } from '../render/slicer.js';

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

// Merge exactly equal positions (the sphere's pole rings) and drop triangles that became degenerate.
function dedupe(pos, idx) {
  const map = new Map(), remap = [], out = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const key = pos.slice(i * 3, i * 3 + 3).map((x) => x.toFixed(9)).join(',');
    if (!map.has(key)) { map.set(key, out.length / 3); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    remap[i] = map.get(key);
  }
  const tris = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = remap[idx[t]], b = remap[idx[t + 1]], c = remap[idx[t + 2]];
    if (a !== b && b !== c && a !== c) tris.push(a, b, c);
  }
  return [out, tris];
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

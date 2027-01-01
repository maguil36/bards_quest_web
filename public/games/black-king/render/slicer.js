// slicer.js: cut a closed mesh by a plane and fill the cut face. Used by the axe fraymotif (Annihilate).
// The cutting maths (cutMesh, cutPart, meshVolume, isClosed) works on plain arrays and has no three calls, so Node can test
// it. cutPart cuts a part of a piece that was cut before (its old cut faces are kept apart: capFrom).
// Three is used only by slicePose (bakes the skinned pose into world space) and createSliceDebris (flying halves).
import * as THREE from '../vendor/three.module.js';

const EPS = 1e-6;     // distances below this count as on the plane
const WELD = 1e4;     // vertices closer than 1e-4 m are the same vertex (seams and gaps)

// Merge vertices that share a position, so seams from primitives and small gaps close up.
// positions: flat xyz array. indices: triangle list or null (every three values are a triangle).
function weld(positions, indices) {
  const n = positions.length / 3;
  const map = new Map();
  const remap = new Int32Array(n);
  const pos = [];
  let count = 0;
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const key = `${Math.round(x * WELD)},${Math.round(y * WELD)},${Math.round(z * WELD)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = count++;
      map.set(key, id);
      pos.push(x, y, z);
    }
    remap[i] = id;
  }
  const src = indices || Array.from({ length: n }, (_, i) => i);
  const idx = new Array(src.length);
  for (let i = 0; i < src.length; i++) idx[i] = remap[src[i]];
  return { pos, idx };
}

// Drops triangles that a weld made degenerate (two corners on one vertex) and exact duplicates. Capsule and sphere poles
// repeat their vertex, which leaves duplicate pole fans; without this the edges are not paired and the mesh is not closed.
// old[i] says whether kept triangle i came from index `capFrom` on (a cut face of an earlier cut).
function cleanTris(idx, capFrom = Infinity) {
  const out = [], old = [];
  const seen = new Set();
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (a === b || b === c || a === c) continue;
    // Same triangle with the same winding, whichever corner comes first.
    const r = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b];
    const key = `${r[0]},${r[1]},${r[2]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a, b, c);
    old.push(t >= capFrom);
  }
  return { out, old };
}

// Cut a closed triangle mesh by a plane.
// plane: { n: [nx, ny, nz] (unit), d } with the plane at dot(n, p) = d. The front half is dot >= d.
// Returns null when the plane misses (every vertex on one side). Otherwise:
//   { front: { positions, indices, capStart }, back: { ... } }
// positions are flat xyz arrays; indices are triangles. In each half the first capStart indices are sides, and the rest
// are the cut faces: those of an earlier cut (the indices from capFrom on in the input) and then the new cap.
// capFrom: where the earlier cut faces begin in `indices` (Infinity: there are none, and the result is as it always was).
// Holes inside one another are filled as separate loops (overlaps are not handled).
export function cutMesh(positions, indices, plane, capFrom = Infinity) {
  const welded = weld(positions, indices);
  const P = welded.pos;
  const cleaned = cleanTris(welded.idx, capFrom);
  const idx = cleaned.out;
  const nv = P.length / 3;
  const [nx, ny, nz] = plane.n;
  const S = new Array(nv);
  let hasPos = false, hasNeg = false;
  for (let i = 0; i < nv; i++) {
    let s = nx * P[i * 3] + ny * P[i * 3 + 1] + nz * P[i * 3 + 2] - plane.d;
    if (Math.abs(s) < EPS) s = 0;
    S[i] = s;
    if (s > 0) hasPos = true;
    else if (s < 0) hasNeg = true;
  }
  if (!(hasPos && hasNeg)) return null;
  // Move the plane by a hair until no vertex lies on it. Every cut vertex is then a new one on exactly one edge, so a
  // closed mesh always gives simple closed loops.
  for (let tries = 0, shift = 0; tries < 40 && S.some((s) => Math.abs(s - shift) < EPS); tries++) {
    shift += EPS * 2.5;
    if (S.every((s) => Math.abs(s - shift) >= EPS)) { for (let i = 0; i < nv; i++) S[i] -= shift; break; }
  }

  // New vertices are added where an edge crosses the plane. Both halves share them, so the halves stay closed.
  const crossing = new Map();
  const cross = (a, b) => {
    const lo = a < b ? a : b, hi = a < b ? b : a;
    const key = lo * 4294967296 + hi;
    let id = crossing.get(key);
    if (id !== undefined) return id;
    const sa = S[lo], sb = S[hi];
    const t = sa / (sa - sb);
    id = S.length;
    for (let k = 0; k < 3; k++) P.push(P[lo * 3 + k] + (P[hi * 3 + k] - P[lo * 3 + k]) * t);
    S.push(0);
    crossing.set(key, id);
    return id;
  };
  // Sutherland-Hodgman against one half. sign = 1 keeps s >= 0, sign = -1 keeps s <= 0.
  const clip = (ids, sign) => {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const cur = ids[i], nxt = ids[(i + 1) % ids.length];
      const fc = sign * S[cur], fn = sign * S[nxt];
      if (fc >= 0) out.push(cur);
      if ((fc > 0 && fn < 0) || (fc < 0 && fn > 0)) out.push(cross(cur, nxt));
    }
    return out;
  };

  // Sides and old cut faces are kept apart; the cap loops are found on both together.
  const frontSides = [], backSides = [], frontOld = [], backOld = [];
  const fan = (poly, into) => {
    for (let k = 1; k + 1 < poly.length; k++) into.push(poly[0], poly[k], poly[k + 1]);
  };
  for (let t = 0, k = 0; t < idx.length; t += 3, k++) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    const f = clip(tri, 1);
    const b = clip(tri, -1);
    const old = cleaned.old[k];
    if (f.length >= 3) fan(f, old ? frontOld : frontSides);
    if (b.length >= 3) fan(b, old ? backOld : backSides);
  }
  const frontTris = frontSides.concat(frontOld);

  // Cut loops: the front surface's on-plane edges (a -> b) run backwards around the cap.
  const capNext = new Map();
  for (let t = 0; t < frontTris.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = frontTris[t + k], b = frontTris[t + ((k + 1) % 3)];
      if (S[a] === 0 && S[b] === 0 && a !== b) capNext.set(b, a);
    }
  }
  const loops = [];
  const seen = new Set();
  for (const start of capNext.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let cur = start;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      loop.push(cur);
      cur = capNext.get(cur);
    }
    if (loop.length >= 3) loops.push(loop); // a chain that stops early is closed by the fill (small gaps)
  }

  // Cap triangles: ear-clip each loop in the cut plane.
  const [ux, uy, uz] = Math.abs(ny) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e1x = ny * uz - nz * uy, e1y = nz * ux - nx * uz, e1z = nx * uy - ny * ux;
  const l1 = Math.hypot(e1x, e1y, e1z) || 1;
  e1x /= l1; e1y /= l1; e1z /= l1;
  const e2x = ny * e1z - nz * e1y, e2y = nz * e1x - nx * e1z, e2z = nx * e1y - ny * e1x;
  // The front cap winds the way its loop runs and the back cap the other way. Wound per loop, never per triangle: a
  // sliver triangle has no reliable side of its own, and flipping one alone opens the mesh.
  const frontCap = [], backCap = [];
  for (const loop of loops) {
    const tris = earClip(loop, (id) => [
      P[id * 3] * e1x + P[id * 3 + 1] * e1y + P[id * 3 + 2] * e1z,
      P[id * 3] * e2x + P[id * 3 + 1] * e2y + P[id * 3 + 2] * e2z
    ]);
    for (let t = 0; t < tris.length; t += 3) {
      frontCap.push(tris[t], tris[t + 1], tris[t + 2]);
      backCap.push(tris[t], tris[t + 2], tris[t + 1]);
    }
  }

  const finish = (sides, olds, cap) => {
    const all = sides.concat(olds, cap);
    const remap = new Map();
    const outPos = [];
    const outIdx = new Array(all.length);
    for (let i = 0; i < all.length; i++) {
      const v = all[i];
      let id = remap.get(v);
      if (id === undefined) {
        id = remap.size;
        remap.set(v, id);
        outPos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      }
      outIdx[i] = id;
    }
    return { positions: outPos, indices: outIdx, capStart: sides.length };
  };
  return { front: finish(frontSides, frontOld, frontCap), back: finish(backSides, backOld, backCap) };
}

// One part of a piece: { pos: Float32Array of xyz, three vertices a triangle, no index, sides: how many of its vertices are
// sides (the first ones; the rest are cut faces of an earlier cut) }. Cuts it by plane (as cutMesh: { n, d }). Returns null
// when the plane misses it, else { front, back }, each a part, or null when that half has no triangles.
export function cutPart(part, plane) {
  const count = part.pos.length / 3;
  const indices = Array.from({ length: count }, (_, i) => i);
  const res = cutMesh(Array.from(part.pos), indices, plane, part.sides);
  if (!res) return null;
  return { front: halfPart(res.front), back: halfPart(res.back) };
}

function halfPart(half) {
  const n = half.indices.length;
  if (n === 0) return null;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = half.indices[i] * 3;
    pos[i * 3] = half.positions[v]; pos[i * 3 + 1] = half.positions[v + 1]; pos[i * 3 + 2] = half.positions[v + 2];
  }
  return { pos, sides: half.capStart };
}

// Ear clipping for one simple loop of vertex ids. project(id) -> [x, y] in the cut plane.
// Returns a flat triangle list of vertex ids, wound the way the loop runs.
function earClip(loop, project) {
  const pts = loop.map(project);
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    area += x0 * y1 - x1 * y0;
  }
  // Work on indices, counter-clockwise.
  const list = pts.map((_, i) => i);
  const flipped = area < 0;
  if (flipped) list.reverse();
  const put = (a, b, c) => (flipped ? out.push(loop[a], loop[c], loop[b]) : out.push(loop[a], loop[b], loop[c]));
  const out = [];
  const cr = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
  const inside = (p, a, b, c) => cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0;
  let guard = 0;
  while (list.length > 3 && guard++ < 10000) {
    let found = -1;
    for (let i = 0; i < list.length && found < 0; i++) {
      const a = list[(i + list.length - 1) % list.length], b = list[i], c = list[(i + 1) % list.length];
      if (cr(a, b, c) <= EPS) continue;
      let blocked = false;
      for (const p of list) {
        if (p === a || p === b || p === c) continue;
        if (inside(p, a, b, c)) { blocked = true; break; }
      }
      if (!blocked) found = i;
    }
    if (found < 0) found = 0; // degenerate loop: clip anyway so the fill always finishes
    const n = list.length;
    const a = list[(found + n - 1) % n], b = list[found], c = list[(found + 1) % n];
    put(a, b, c);
    list.splice(found, 1);
  }
  if (list.length === 3) put(list[0], list[1], list[2]);
  return out;
}

// Signed volume of a closed triangle mesh (positive when faces point outward).
export function meshVolume(positions, indices) {
  let v = 0;
  const n = indices.length;
  for (let t = 0; t < n; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    v += positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      + positions[a + 1] * (positions[b + 2] * positions[c] - positions[b] * positions[c + 2])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  return v / 6;
}

// Closed and consistently wound: every directed edge has exactly one reverse edge.
export function isClosed(indices) {
  const count = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      const key = a * 4294967296 + b;
      count.set(key, (count.get(key) || 0) + 1);
    }
  }
  for (const [key, c] of count) {
    const a = Math.floor(key / 4294967296), b = key % 4294967296;
    if (c !== 1 || count.get(b * 4294967296 + a) !== 1) return false;
  }
  return count.size > 0;
}

// Flat triangle list -> non-indexed BufferGeometry with group 0 (sides) and group 1 (cut face).
function toGeometry(half) {
  const { positions, indices, capStart } = half;
  const verts = new Float32Array(indices.length * 3);
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i] * 3;
    verts[i * 3] = positions[v]; verts[i * 3 + 1] = positions[v + 1]; verts[i * 3 + 2] = positions[v + 2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  // Non-indexed: group ranges count vertices, three per triangle, and the flat list already holds one entry per vertex.
  g.addGroup(0, capStart, 0);
  g.addGroup(capStart, indices.length - capStart, 1);
  return g;
}

// World-space positions of a mesh's current pose (skinned meshes use their bones). Flat xyz array plus the index list
// (null when the geometry is not indexed).
export function bakePositions(mesh) {
  mesh.updateMatrixWorld(true);
  const attr = mesh.geometry.attributes.position;
  const n = attr.count;
  const flat = new Array(n * 3);
  const v = new THREE.Vector3();
  const skinned = !!(mesh.isSkinnedMesh && mesh.skeleton);
  for (let i = 0; i < n; i++) {
    // applyBoneTransform starts from the vector it is given, so load the vertex first.
    v.fromBufferAttribute(attr, i);
    if (skinned) mesh.applyBoneTransform(i, v);
    v.applyMatrix4(mesh.matrixWorld);
    flat[i * 3] = v.x; flat[i * 3 + 1] = v.y; flat[i * 3 + 2] = v.z;
  }
  const idx = mesh.geometry.index ? Array.from(mesh.geometry.index.array) : null;
  return { positions: flat, indices: idx };
}

// A mesh that the plane misses, baked whole into world space (side group only).
export function bakeWhole(mesh) {
  const { positions, indices } = bakePositions(mesh);
  const tris = indices || Array.from({ length: positions.length / 3 }, (_, i) => i);
  const verts = new Float32Array(tris.length * 3);
  for (let i = 0; i < tris.length; i++) {
    const k = tris[i] * 3;
    verts[i * 3] = positions[k]; verts[i * 3 + 1] = positions[k + 1]; verts[i * 3 + 2] = positions[k + 2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  g.addGroup(0, tris.length, 0);
  return g;
}

// Bake the skinned pose into world space and cut it.
// plane: { point: {x,y,z}, normal: {x,y,z} } in world space. Returns null when the plane misses. Otherwise
// { front, back, closed }: two geometries (group 0 = sides, group 1 = cut face) and whether both halves are closed.
// A mesh that is not closed still cuts; its halves just have an open face, so `closed` is false.
export function slicePose(mesh, plane) {
  const { positions: flat, indices: idx } = bakePositions(mesh);
  const nrm = new THREE.Vector3(plane.normal.x, plane.normal.y, plane.normal.z).normalize();
  const d = nrm.dot(new THREE.Vector3(plane.point.x, plane.point.y, plane.point.z));
  const res = cutMesh(flat, idx, { n: [nrm.x, nrm.y, nrm.z], d });
  if (!res) return null;
  const closed = isClosed(res.front.indices) && isClosed(res.back.indices);
  return { front: toGeometry(res.front), back: toGeometry(res.back), closed };
}

// Flying pieces. spawn(meshes, velocities, more) adds meshes to the scene and throws them; update(dt, floorAt, real) moves
// and retires them. An entry keeps the parts it was made of (more[i] = { parts, radius, seq }, see render/pieces.js), so
// it can be cut again; seq is the order of the cut that made it, for the caller. Entries are pooled. A piece lives LIFE
// seconds (the last FADE of it shrinks away), then its geometry is disposed. The oldest piece is retired when the pool is full.
export const LIFE = 4, FADE = 0.5;   // s a piece lives, and the last of it when it shrinks away
const MAX_PIECES = 120, GRAVITY = 12, REST = 0.2;
const SETTLE = 9;   // a fresh piece moves at the world's own speed, and settles into the slowed one within about 0.3 s
export function createSliceDebris(scene) {
  const active = [];
  const free = [];
  const retire = (e) => {
    if (e.mesh) {
      scene.remove(e.mesh);
      if (e.mesh.geometry) e.mesh.geometry.dispose();
      e.mesh = null;
    }
    e.parts = null;
    free.push(e);
  };
  const acquire = () => {
    if (free.length) return free.pop();
    if (active.length >= MAX_PIECES) retire(active.shift());
    if (free.length) return free.pop();
    return { mesh: null, vel: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, real: 0, parts: null, radius: 0, seq: 0 };
  };
  return {
    spawn(meshes, velocities, more = []) {
      for (let i = 0; i < meshes.length; i++) {
        const e = acquire();
        e.mesh = meshes[i];
        scene.add(e.mesh);
        const v = velocities[i] || { x: 0, y: 0, z: 0 };
        e.vel.set(v.x, v.y, v.z);
        e.spin.set(i % 2 ? 4 : -4, 2 + (i % 3), 3);
        e.t = 0;
        e.real = 0;
        e.parts = more[i] ? more[i].parts : null;
        e.radius = more[i] ? more[i].radius : 0;
        e.seq = more[i] && more[i].seq != null ? more[i].seq : 0;
        active.push(e);
      }
    },
    // floorAt(x, z): the height of the floor there. real: the seconds of this frame without any slow motion.
    update(dt, floorAt = () => 0, real = dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const e = active[i];
        e.t += dt;
        e.real += real;
        if (e.t >= LIFE) {
          active.splice(i, 1);
          retire(e);
          continue;
        }
        const step = Math.max(dt, real * Math.exp(-e.real * SETTLE));
        e.vel.y -= GRAVITY * step;
        e.mesh.position.addScaledVector(e.vel, step);
        // Lands on the floor with a small bounce, then lies still.
        const rest = e.vel.y < 0 ? floorAt(e.mesh.position.x, e.mesh.position.z) + REST : -Infinity;
        if (e.mesh.position.y < rest) {
          e.mesh.position.y = rest;
          e.vel.set(e.vel.x * 0.5, e.vel.y < -2 ? -e.vel.y * 0.3 : 0, e.vel.z * 0.5);
          e.spin.multiplyScalar(e.vel.y > 0 ? 0.4 : 0);
        }
        e.mesh.rotation.x += e.spin.x * step;
        e.mesh.rotation.y += e.spin.y * step;
        e.mesh.rotation.z += e.spin.z * step;
        const left = LIFE - e.t;
        e.mesh.scale.setScalar(left < FADE ? Math.max(0.001, left / FADE) : 1);
      }
    },
    // The live entries, read only (the array itself).
    list() { return active; },
    // Takes one entry out and disposes it. An entry that is no longer live is left alone.
    drop(e) {
      const i = active.indexOf(e);
      if (i < 0) return;
      active.splice(i, 1);
      retire(e);
    },
    clear() {
      while (active.length) retire(active.pop());
    },
    get count() { return active.length; }
  };
}

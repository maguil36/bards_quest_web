// pieces.js: the pieces of a cut body, kept as parts so that a piece can be cut again. A part is { pos, sides }: pos is a
// Float32Array of xyz, three vertices a triangle, no index; sides is how many of its vertices are sides (the first ones),
// the rest are cut faces. A piece is a cluster of parts that hang together, centred on its own middle. The maths here is
// plain arrays (three only for the geometry), so Node can test it. The cutting itself is in render/slicer.js.
import * as THREE from '../vendor/three.module.js';
import { cutPart } from './slicer.js';

const GROW = 0.015;   // m: two parts hang together when their boxes, each grown by this, overlap
export const MIN_RADIUS = 0.03;      // m: a cluster this small is dropped (crumbs)
export const OUTLINE_RADIUS = 0.18;  // m: a piece this big gets the ink outline

// The part of a geometry (sides first, group 0). The geometry is disposed; the part keeps its array.
export function partOf(g) {
  const pos = g.attributes.position.array;
  const first = g.groups[0];
  const sides = first && first.materialIndex === 0 ? first.count : pos.length / 3;
  g.dispose();
  return { pos, sides };
}

// The box of a part's vertices, grown by GROW: [x0, y0, z0, x1, y1, z1].
function boxOf(p) {
  const a = p.pos;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] < x0) x0 = a[i];
    if (a[i] > x1) x1 = a[i];
    if (a[i + 1] < y0) y0 = a[i + 1];
    if (a[i + 1] > y1) y1 = a[i + 1];
    if (a[i + 2] < z0) z0 = a[i + 2];
    if (a[i + 2] > z1) z1 = a[i + 2];
  }
  return [x0 - GROW, y0 - GROW, z0 - GROW, x1 + GROW, y1 + GROW, z1 + GROW];
}

// Groups parts that hang together: two parts belong together when their boxes overlap, and that joins them transitively.
// Two feet cut off a body are two groups. Returns an array of part arrays, in the order the parts came.
export function clusters(parts) {
  const boxes = parts.map(boxOf);
  const parent = parts.map((_, i) => i);
  const root = (i) => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  for (let i = 0; i < parts.length; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < parts.length; j++) {
      const b = boxes[j];
      if (a[0] <= b[3] && b[0] <= a[3] && a[1] <= b[4] && b[1] <= a[4] && a[2] <= b[5] && b[2] <= a[5]) {
        const ri = root(i), rj = root(j);
        if (ri !== rj) parent[rj] = ri;
      }
    }
  }
  const groups = new Map();
  for (let i = 0; i < parts.length; i++) {
    const r = root(i);
    let list = groups.get(r);
    if (!list) { list = []; groups.set(r, list); }
    list.push(parts[i]);
  }
  return [...groups.values()];
}

// One piece from a cluster: its centre (the mean of its vertices, in the space of the parts), the parts shifted onto that
// centre, and its radius (the greatest distance of a vertex from the centre). Returns null for no vertices.
export function pieceOf(parts) {
  let x = 0, y = 0, z = 0, n = 0;
  for (const p of parts) {
    const a = p.pos;
    for (let i = 0; i < a.length; i += 3) { x += a[i]; y += a[i + 1]; z += a[i + 2]; n++; }
  }
  if (!n) return null;
  const c = { x: x / n, y: y / n, z: z / n };
  let r2 = 0;
  const shifted = parts.map((p) => {
    const a = p.pos, q = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) {
      const dx = a[i] - c.x, dy = a[i + 1] - c.y, dz = a[i + 2] - c.z;
      q[i] = dx; q[i + 1] = dy; q[i + 2] = dz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) r2 = d2;
    }
    return { pos: q, sides: p.sides };
  });
  return { c, parts: shifted, radius: Math.sqrt(r2) };
}

// The one geometry of a piece's parts: all sides first (group 0), then all cut faces (group 1).
export function geometryOf(parts) {
  let sideCount = 0, capCount = 0;
  for (const p of parts) { sideCount += p.sides; capCount += p.pos.length / 3 - p.sides; }
  const out = new Float32Array((sideCount + capCount) * 3);
  let at = 0;
  for (const p of parts) { const n = p.sides * 3; out.set(p.pos.subarray(0, n), at); at += n; }
  for (const p of parts) { const n = p.sides * 3; out.set(p.pos.subarray(n), at); at += p.pos.length - n; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.computeVertexNormals();
  g.addGroup(0, sideCount, 0);
  g.addGroup(sideCount, capCount, 1);
  return g;
}

// Cuts one part by the plane (n: { x, y, z } unit, d: dot(n, p) = d, the front is >= d) into front and back lists. A part
// wholly on one side goes there as it is. Parts that the plane misses are not split.
export function splitPart(p, n, d, front, back) {
  const a = p.pos;
  let pos = 0, neg = 0;
  for (let i = 0; i < a.length && !(pos && neg); i += 3) {
    const s = n.x * a[i] + n.y * a[i + 1] + n.z * a[i + 2] - d;
    if (s > 0) pos++;
    else if (s < 0) neg++;
  }
  if (!neg) { front.push(p); return; }
  if (!pos) { back.push(p); return; }
  const r = cutPart(p, { n: [n.x, n.y, n.z], d });
  if (!r) { (pos ? front : back).push(p); return; }
  if (r.front) front.push(r.front);
  if (r.back) back.push(r.back);
}

// Direction of a piece's push out of the body, in the plane of the cut: from the body's middle to the piece, without the
// normal. Writes speed * that direction into out (x, y, z). A piece at the middle gets no push.
export function outwardInto(out, c, mid, n, speed) {
  const dx = c.x - mid.x, dy = c.y - mid.y, dz = c.z - mid.z;
  const dn = dx * n.x + dy * n.y + dz * n.z;
  const x = dx - n.x * dn, y = dy - n.y * dn, z = dz - n.z * dn;
  const l = Math.sqrt(x * x + y * y + z * z);
  if (l < 1e-6) { out.x = 0; out.y = 0; out.z = 0; return out; }
  out.x = x / l * speed; out.y = y / l * speed; out.z = z / l * speed;
  return out;
}

// The middle of a set of parts (the mean of all their vertices), or null for none.
export function middleOf(parts) {
  let x = 0, y = 0, z = 0, n = 0;
  for (const p of parts) {
    const a = p.pos;
    for (let i = 0; i < a.length; i += 3) { x += a[i]; y += a[i + 1]; z += a[i + 2]; n++; }
  }
  return n ? { x: x / n, y: y / n, z: z / n } : null;
}

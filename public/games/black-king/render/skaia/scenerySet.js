// scenerySet.js: landscape items drawn by one BatchedMesh. An item is a castle, a piece, a tree cluster, a pennant or a
// terrain tile, with one to three levels of detail (lods). Each frame an item is drawn at the coarsest level its size on
// screen allows, or switched off when the land hides it or when it is drawn as a picture (impostors.js).
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/addons/BufferGeometryUtils.js';
import { SCENERY } from '../../data/visuals.js';
import { weldVertices } from './layout.js';

// Merges parts (non-indexed, with position, normal and colour) and welds the shared vertices. Hard edges stay, since
// the normals are part of what is welded.
export function weld(parts) {
  return weldVertices(mergeGeometries(parts, false));
}

// Bounds of an item from its finest level: centre and radius (bounding sphere), top (highest y), footprint (the
// horizontal circle around the centre, for the horizon).
function measure(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, p = geo.attributes.position;
  const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
  let r3 = 0, rh = 0;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) - cx, dy = p.getY(i) - cy, dz = p.getZ(i) - cz;
    r3 = Math.max(r3, dx * dx + dy * dy + dz * dz);
    rh = Math.max(rh, dx * dx + dz * dz);
  }
  return { centre: { x: cx, y: cy, z: cz }, radius: Math.sqrt(r3), top: bb.max.y, footprint: { x: cx, z: cz, r: Math.sqrt(rh) } };
}

// geos: one geometry per level, finest first. errs: how far each level is from the finest, in metres.
// solid: { x, z, r, h } for a cylinder inside the item (h above the ground at x, z), or null.
export function makeItem(name, kind, geos, errs, solid = null) {
  return {
    name, kind, solid, pictured: false,
    lods: geos.map((geo, i) => ({ geo, err: errs[i] })),
    ...measure(geos[0])
  };
}

// The coarsest level whose error, seen at dist, is under SCENERY.maxError pixels. Going coarser than `current` needs
// it under 0.8 of that, so an item does not flicker between two levels. pxPerMetre: pixels per metre at 1 m.
export function pickLevel(errs, dist, pxPerMetre, current) {
  const d = Math.max(1, dist);
  for (let l = errs.length - 1; l > 0; l--) {
    const limit = l > current ? 0.8 * SCENERY.maxError : SCENERY.maxError;
    if ((errs[l] * pxPerMetre) / d < limit) return l;
  }
  return 0;
}

// One BatchedMesh with every level of every item, identity matrices. update() switches instances and levels, and
// only calls the setters when something changes.
export function createScenerySet(items, material) {
  let vertices = 0, indices = 0;
  for (const it of items) {
    for (const l of it.lods) { vertices += l.geo.attributes.position.count; indices += l.geo.index.count; }
  }
  const mesh = new THREE.BatchedMesh(items.length, vertices, indices, material);
  mesh.perObjectFrustumCulled = true;
  mesh.sortObjects = true;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  const ids = items.map((it) => it.lods.map((l) => mesh.addGeometry(l.geo)));
  const inst = items.map((it, i) => mesh.addInstance(ids[i][0]));
  const errs = items.map((it) => it.lods.map((l) => l.err));
  const level = new Uint8Array(items.length);
  const shown = new Uint8Array(items.length).fill(1);
  const counts = [0, 0, 0];
  let last = { inUse: 0, hidden: 0, pictured: 0 };

  return {
    mesh,
    // Hidden by the horizon, or drawn as a picture (item.pictured), an item is off. Otherwise it gets its level.
    update(eye, pxPerMetre, horizon) {
      counts.fill(0);
      let inUse = 0, hidden = 0, pictured = 0;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const hide = horizon.hides(it);
        if (hide) hidden++;
        if (hide || it.pictured) {
          if (it.pictured && !hide) pictured++;
          if (shown[i]) { mesh.setVisibleAt(inst[i], false); shown[i] = 0; }
          continue;
        }
        const c = it.centre;
        const dist = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - it.radius;
        const want = pickLevel(errs[i], dist, pxPerMetre, level[i]);
        if (!shown[i]) { mesh.setVisibleAt(inst[i], true); shown[i] = 1; }
        if (want !== level[i]) { mesh.setGeometryIdAt(inst[i], ids[i][want]); level[i] = want; }
        counts[want]++;
        inUse++;
      }
      last = { inUse, hidden, pictured };
    },
    stats() {
      return { items: items.length, inUse: last.inUse, hidden: last.hidden, pictured: last.pictured, levels: counts.slice() };
    }
  };
}

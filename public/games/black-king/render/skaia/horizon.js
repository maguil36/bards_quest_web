// horizon.js: what the hills, castles and giant pieces hide from the eye. The land is sampled on a grid. From the eye,
// 256 directions are walked outward, and the highest slope of any blocker so far is kept at each step. An item is
// hidden when every direction it covers has a blocker, nearer than the item, that rises above the item's top.
// No three.js import, so the test runs in Node (tests/scenery.test.mjs).

const GRID = 200;            // cells per side over the land
const DIRS = 256;            // directions walked around the eye
const WALK_MOVE = 0.75;      // m the eye must move before the walk is done again
const NEAR_MIN = 10;         // items nearer than this are never hidden
const MARGIN = 0.02;         // slope margin for the eye's drift since the walk
const OPEN = -9;             // height of cells inside the arena and off the land: nothing there blocks
const TAU = Math.PI * 2;

// heightAt(x, z) is the ground. solids: [{ x, z, r, h }], a cylinder standing h above the ground at its centre.
// half: the arena's half width (cells wholly inside it block nothing). extent: half width of the land.
export function createHorizon({ heightAt, solids, half, extent }) {
  const C = (2 * extent) / GRID;
  const R = Math.ceil((2 * extent * Math.SQRT2) / C) + 1;
  const tops = solids.map((s) => ({ x: s.x, z: s.z, r2: s.r * s.r, top: heightAt(s.x, s.z) + s.h }));
  const inCircle = (x, z, s) => (x - s.x) ** 2 + (z - s.z) ** 2 <= s.r2;

  // Cell heights: the lowest ground at the corners and centre, or the top of a solid the cell lies wholly inside.
  const cells = new Float32Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const x0 = -extent + i * C, z0 = -extent + j * C, x1 = x0 + C, z1 = z0 + C;
      const xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
      let h;
      if (Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) <= half) {
        h = OPEN;
      } else {
        h = Math.min(heightAt(x0, z0), heightAt(x1, z0), heightAt(x0, z1), heightAt(x1, z1), heightAt(xc, zc));
        for (const s of tops) {
          const inside = inCircle(x0, z0, s) && inCircle(x1, z0, s) && inCircle(x0, z1, s) && inCircle(x1, z1, s);
          if (inside) h = Math.max(h, s.top);
        }
      }
      cells[j * GRID + i] = h;
    }
  }
  const cellAt = (x, z) => {
    const i = Math.floor((x + extent) / C), j = Math.floor((z + extent) / C);
    if (i < 0 || j < 0 || i >= GRID || j >= GRID) return OPEN;
    return cells[j * GRID + i];
  };

  const cosT = new Float32Array(DIRS), sinT = new Float32Array(DIRS);
  for (let a = 0; a < DIRS; a++) { cosT[a] = Math.cos((a * TAU) / DIRS); sinT[a] = Math.sin((a * TAU) / DIRS); }
  // hor[a * R + k]: the highest slope of any blocker in direction a, up to step k (step k spans k*C .. (k+1)*C).
  const hor = new Float32Array(DIRS * R);
  const last = new Uint16Array(DIRS);   // the last step walked in each direction, at the edge of the land
  const eye = { x: 0, y: 0, z: 0 };
  const answers = new Map();   // item to hidden or not, since the last walk
  let walked = false;

  // How far it is from the eye to the side of a square of half width w around the centre, going (dx, dz).
  function toSide(w, dx, dz) {
    const tx = Math.abs(dx) > 1e-9 ? ((dx > 0 ? w : -w) - eye.x) / dx : Infinity;
    const tz = Math.abs(dz) > 1e-9 ? ((dz > 0 ? w : -w) - eye.z) / dz : Infinity;
    return Math.min(tx, tz);
  }

  // Walks again if the eye has moved enough. Returns true if it did.
  function update(e) {
    if (walked) {
      const dx = e.x - eye.x, dy = e.y - eye.y, dz = e.z - eye.z;
      if (dx * dx + dy * dy + dz * dz < WALK_MOVE * WALK_MOVE) return false;
    }
    walked = true;
    answers.clear();
    eye.x = e.x; eye.y = e.y; eye.z = e.z;
    for (let a = 0; a < DIRS; a++) {
      const dx = cosT[a], dz = sinT[a];
      const inside = Math.max(Math.abs(eye.x), Math.abs(eye.z)) < half;
      const from = inside ? Math.max(0, Math.floor(toSide(half, dx, dz) / C) - 1) : 0;   // nothing in the arena blocks
      const to = Math.min(R - 1, Math.max(from, Math.ceil(toSide(extent, dx, dz) / C)));
      last[a] = to;
      let m = -Infinity;
      hor.fill(m, a * R, a * R + from);
      for (let k = from; k <= to; k++) {
        const h = cellAt(eye.x + dx * (k + 0.5) * C, eye.z + dz * (k + 0.5) * C);
        // Never too eager: a blocker above the eye is measured to its far edge, one below to its near edge.
        const s = h > eye.y ? (h - eye.y) / ((k + 1) * C) : (h - eye.y) / Math.max(k * C, 1e-3);
        if (s > m) m = s;
        hor[a * R + k] = m;
      }
    }
    return true;
  }

  // True when the item cannot be seen from the eye of the last update. The item has a footprint {x, z, r} and a top, or
  // parts, each { x, z, r, top }.
  function hides(item) {
    if (!walked) return false;
    let hidden = answers.get(item);
    if (hidden === undefined) {
      hidden = item.parts ? item.parts.every((p) => behind(p, p.top)) : behind(item.footprint, item.top);
      answers.set(item, hidden);
    }
    return hidden;
  }

  // f: a circle {x, z, r} on the map. top: the highest point over it.
  function behind(f, top) {
    const dx = f.x - eye.x, dz = f.z - eye.z, d = Math.hypot(dx, dz);
    const near = d - f.r;
    if (near < NEAR_MIN) return false;
    const k = Math.floor(near / C - 1.5) - 1;
    if (k < 0) return false;
    const ty = top - eye.y;
    const slope = ty / (ty > 0 ? near : d + f.r) + MARGIN;
    const half = Math.asin(Math.min(1, f.r / d)), c = Math.atan2(dz, dx);
    const a0 = Math.floor((c - half) / TAU * DIRS) - 1, a1 = Math.ceil((c + half) / TAU * DIRS) + 1;
    for (let a = a0; a <= a1; a++) {
      const idx = ((a % DIRS) + DIRS) % DIRS;
      if (hor[idx * R + Math.min(k, last[idx])] <= slope) return false;
    }
    return true;
  }

  return { update, hides };
}

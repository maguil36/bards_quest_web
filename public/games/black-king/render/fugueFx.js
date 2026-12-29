// fugueFx.js: Fury Fugue's look. A red-gold ring on the floor at the motif's radius, pulsing; a heat tint on the floor
// inside it; and, during the mass Abuse, a whip ribbon to each held enemy that lashes out at each hit wave and recoils
// between them. Three meshes, so three draw calls at most. The ribbons are one mesh, preallocated for ARCS_MAX targets:
// dark red outside, a brighter core, tapering from 0.12 m thick at her to 0.04 m at the tip.
// The floor is bright gold and blue, so the colours are saturated and dark with normal blending (additive gold vanishes).
// Nothing is allocated per frame. It all hides when the motif is not Fury Fugue; reset() clears it on restart.
import * as THREE from '../vendor/three.module.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { findEnemy } from '../sim/common.js';

const F = FRAYMOTIFS['fury-fugue'];
const RING_WIDTH = 0.35;      // m: the ring's thickness, inside the radius
const PULSE_HZ = 1.6;         // pulses per second
const ARCS_MAX = 16;          // most held enemies that get a ribbon
const SEGS = 8;               // segments along each ribbon
const COLS = 4;               // vertex columns across a ribbon: outer left, core left, core right, outer right
const VERTS_PER_ARC = (SEGS + 1) * COLS;
const INDEX_PER_ARC = SEGS * 18;   // three quads per segment, two triangles each
const HAND = 1.1;             // m above her feet where the ribbons start
const WIDTH_NEAR = 0.12;      // m thick at her
const WIDTH_TIP = 0.04;       // m thick at the tip
const LASH = 0.12;            // s the lash takes to reach a target after each wave
const RECOIL = 0.25;          // s the recoil back takes after a lash
const REST = 0.25;            // fraction of the reach she keeps between lashes
const RED = new THREE.Color(0x9e1410);
const GOLD = new THREE.Color(0x8c6200);
const OUTER = [0.42, 0.03, 0.02];   // dark red edge
const CORE = [1.0, 0.42, 0.18];     // brighter core
const HEAT_COLOUR = 0x6e1800;

export function createFugueFx(scene) {
  // Ring and heat tint: both lie on the floor, centred on her.
  const ringMat = new THREE.MeshBasicMaterial({
    color: RED, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, fog: false
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(F.radius - RING_WIDTH, F.radius, 128).rotateX(-Math.PI / 2), ringMat);
  ring.renderOrder = 4;
  ring.visible = false;
  scene.add(ring);

  const heatMat = new THREE.MeshBasicMaterial({ color: HEAT_COLOUR, transparent: true, opacity: 0.12, depthWrite: false, fog: false });
  const heat = new THREE.Mesh(new THREE.CircleGeometry(F.radius, 72).rotateX(-Math.PI / 2), heatMat);
  heat.renderOrder = 3;
  heat.visible = false;
  scene.add(heat);

  // Ribbons: one mesh with vertex colours. The index buffer is fixed; the draw range covers the live arcs.
  const pos = new Float32Array(ARCS_MAX * VERTS_PER_ARC * 3);
  const col = new Float32Array(ARCS_MAX * VERTS_PER_ARC * 3);
  const idx = new Uint16Array(ARCS_MAX * INDEX_PER_ARC);
  let k = 0;
  for (let a = 0; a < ARCS_MAX; a++) {
    const base = a * VERTS_PER_ARC;
    for (let s = 0; s < SEGS; s++) {
      const r0 = base + s * COLS, r1 = r0 + COLS;
      // Each quad joins column c of sample s to column c of sample s+1 (c = 0..2 covers outer-to-core and core-to-core).
      for (let c = 0; c < COLS - 1; c++) {
        const a0 = r0 + c, b0 = r0 + c + 1, a1 = r1 + c, b1 = r1 + c + 1;
        idx[k++] = a0; idx[k++] = a1; idx[k++] = b0;
        idx[k++] = b0; idx[k++] = a1; idx[k++] = b1;
      }
    }
  }
  const arcGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', posAttr);
  arcGeo.setAttribute('color', colAttr);
  arcGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  arcGeo.setDrawRange(0, 0);
  const arcMat = new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const arcs = new THREE.Mesh(arcGeo, arcMat);
  arcs.frustumCulled = false;
  arcs.renderOrder = 6;
  arcs.visible = false;
  scene.add(arcs);

  // Scratch samples for one ribbon, reused for every arc.
  const sx = new Float64Array(SEGS + 1), sy = new Float64Array(SEGS + 1), sz = new Float64Array(SEGS + 1);
  let clock = 0;

  function hide() {
    ring.visible = false;
    heat.visible = false;
    arcs.visible = false;
  }

  // How far the lash reaches, as a fraction of the way to the target, at `elapsed` s into the ability.
  // Waves are at F.hitTimes (fractions of the ability). Before the first wave she holds at REST.
  function reach(m, elapsed) {
    const dur = m.endingDuration;
    let since = -1;
    for (const f of F.hitTimes) {
      const t = elapsed - f * dur;
      if (t >= 0 && (since < 0 || t < since)) since = t;
    }
    if (since < 0) return REST;
    if (since < LASH) {
      const u = since / LASH;
      return REST + (1 - REST) * (1 - (1 - u) * (1 - u));   // lash out, fast then slowing
    }
    if (since < LASH + RECOIL) {
      const u = (since - LASH) / RECOIL;
      return 1 - (1 - REST) * u;                             // recoil back toward rest
    }
    return REST;
  }

  // Writes one ribbon from her hand to `to`, reaching `ext` of the way. Slot `slot` in the buffers.
  function writeRibbon(slot, from, to, ext, cam) {
    const tipX = from.x + (to.x - from.x) * ext;
    const tipY = from.y + (to.y - from.y) * ext;
    const tipZ = from.z + (to.z - from.z) * ext;
    for (let s = 0; s <= SEGS; s++) {
      const t = s / SEGS;
      const sag = Math.sin(Math.PI * t) * 0.5;
      sx[s] = from.x + (tipX - from.x) * t;
      sy[s] = from.y + (tipY - from.y) * t + sag;
      sz[s] = from.z + (tipZ - from.z) * t;
    }
    const base = slot * VERTS_PER_ARC;
    for (let s = 0; s <= SEGS; s++) {
      // Direction along the ribbon (one-sided at the ends), and the side it spreads across: its cross with up.
      const n0 = s === 0 ? 0 : s - 1, n1 = s === SEGS ? SEGS : s + 1;
      let dx = sx[n1] - sx[n0], dy = sy[n1] - sy[n0], dz = sz[n1] - sz[n0];
      // Spread toward the camera, so the ribbon shows its width whichever way it points (a ribbon heading into
      // the screen would otherwise be seen edge-on). Falls back to the side of cross(dir, up) if that is degenerate.
      const vx = cam.x - sx[s], vy = cam.y - sy[s], vz = cam.z - sz[s];
      let wx = dy * vz - dz * vy, wy = dz * vx - dx * vz, wz = dx * vy - dy * vx;
      let wl = Math.hypot(wx, wy, wz);
      if (wl < 1e-6) {
        wx = -dz; wy = 0; wz = dx;
        wl = Math.hypot(wx, wy, wz);
      }
      if (wl < 1e-6) {
        wx = 1; wy = 0; wz = 0;
        wl = 1;
      }
      const t = s / SEGS;
      const half = 0.5 * (WIDTH_NEAR + (WIDTH_TIP - WIDTH_NEAR) * t);
      const ux = wx / wl, uy = wy / wl, uz = wz / wl;
      const cols = [half, half * 0.5, -half * 0.5, -half];
      for (let c = 0; c < COLS; c++) {
        const o = (base + s * COLS + c) * 3;
        pos[o] = sx[s] + ux * cols[c];
        pos[o + 1] = sy[s] + uy * cols[c];
        pos[o + 2] = sz[s] + uz * cols[c];
        const rgb = c === 1 || c === 2 ? CORE : OUTER;
        // The tip's colour fades toward the outer red so it reads as a point.
        const fade = 1 - 0.35 * t;
        col[o] = rgb[0] * fade; col[o + 1] = rgb[1] * fade; col[o + 2] = rgb[2] * fade;
      }
    }
  }

  // Called once per rendered frame. Shows the effect only while Fury Fugue runs.
  function update(dt, world, camera) {
    const m = world.motif;
    if (!m || m.id !== 'fury-fugue') { hide(); return; }
    const cam = camera ? camera.position : { x: world.player.pos.x, y: world.player.pos.y + 2, z: world.player.pos.z + 6 };
    clock += dt;
    const p = world.player;
    // A slow pulse between the red and the gold.
    const pulse = 0.5 + 0.5 * Math.sin(clock * Math.PI * 2 * PULSE_HZ);
    ringMat.color.lerpColors(RED, GOLD, pulse);
    ringMat.opacity = m.ending ? 0.85 : 0.45 + 0.3 * pulse;
    ring.position.set(p.pos.x, 0.04, p.pos.z);
    ring.visible = true;
    heatMat.opacity = (m.ending ? 0.2 : 0.1) + 0.06 * pulse;
    heat.position.set(p.pos.x, 0.03, p.pos.z);
    heat.visible = true;

    // The mass Abuse: a ribbon to each held enemy, lashing out at each wave.
    let slot = 0;
    if (m.ending && m.data && m.data.held) {
      const elapsed = m.endingDuration - m.endingTime;
      const ext = reach(m, elapsed);
      const from = { x: p.pos.x, y: p.pos.y + HAND, z: p.pos.z };
      for (const id of m.data.held) {
        if (slot >= ARCS_MAX) break;
        const e = findEnemy(world, id);
        if (!e || e.state === 'dead') continue;
        // Aimed at the body: the rook is taller, so its ribbon lands higher.
        const aim = e.height ? e.height * 0.6 : 1;
        writeRibbon(slot, from, { x: e.pos.x, y: e.pos.y + aim, z: e.pos.z }, ext, cam);
        slot++;
      }
    }
    arcs.visible = slot > 0;
    arcGeo.setDrawRange(0, slot * INDEX_PER_ARC);
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  function reset() {
    hide();
    clock = 0;
  }

  return { update, reset };
}

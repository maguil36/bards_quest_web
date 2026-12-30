// fugueFx.js: Fury Fugue's look. While it runs: a red-gold ring on the floor at its radius, pulsing, and a heat tint inside
// it. In its ending (sim/motifs/fugueEndings.js; the camera is cinema.js): the whip's coils round the pile, pulled tighter
// until it bursts; the wind under the turning polearm; the wake of the flying axe; and the bursts, cuts and shock waves.
// Nothing is allocated per frame. It all hides when the motif is not Fury Fugue; reset() clears it on restart.
// `shared`: the pools of effects.js (spark, dust, star, ring, smoke), as axeFx.js takes them.
import * as THREE from '../vendor/three.module.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { drape } from './hills.js';

const F = FRAYMOTIFS['fury-fugue'];
const RING_WIDTH = 0.35;      // m: the ring's thickness, inside the radius
const PULSE_HZ = 1.6;         // pulses per second
const RED = new THREE.Color(0xc22018), GOLD = new THREE.Color(0xf0b020);
const HEAT_COLOUR = 0xa01c08, WHITE = 0xffffff, INK = 0x9d2be0, HOT = 0xff4a5e, WIND = 0xbfe0ff, DUST = 0xd8d0c4;
const COILS = 7, COIL_SEGS = 150, COIL_SIDES = 5;   // turns of the whip round the pile, and the tube's parts
const COIL_THICK = 0.075, COIL_HIGH = 1.5;          // m
const WINDS = 3, CUTS = 26, WAVES = 5;              // rotor rings, slash lines and shock waves at once
const wild = (n) => (Math.random() - 0.5) * 2 * n;
const flat = (geo) => geo.rotateX(-Math.PI / 2);

export function createFugueFx(scene, shared) {
  const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...extra });
  const add = (mesh, order) => { mesh.renderOrder = order; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); return mesh; };

  // Ring and heat tint: both lie on the floor, centred on her.
  const ringMat = drape(glow(RED)), heatMat = drape(glow(HEAT_COLOUR));
  const ring = add(new THREE.Mesh(flat(new THREE.RingGeometry(F.radius - RING_WIDTH, F.radius, 128, 1)), ringMat), 4);
  const heat = add(new THREE.Mesh(flat(new THREE.RingGeometry(0.01, F.radius, 64, 10)), heatMat), 3);

  // The coils: one tube wound round the pile. Its points are worked out each frame while it is there.
  const cpos = new Float32Array((COIL_SEGS + 1) * COIL_SIDES * 3), cnrm = new Float32Array(cpos.length), cidx = [];
  for (let i = 0; i < COIL_SEGS; i++) {
    for (let s = 0; s < COIL_SIDES; s++) {
      const a = i * COIL_SIDES + s, b = i * COIL_SIDES + ((s + 1) % COIL_SIDES);
      cidx.push(a, b, a + COIL_SIDES, b, b + COIL_SIDES, a + COIL_SIDES);
    }
  }
  const coilGeo = new THREE.BufferGeometry();
  const cposAttr = new THREE.BufferAttribute(cpos, 3).setUsage(THREE.DynamicDrawUsage), cnrmAttr = new THREE.BufferAttribute(cnrm, 3).setUsage(THREE.DynamicDrawUsage);
  coilGeo.setAttribute('position', cposAttr);
  coilGeo.setAttribute('normal', cnrmAttr);
  coilGeo.setIndex(cidx);
  const coilMat = new THREE.MeshLambertMaterial({ color: 0x8c1f3f, emissive: HOT, emissiveIntensity: 0.15 });
  const coil = add(new THREE.Mesh(coilGeo, coilMat), 0);

  // Wind: thin arcs that turn with the polearm. Shock waves: rings that run out over the floor. Slash lines through the air.
  const arcGeo = flat(new THREE.RingGeometry(0.93, 1, 48, 1, 0, Math.PI * 1.25));
  const winds = Array.from({ length: WINDS }, () => add(new THREE.Mesh(arcGeo, glow(WIND)), 6));
  const waveGeo = flat(new THREE.RingGeometry(0.8, 1, 72, 2));
  const waves = Array.from({ length: WAVES }, () => ({ mesh: add(new THREE.Mesh(waveGeo, drape(glow(WHITE))), 6), t: 0, time: 0, radius: 1 }));
  const cutGeo = new THREE.PlaneGeometry(1, 1);
  const cuts = Array.from({ length: CUTS }, () => ({ mesh: add(new THREE.Mesh(cutGeo, glow(WHITE)), 8), t: 0, time: 0, long: 1, roll: 0 }));
  let clock = 0, wind = 0;

  function wave(pos, radius, hex, time = 0.55) {
    const w = waves.find((x) => !x.mesh.visible) || waves[0];
    w.t = 0; w.time = time; w.radius = radius;
    w.mesh.position.set(pos.x, 0.07, pos.z);
    w.mesh.material.color.set(hex);
    w.mesh.visible = true;
  }

  // A line of light through a body, turned at random.
  function cut(pos, hex, long = 2.6, time = 0.22) {
    const c = cuts.find((x) => !x.mesh.visible) || cuts[0];
    c.t = 0; c.time = time; c.long = long; c.roll = Math.random() * Math.PI;
    c.mesh.position.set(pos.x, pos.y, pos.z);
    c.mesh.material.color.set(hex);
    c.mesh.visible = true;
  }

  const spray = (n, p, speed, up, life, hex, emit = shared.spark, spread = 0.3) => {
    for (let i = 0; i < n; i++) emit(p.x + wild(spread), p.y + wild(spread), p.z + wild(spread), wild(speed), Math.random() * up, wild(speed), life, hex);
  };
  const chest = (p) => ({ x: p.x, y: p.y + 1, z: p.z });

  // Everything that bursts, cracks or cuts in an ending, by the events of sim/motifs/fugueEndings.js.
  function handle(events) {
    for (const e of events) {
      switch (e.type) {
        case 'fugueStart': wave(e.pos || { x: ring.position.x, z: ring.position.z }, F.radius, GOLD, 0.5); break;
        case 'fugueHit': {
          const p = e.pos.y === undefined ? chest(e.pos) : e.pos;
          spray(Math.round(6 + 6 * (e.power || 1)), p, 6, 7, 0.35, GOLD.getHex());
          shared.star(p, WHITE, 0.8 + 0.4 * (e.power || 1), { time: 0.16 });
          if (e.kind === 'dualKnife' || e.kind === 'axe') { cut(p, WHITE, 3); cut(p, e.kind === 'axe' ? GOLD : HOT, 2.2, 0.3); }
          break;
        }
        case 'fugueCoil': spray(14, e.pos, 5, 1.5, 0.6, DUST, shared.dust); break;
        case 'fuguePop': {
          // Ink and light, and a ring that runs out over the board.
          const p = chest(e.pos), n = Math.min(12, 3 + e.count);
          shared.star(p, WHITE, 5.5, { time: 0.22 });
          shared.star(p, HOT, 3.6, { time: 0.34 });
          for (let i = 0; i < n; i++) shared.ink({ x: p.x + wild(1), y: p.y + wild(0.8), z: p.z + wild(1) }, INK, 0.9 + Math.random() * 0.9);
          spray(60, p, 13, 13, 0.7, HOT);
          spray(40, p, 9, 11, 0.8, GOLD.getHex());
          spray(26, p, 7, 5, 0.9, 0xc9a8ff, shared.dust, 0.8);
          wave(e.pos, 9, HOT, 0.6); wave(e.pos, 14, WHITE, 0.9);
          for (let i = 0; i < 7; i++) cut(p, WHITE, 5 + Math.random() * 4, 0.3);
          break;
        }
        case 'fugueFling': {
          wave(e.pos, e.radius || F.radius, WHITE, 0.5); wave(e.pos, (e.radius || F.radius) * 0.7, WIND, 0.7);
          for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; shared.dust(e.pos.x + Math.cos(a) * 2, e.pos.y + 0.2, e.pos.z + Math.sin(a) * 2, Math.cos(a) * 9, 1.5, Math.sin(a) * 9, 0.8, DUST); }
          break;
        }
        case 'fugueFall': shared.star(chest(e.pos), WHITE, 2.4, { time: 0.25 }); wave(e.pos, 7, HOT, 0.6); break;
        case 'fugueSmash': {
          wave(e.pos, 6, GOLD, 0.45); wave(e.pos, 11, WHITE, 0.8);
          spray(34, e.pos, 8, 9, 0.9, DUST, shared.dust, 0.6);
          spray(24, e.pos, 10, 9, 0.5, GOLD.getHex());
          break;
        }
        case 'fugueLand': spray(14, e.pos || ring.position, 5, 1.2, 0.6, DUST, shared.dust); wave(e.pos || ring.position, 3.5, WHITE, 0.35); break;
        default: break;
      }
    }
  }

  // The coil at t into the ending: it is wound from the floor up between marks.coil and marks.squeeze, then it closes in, and
  // shivers harder and harder until the pop.
  function drawCoil(f) {
    const { coil: from, squeeze, pop } = f.marks;
    const on = f.kind === 'whip' && f.t >= from && f.t < pop;
    coil.visible = on;
    if (!on) return;
    const wound = Math.min(1, (f.t - from) / (squeeze - from)), k = Math.max(0, (f.t - squeeze) / (pop - squeeze));
    const shiver = 0.05 * k * k, wide = 1.45 - 0.7 * k * k + Math.sin(clock * 70) * shiver, turns = COILS * wound;
    const p = f.pile;
    for (let i = 0; i <= COIL_SEGS; i++) {
      const u = i / COIL_SEGS, a = u * turns * Math.PI * 2 + clock * 0.6;
      // The rings bulge a little out of step with each other, like something alive.
      const r = wide * (1 + 0.07 * Math.sin(u * 23 + clock * 9)) * (0.86 + 0.28 * Math.sin(Math.PI * u));
      const y = p.y + 0.18 + u * wound * COIL_HIGH * (1 - 0.18 * k);
      const cx = Math.cos(a), cz = Math.sin(a), thick = COIL_THICK * (1.15 - 0.6 * u);
      for (let s = 0; s < COIL_SIDES; s++) {
        const b = (s / COIL_SIDES) * Math.PI * 2, out = Math.cos(b), up = Math.sin(b), o = (i * COIL_SIDES + s) * 3;
        cpos[o] = p.x + cx * (r + out * thick); cpos[o + 1] = y + up * thick; cpos[o + 2] = p.z + cz * (r + out * thick);
        cnrm[o] = cx * out; cnrm[o + 1] = up; cnrm[o + 2] = cz * out;
      }
    }
    cposAttr.needsUpdate = cnrmAttr.needsUpdate = true;
    coilMat.emissiveIntensity = 0.15 + 0.85 * k * k;
    if (k > 0 && Math.random() < 0.3 + 0.5 * k) spray(2, chest(p), 3, 3, 0.35, HOT, shared.spark, 0.9);
  }

  // Air dragged round by the polearm, from the first turn to the fling.
  function drawWind(f, dt, p) {
    const on = f.kind === 'polearm' && f.t >= f.marks.spin && f.t < f.marks.fling + 0.15;
    wind += ((on ? 1 : 0) - wind) * (1 - Math.exp(-dt * 6));
    winds.forEach((m, i) => {
      m.visible = wind > 0.02;
      if (!m.visible) return;
      m.position.set(p.pos.x, p.pos.y + 2.25 - i * 0.75, p.pos.z);
      m.rotation.y = clock * (17 - i * 4) + i * 2;
      m.scale.setScalar(3.1 + i * 1.5 + Math.sin(clock * 6 + i) * 0.2);
      m.material.opacity = wind * (0.7 - i * 0.18);
    });
    if (on && Math.random() < 0.8) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4;
      shared.dust(p.pos.x + Math.cos(a) * r, p.pos.y - (p.pos.y - f.at.y) + 0.15, p.pos.z + Math.sin(a) * r, -Math.sin(a) * 8, 1.2 + Math.random(), Math.cos(a) * 8, 0.5, DUST);
    }
  }

  function drawPools(dt, camera) {
    for (const w of waves) {
      if (!w.mesh.visible) continue;
      w.t += dt;
      const k = w.t / w.time;
      if (k >= 1) { w.mesh.visible = false; continue; }
      const s = 0.4 + w.radius * (1 - (1 - k) ** 3);
      w.mesh.scale.set(s, 1, s);
      w.mesh.material.opacity = 0.9 * (1 - k * k);
    }
    for (const c of cuts) {
      if (!c.mesh.visible) continue;
      c.t += dt;
      const k = c.t / c.time;
      if (k >= 1) { c.mesh.visible = false; continue; }
      if (camera) c.mesh.quaternion.copy(camera.quaternion);
      c.mesh.rotateZ(c.roll);
      c.mesh.scale.set(c.long * Math.min(1, 0.4 + k * 4), 0.11 * (1 - k), 1);
      c.mesh.material.opacity = 1 - k * k;
    }
  }

  function hide() { for (const m of [ring, heat, coil, ...winds]) m.visible = false; wind = 0; }

  // Once per rendered frame.
  function update(dt, world, camera) {
    clock += dt;
    drawPools(dt, camera);
    const m = world.motif, p = world.player;
    ring.position.set(p.pos.x, 0.05, p.pos.z);
    if (!m || m.id !== 'fury-fugue') { hide(); return; }
    const f = m.data && m.data.finish, at = f ? f.at : p.pos;
    const pulse = 0.5 + 0.5 * Math.sin(clock * Math.PI * 2 * PULSE_HZ);
    // In the ending the ring stays where it was, and goes out little by little.
    const left = f ? Math.max(0, 1 - f.t / 1.2) : 1;
    ringMat.color.lerpColors(RED, GOLD, pulse);
    ringMat.opacity = (f ? 0.9 : 0.55 + 0.3 * pulse) * left;
    heatMat.opacity = (0.12 + 0.06 * pulse) * left;
    ring.position.set(at.x, 0.05, at.z);
    heat.position.set(at.x, 0.04, at.z);
    ring.visible = heat.visible = left > 0;
    if (f) { drawCoil(f); drawWind(f, dt, p); } else { coil.visible = false; for (const w of winds) w.visible = false; }
  }

  function reset() {
    hide();
    for (const x of [...waves, ...cuts]) x.mesh.visible = false;
    clock = 0;
  }

  return { handle, update, reset };
}

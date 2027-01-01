// rageFx.js: Rage Mode being unlocked (its film: sim/motifs/discordant-crescendo.js, the camera cinema.js, the seven shards
// and her aura crescendoFx.js). While she gathers it, streaks of light run in to her from all round. At the burst: a pillar of
// light through the sky, a comic-book star behind her, shock waves over the floor, a flash and the words RAGE MODE.
// Three draw calls for the light, one for each wave, all made once; nothing is allocated per frame. reset() clears it.
import * as THREE from '../vendor/three.module.js';
import { drape } from './hills.js';

const PINK = 0xff2fb0, DEEP = 0x9a0f8a, WHITE = 0xffffff;
const STREAKS = 40, SPIKES = 18;
const CHEST = 1.05;                 // m over her feet: where it all runs to
const PILLAR_TIME = 1.5, STAR_TIME = 0.75;   // s
const WAVES = [[0, 12, WHITE, 0.45], [0.07, 20, PINK, 0.75], [0.2, 32, DEEP, 1.05]];   // [s after the burst, how far (m), colour, s]
const frac = (x) => x - Math.floor(x);
const chance = (n) => frac(Math.sin(n * 127.1) * 43758.5453);   // the same for the same number, 0 to 1

export function createRageFx(scene, shared) {
  const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, ...extra });
  const add = (mesh, order) => { mesh.renderOrder = order; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  const triangles = (n) => {
    const geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(n * 9), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', at);
    return { geo, at, p: at.array };
  };
  const streakGeo = triangles(STREAKS), starGeo = triangles(SPIKES);
  const streaks = add(new THREE.Mesh(streakGeo.geo, glow(PINK, { opacity: 0.9 })), 7);
  const star = add(new THREE.Mesh(starGeo.geo, glow(PINK)), 5);
  const tube = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0);
  const outer = add(new THREE.Mesh(tube, glow(PINK)), 6), inner = add(new THREE.Mesh(tube, glow(WHITE)), 7);
  const ringGeo = new THREE.RingGeometry(0.82, 1, 72, 2).rotateX(-Math.PI / 2);
  const waves = WAVES.map(([, , color]) => add(new THREE.Mesh(ringGeo, drape(glow(color))), 6));
  let since = -1;   // s since the burst, -1 when there was none
  const at = new THREE.Vector3();

  // The words and the flash lie over the film's bars, outside the HUD (which steps aside for a film).
  let title = null;
  if (typeof document !== 'undefined') {
    title = document.createElement('div');
    title.className = 'bk-rage-title';
    title.setAttribute('aria-hidden', 'true');
    for (const word of ['RAGE', 'MODE']) { const s = document.createElement('span'); s.textContent = word; s.dataset.text = word; title.append(s); }
    document.body.append(title);
  }

  // Streaks: each a thin wedge that runs in from its own side, again and again, faster and faster.
  function gather(f, p) {
    const u = f.t / f.marks.burst, a = streakGeo.p;
    streaks.visible = u > 0.05 && u < 1;
    if (!streaks.visible) return;
    for (let i = 0; i < STREAKS; i++) {
      const run = frac(chance(i) + u * u * 4.5), turn = chance(i + 50) * Math.PI * 2 + run * 1.2, rise = (chance(i + 90) - 0.25) * 1.5;
      const far = (1 - run) ** 1.6 * 7, tail = far + 0.5 + 1.8 * (1 - run) * u, wide = 0.05 * (1 - run) + 0.012;
      const dx = Math.cos(turn), dz = Math.sin(turn), y = p.pos.y + CHEST, o = i * 9;
      const shown = u * STREAKS * 1.6 > i ? 1 : 0;   // more of them as it goes on
      a[o] = p.pos.x + dx * far * shown; a[o + 1] = y + rise * far * 0.5 * shown; a[o + 2] = p.pos.z + dz * far * shown;
      a[o + 3] = p.pos.x + (dx * tail - dz * wide) * shown; a[o + 4] = y + (rise * tail * 0.5 + wide) * shown; a[o + 5] = p.pos.z + (dz * tail + dx * wide) * shown;
      a[o + 6] = p.pos.x + (dx * tail + dz * wide) * shown; a[o + 7] = y + (rise * tail * 0.5 - wide) * shown; a[o + 8] = p.pos.z + (dz * tail - dx * wide) * shown;
    }
    streakGeo.at.needsUpdate = true;
  }

  // The star: spikes round her that shoot out and thin away, always flat to the camera.
  function drawStar(p, camera) {
    const u = since / STAR_TIME;
    star.visible = u < 1;
    if (!star.visible) return;
    const a = starGeo.p, out = 1 - (1 - u) ** 4;
    for (let i = 0; i < SPIKES; i++) {
      const turn = ((i + 0.6 * chance(i + 7)) / SPIKES) * Math.PI * 2, long = (3.4 + 4.6 * chance(i + 20)) * out, from = long * u * 0.9, half = 0.17 * (1 - u);
      const o = i * 9;
      a[o] = Math.cos(turn) * long; a[o + 1] = Math.sin(turn) * long; a[o + 2] = 0;
      a[o + 3] = Math.cos(turn - half) * from + Math.cos(turn - half) * 0.4; a[o + 4] = Math.sin(turn - half) * from + Math.sin(turn - half) * 0.4; a[o + 5] = 0;
      a[o + 6] = Math.cos(turn + half) * from + Math.cos(turn + half) * 0.4; a[o + 7] = Math.sin(turn + half) * from + Math.sin(turn + half) * 0.4; a[o + 8] = 0;
    }
    starGeo.at.needsUpdate = true;
    star.position.set(p.pos.x, p.pos.y + CHEST, p.pos.z);
    star.quaternion.copy(camera.quaternion);
    star.position.addScaledVector(at.subVectors(star.position, camera.position).normalize(), 0.8);   // behind her
    star.material.opacity = 1 - u * u;
  }

  function drawPillar(f) {
    const u = since / PILLAR_TIME, on = u < 1;
    outer.visible = inner.visible = on;
    if (!on) return;
    const wide = (0.4 + 2.2 * (1 - (1 - Math.min(1, u * 6)) ** 3)) * (1 - u) ** 0.7;
    outer.position.set(f.x, f.y, f.z); inner.position.copy(outer.position);
    outer.scale.set(wide, 70, wide); inner.scale.set(wide * 0.5, 70, wide * 0.5);
    outer.material.opacity = 0.42 * (1 - u); inner.material.opacity = 0.5 * (1 - u) ** 2;
  }

  function drawWaves(f) {
    WAVES.forEach(([from, radius, , time], i) => {
      const u = (since - from) / time, mesh = waves[i];
      mesh.visible = u > 0 && u < 1;
      if (!mesh.visible) return;
      const s = 0.4 + radius * (1 - (1 - u) ** 3);
      mesh.scale.set(s, 1, s);
      mesh.position.set(f.x, 0.08 + i * 0.01, f.z);
      mesh.material.opacity = 0.95 * (1 - u * u);
    });
  }

  function hide() {
    since = -1;
    for (const m of [streaks, star, outer, inner, ...waves]) m.visible = false;
  }
  const floor = { x: 0, y: 0, z: 0 };   // where the burst was

  return {
    handle(events, world) {
      for (const e of events) {
        if (e.type === 'rageGather') shared.epic.veil(0x26041c, 0.66, e.duration, { rise: 0.8, fall: 0.03 });
        if (e.type !== 'rageBurst') continue;
        const f = world.motif?.data?.finish;
        since = 0;
        const epic = shared.epic, chest = { x: e.pos.x, y: e.pos.y + CHEST, z: e.pos.z }, low = { x: e.pos.x, y: f ? f.floor : e.pos.y, z: e.pos.z };
        epic.lines(WHITE, 0.9, 0.8, chest);
        epic.shell(chest, WHITE, 12, 0.6); epic.shell(chest, PINK, 24, 1.1);
        epic.spikes(low, 5.5, 44, 3.2);
        for (let i = 0; i < 9; i++) { const turn = (i / 9) * Math.PI * 2, r = 4 + 5 * Math.random(); epic.bolt(chest, { x: low.x + Math.cos(turn) * r, y: low.y, z: low.z + Math.sin(turn) * r }, PINK, 0.2, 0.35 + 0.07 * i); }
        floor.x = e.pos.x; floor.y = f ? f.floor : e.pos.y; floor.z = e.pos.z;
        for (let i = 0; i < 40; i++) {
          const turn = Math.random() * Math.PI * 2, v = 5 + Math.random() * 9;
          shared.spark(e.pos.x, e.pos.y + CHEST, e.pos.z, Math.cos(turn) * v, 2 + Math.random() * 7, Math.sin(turn) * v, 0.5 + Math.random() * 0.5, i % 3 ? PINK : WHITE);
          if (i % 2) shared.dust(floor.x + Math.cos(turn), floor.y + 0.1, floor.z + Math.sin(turn), Math.cos(turn) * v * 0.9, 0.8 + Math.random(), Math.sin(turn) * v * 0.9, 0.8, 0xd8d0c4);
        }
        if (title) { title.classList.remove('is-on'); void title.offsetWidth; title.classList.add('is-on'); }
      }
    },
    update(dt, world, camera) {
      const f = world.motif?.data?.finish, film = f && f.kind === 'rage' ? f : null;
      if (film && f.t < f.marks.burst) {
        gather(f, world.player);
        const u = f.t / f.marks.burst, p = world.player.pos;
        // It crackles on her, more and more. Not in the first shot: that one is too close to her.
        if (u > 0.55 && Math.random() < dt * 24 * u * u) {
          const turn = Math.random() * Math.PI * 2, r = 2.5 + 2 * Math.random();
          shared.epic.bolt({ x: p.x + Math.cos(turn) * r, y: f.floor, z: p.z + Math.sin(turn) * r }, { x: p.x, y: p.y + CHEST, z: p.z }, PINK, 0.09, 0.2);
        }
      } else streaks.visible = false;
      if (since < 0) return;
      since += dt;
      drawStar(world.player, camera);
      drawPillar(floor);
      drawWaves(floor);
      if (since > PILLAR_TIME) hide();
    },
    reset() { hide(); if (title) title.classList.remove('is-on'); }
  };
}

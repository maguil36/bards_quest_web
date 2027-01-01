// crescendoFx.js: Discordant Crescendo's look. Seven shards orbit her, one per weapon, in that weapon's colour, and
// light up as each weapon is done. As Rage Mode is unlocked they spiral into her and burst out again (the rest of that is
// rageFx.js). In Rage Mode she burns: two rings of flame, embers rising off her and lightning jumping from her body, and her
// rig switches to the rage form (rig.setForm, reached through actors). While it runs, purple lightning falls out of the sky
// onto the board round her, faster as her weapons are done; not while its film runs. Two draw calls, both pooled: the
// shards and the aura. Nothing is allocated per frame. Everything hides when the motif ends, and reset() clears it.
// `shared`: the pools of effects.js, with `epic` (epic.js).
import * as THREE from '../vendor/three.module.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { groundAt } from '../sim/ground.js';

const SHARDS = 7;
const SHARD_ORBIT = 1.1;     // m from her centre
const TONGUES = 34;          // flame tongues in the aura: every other one in the inner ring
const BOLT_GAP = 0.32;       // s between two bolts off her in Rage Mode, about
const UNLIT = 0.3;           // brightness of a shard whose weapon is not done yet
const FIRST_STRIKE = 0.4;    // s from the start to the first bolt that falls
const STRIKE_GAP = [0.8, 0.35], STRIKE_FAST = 0.22;   // s between two falling bolts: from none done to all done; when armed or in Rage Mode
const STRIKE_NEAR = 6, STRIKE_FAR = 34;   // m from her where a bolt lands
const STRIKE_SEEN = 0.8, STRIKE_CONE = 0.75;   // this share of the bolts falls in front of the camera, this far (rad) to either side of its middle
const PURPLE = 0x9a3dff, LILAC = 0xe6ccff;
const STRIKE_GLOW = 0xa020ff, STRIKE_CORE = 0xcf8cff;   // a falling bolt is purple through and through
const wild = (n) => (Math.random() - 0.5) * 2 * n;
// One colour per weapon, in WEAPON_ORDER. Saturated, so they read on the gold and blue floor.
const COLOUR = {
  whip: [0.88, 0.08, 0.24], polearm: [0.54, 0.3, 1], dualKnife: [0, 0.72, 0.58], rpg: [1, 0.42, 0.1],
  bow: [0.24, 0.79, 0.26], ballAndChain: [0.76, 0.09, 0.36], axe: [0.42, 0.18, 0]
};
const tint = new THREE.Color();
const MAGENTA = [1, 0.1, 0.75];
const GOLD_PINK = [1, 0.6, 0.85];

// A tetrahedron, elongated along its height. Four faces, twelve vertices, no index.
const TETRA = [[0, 0.9, 0], [0.45, -0.45, 0.45], [-0.45, -0.45, 0.45], [0, -0.45, -0.6]];
const FACES = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]];
const SHARD_BASE = new Float32Array(12 * 3);
{
  let k = 0;
  for (const f of FACES) for (const i of f) { SHARD_BASE[k++] = TETRA[i][0]; SHARD_BASE[k++] = TETRA[i][1]; SHARD_BASE[k++] = TETRA[i][2]; }
}

function setRigForm(actors, form) {
  const vis = actors && actors.visual ? actors.visual('player') : null;
  const rig = vis && vis.rig;
  if (rig && rig.setForm) rig.setForm(form);
}

export function createCrescendoFx(scene, shared) {
  const epic = shared && shared.epic;
  const group = new THREE.Group();
  group.name = 'crescendo';
  group.visible = false;
  scene.add(group);
  let clock = 0, turned = 0, nextBolt = 0;   // turned: how far round her the shards have gone
  let nextStrike = FIRST_STRIKE;             // s until the next bolt falls on the board
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ahead = new THREE.Vector3();         // which way the camera looks
  const from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 }, at = { x: 0, y: 0, z: 0 };   // scratch: epic.js copies them

  // Shards: 7 tetrahedra, one mesh.
  const shardPos = new Float32Array(SHARDS * 12 * 3), shardCol = new Float32Array(SHARDS * 12 * 3);
  const shardGeo = new THREE.BufferGeometry();
  const shardPosAttr = new THREE.BufferAttribute(shardPos, 3);
  const shardColAttr = new THREE.BufferAttribute(shardCol, 3);
  shardPosAttr.setUsage(THREE.DynamicDrawUsage);
  shardColAttr.setUsage(THREE.DynamicDrawUsage);
  shardGeo.setAttribute('position', shardPosAttr);
  shardGeo.setAttribute('color', shardColAttr);
  const shards = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  shards.frustumCulled = false;
  group.add(shards);
  const lit = new Uint8Array(SHARDS);
  const litAt = new Float64Array(SHARDS);

  // Aura: flame tongues, one triangle each, one mesh. Hidden outside Rage Mode.
  const auraPos = new Float32Array(TONGUES * 3 * 3), auraCol = new Float32Array(TONGUES * 3 * 3);
  const auraGeo = new THREE.BufferGeometry();
  const auraPosAttr = new THREE.BufferAttribute(auraPos, 3);
  const auraColAttr = new THREE.BufferAttribute(auraCol, 3);
  auraPosAttr.setUsage(THREE.DynamicDrawUsage);
  auraColAttr.setUsage(THREE.DynamicDrawUsage);
  auraGeo.setAttribute('position', auraPosAttr);
  auraGeo.setAttribute('color', auraColAttr);
  const aura = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
  }));
  aura.frustumCulled = false;
  aura.visible = false;
  group.add(aura);

  function hide() {
    group.visible = false;
    lit.fill(0);
  }

  // How far from her they circle: into her while she gathers, flung wide by the burst, and slowly back.
  function orbit(f) {
    if (!f) return SHARD_ORBIT;
    const { burst } = f.marks, u = f.t / burst;
    if (u < 1) return SHARD_ORBIT * (1 + 0.8 * Math.sin(Math.min(1, u * 2) * Math.PI / 2)) * (1 - u * u * u) + 0.02;
    return SHARD_ORBIT + 5 * Math.sin(Math.min(1, (f.t - burst) / 0.35) * Math.PI / 2) * Math.max(0, 1 - (f.t - burst) / (f.dur - burst));
  }

  function writeShards(world, done, dt) {
    const cx = world.player.pos.x, cz = world.player.pos.z, f = world.motif.film ? world.motif.data.finish : null;
    const far = orbit(f);
    turned += dt * (f && f.t < f.marks.burst ? 1.5 + 14 * (f.t / f.marks.burst) ** 2 : 0.9);
    for (let i = 0; i < SHARDS; i++) {
      const id = WEAPON_ORDER[i];
      const isDone = done.includes(id);
      if (isDone && !lit[i]) {
        lit[i] = 1; litAt[i] = clock;
        // A weapon done: its shard strikes the floor in its colour.
        if (epic) { const hex = tint.setRGB(...COLOUR[id]).getHex(); epic.pillar(world.player.pos, hex, 1.1, 30, 0.6); epic.wave(world.player.pos, hex, 8, 0.5); epic.shell({ x: cx, y: world.player.pos.y + 1, z: cz }, hex, 3.5, 0.4); }
      }
      if (!isDone) lit[i] = 0;
      const ang = turned + (i * Math.PI * 2) / SHARDS;
      const px = cx + Math.cos(ang) * far;
      const py = world.player.pos.y + 1.25 + 0.25 * Math.sin(clock * 1.7 + i);
      const pz = cz + Math.sin(ang) * far;
      const yaw = clock * 2 + i;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const flash = lit[i] ? Math.max(0, 1 - (clock - litAt[i]) / 0.7) : 0;
      const c = COLOUR[id];
      const k = isDone ? 1 + 0.6 * flash : UNLIT;
      const size = isDone ? 0.17 + 0.12 * flash : 0.11;
      const r = c[0] * k, g = c[1] * k, b = c[2] * k;
      for (let j = 0; j < 12; j++) {
        const bx = SHARD_BASE[j * 3] * size, by = SHARD_BASE[j * 3 + 1] * size * 1.6, bz = SHARD_BASE[j * 3 + 2] * size;
        const shade = 1 - 0.18 * ((j / 3) | 0);   // each face a little darker, so it reads as a solid gem
        const o = (i * 12 + j) * 3;
        shardPos[o] = px + bx * cy + bz * sy;
        shardPos[o + 1] = py + by;
        shardPos[o + 2] = pz - bx * sy + bz * cy;
        shardCol[o] = r * shade; shardCol[o + 1] = g * shade; shardCol[o + 2] = b * shade;
      }
    }
    shardPosAttr.needsUpdate = true;
    shardColAttr.needsUpdate = true;
  }

  // Embers off her, and now and then a bolt from her body to the floor.
  function burn(world, dt) {
    const p = world.player.pos;
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      shared.spark(p.x + Math.cos(a) * 0.7, p.y + Math.random() * 1.6, p.z + Math.sin(a) * 0.7, Math.cos(a) * 1.5, 5 + Math.random() * 6, Math.sin(a) * 1.5, 0.5 + Math.random() * 0.5, i ? PURPLE : 0xffb13a);
    }
    nextBolt -= dt;
    if (nextBolt > 0 || world.motif.film || still) return;
    nextBolt = BOLT_GAP * (0.5 + Math.random());
    const a = Math.random() * Math.PI * 2, r = 1.6 + Math.random() * 1.6;
    epic.bolt({ x: p.x, y: p.y + 1.2, z: p.z }, { x: p.x + Math.cos(a) * r, y: p.y, z: p.z + Math.sin(a) * r }, PURPLE, 0.07, 0.24);
  }

  // A bolt out of the sky onto the board, at a random angle round her; its flash, a star, splinters and sparks where it lands.
  function strike(world, camera) {
    const p = world.player.pos;
    let a = Math.random() * Math.PI * 2;
    if (camera && Math.random() < STRIKE_SEEN) { camera.getWorldDirection(ahead); a = Math.atan2(ahead.z, ahead.x) + wild(STRIKE_CONE); }
    const d = STRIKE_NEAR + (STRIKE_FAR - STRIKE_NEAR) * Math.random();
    const edge = TUNING.arena.half - 2, x = Math.max(-edge, Math.min(edge, p.x + Math.cos(a) * d)), z = Math.max(-edge, Math.min(edge, p.z + Math.sin(a) * d));
    const y = groundAt(world, x, z);
    from.x = x + wild(5); from.y = y + 30; from.z = z + wild(5);
    to.x = x; to.y = y; to.z = z;
    epic.bolt(from, to, STRIKE_GLOW, 0.4, 0.5, STRIKE_CORE);
    at.x = x; at.y = y + 0.3; at.z = z;
    shared.star(at, LILAC, 1.6, { time: 0.18 });
    at.y = y; epic.spikes(at, 1.1, 5, 1.1);
    for (let i = 0; i < 10; i++) shared.spark(x, y + 0.2, z, wild(5), 3 + Math.random() * 6, wild(5), 0.5, i % 2 ? LILAC : PURPLE);
  }

  // The wait for the next: shorter as her weapons get done, and much shorter when armed or in Rage Mode.
  function gap(world, m) {
    const done = m.data.done ? m.data.done.length : 0;
    const base = world.player.rageMode || m.armed ? STRIKE_FAST : STRIKE_GAP[0] + (STRIKE_GAP[1] - STRIKE_GAP[0]) * (done / WEAPON_ORDER.length);
    return base * (0.6 + 0.8 * Math.random());
  }

  function writeAura(world) {
    const cx = world.player.pos.x, cz = world.player.pos.z, fy = world.player.pos.y;
    for (let k = 0; k < TONGUES; k++) {
      const inner = k % 2, a = (k / TONGUES) * Math.PI * 2 + clock * (inner ? -1.1 : 0.7), r = inner ? 0.5 : 0.85, wide = inner ? 0.13 : 0.12;
      const flick = 0.5 + 0.5 * Math.sin(clock * (11 + (k % 5)) + k * 1.7);
      const h = fy + (inner ? 0.9 : 0.4) + (inner ? 1.5 : 1.0) * flick, bend = a + 0.35 * Math.sin(clock * 6 + k);
      const o = k * 9;
      auraPos[o] = cx + Math.cos(a - wide) * r; auraPos[o + 1] = fy + 0.05; auraPos[o + 2] = cz + Math.sin(a - wide) * r;
      auraPos[o + 3] = cx + Math.cos(a + wide) * r; auraPos[o + 4] = fy + 0.05; auraPos[o + 5] = cz + Math.sin(a + wide) * r;
      auraPos[o + 6] = cx + Math.cos(bend) * r * (0.75 + 0.3 * flick); auraPos[o + 7] = h; auraPos[o + 8] = cz + Math.sin(bend) * r * (0.75 + 0.3 * flick);
      auraCol[o] = MAGENTA[0]; auraCol[o + 1] = MAGENTA[1]; auraCol[o + 2] = MAGENTA[2];
      auraCol[o + 3] = MAGENTA[0]; auraCol[o + 4] = MAGENTA[1]; auraCol[o + 5] = MAGENTA[2];
      auraCol[o + 6] = GOLD_PINK[0]; auraCol[o + 7] = GOLD_PINK[1]; auraCol[o + 8] = GOLD_PINK[2];
    }
    auraPosAttr.needsUpdate = true;
    auraColAttr.needsUpdate = true;
  }

  // Called once per rendered frame. Shows the effect only while Discordant Crescendo runs.
  function update(dt, world, actors, camera) {
    const m = world.motif;
    const on = !!m && m.id === 'discordant-crescendo';
    if (!on) {
      setRigForm(actors, 'normal');
      if (group.visible) hide();
      nextStrike = FIRST_STRIKE;   // the first bolt falls a moment after the next start
      return;
    }
    const rage = !!world.player.rageMode;
    setRigForm(actors, rage ? 'rage' : 'normal');
    group.visible = true;
    clock += dt;
    writeShards(world, m.data.done || [], dt);
    if (epic && !still && !m.film) {
      nextStrike -= dt;
      if (nextStrike <= 0) { strike(world, camera); nextStrike = gap(world, m); }
    }
    aura.visible = rage;
    if (rage) { writeAura(world); if (epic) burn(world, dt); }
  }

  function reset() {
    hide();
    clock = 0;
    turned = nextBolt = 0;
    nextStrike = FIRST_STRIKE;
  }

  return { update, reset };
}

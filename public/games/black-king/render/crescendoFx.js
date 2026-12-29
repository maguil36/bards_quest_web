// crescendoFx.js: Discordant Crescendo's look. Seven shards orbit her, one per weapon, in that weapon's colour, and
// light up as each weapon is done. In Rage Mode she has a magenta flame aura and a burst at its start, and her rig
// switches to the rage form (rig.setForm, reached through actors). Three draw calls, all pooled: the shards, the
// aura and the burst. Nothing is allocated per frame. Everything hides when the motif ends, and reset() clears it.
import * as THREE from '../vendor/three.module.js';
import { WEAPON_ORDER } from '../data/weapons.js';

const SHARDS = 7;
const SHARD_ORBIT = 1.1;     // m from her centre
const TONGUES = 12;          // flame tongues in the aura
const BURST_TIME = 0.6;      // s the burst lasts
const UNLIT = 0.3;           // brightness of a shard whose weapon is not done yet
// One colour per weapon, in WEAPON_ORDER. Saturated, so they read on the gold and blue floor.
const COLOUR = {
  whip: [0.88, 0.08, 0.24], polearm: [0.54, 0.3, 1], dualKnife: [0, 0.72, 0.58], rpg: [1, 0.42, 0.1],
  bow: [0.24, 0.79, 0.26], ballAndChain: [0.76, 0.09, 0.36], axe: [0.42, 0.18, 0]
};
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

export function createCrescendoFx(scene) {
  const group = new THREE.Group();
  group.name = 'crescendo';
  group.visible = false;
  scene.add(group);
  let clock = 0;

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
    vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide
  }));
  aura.frustumCulled = false;
  aura.visible = false;
  group.add(aura);

  // Burst: a flat ring at her feet that grows and fades, once at the start of Rage Mode.
  const burstGeo = new THREE.RingGeometry(0.8, 1, 36);
  burstGeo.rotateX(-Math.PI / 2);
  const burstMat = new THREE.MeshBasicMaterial({
    color: 0xff2fb0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
  });
  const burst = new THREE.Mesh(burstGeo, burstMat);
  burst.visible = false;
  burst.frustumCulled = false;
  group.add(burst);
  let burstAt = -1;

  function hide() {
    group.visible = false;
    lit.fill(0);
    burstAt = -1;
  }

  function writeShards(world, done) {
    const cx = world.player.pos.x, cz = world.player.pos.z;
    for (let i = 0; i < SHARDS; i++) {
      const id = WEAPON_ORDER[i];
      const isDone = done.includes(id);
      if (isDone && !lit[i]) { lit[i] = 1; litAt[i] = clock; }
      if (!isDone) lit[i] = 0;
      const ang = clock * 0.9 + (i * Math.PI * 2) / SHARDS;
      const px = cx + Math.cos(ang) * SHARD_ORBIT;
      const py = world.player.pos.y + 1.25 + 0.25 * Math.sin(clock * 1.7 + i);
      const pz = cz + Math.sin(ang) * SHARD_ORBIT;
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

  function writeAura(world) {
    const cx = world.player.pos.x, cz = world.player.pos.z, fy = world.player.pos.y;
    for (let k = 0; k < TONGUES; k++) {
      const a = (k / TONGUES) * Math.PI * 2;
      const flick = 0.5 + 0.5 * Math.sin(clock * 9 + k * 1.7);
      const h = fy + 0.9 + 1.2 * flick;
      const o = k * 9;
      const lx = cx + Math.cos(a - 0.14) * 0.75, lz = cz + Math.sin(a - 0.14) * 0.75;
      const rx = cx + Math.cos(a + 0.14) * 0.75, rz = cz + Math.sin(a + 0.14) * 0.75;
      auraPos[o] = lx; auraPos[o + 1] = fy + 0.1; auraPos[o + 2] = lz;
      auraPos[o + 3] = rx; auraPos[o + 4] = fy + 0.1; auraPos[o + 5] = rz;
      auraPos[o + 6] = cx + Math.cos(a) * (0.7 + 0.1 * flick); auraPos[o + 7] = h; auraPos[o + 8] = cz + Math.sin(a) * (0.7 + 0.1 * flick);
      auraCol[o] = MAGENTA[0]; auraCol[o + 1] = MAGENTA[1]; auraCol[o + 2] = MAGENTA[2];
      auraCol[o + 3] = MAGENTA[0]; auraCol[o + 4] = MAGENTA[1]; auraCol[o + 5] = MAGENTA[2];
      auraCol[o + 6] = GOLD_PINK[0]; auraCol[o + 7] = GOLD_PINK[1]; auraCol[o + 8] = GOLD_PINK[2];
    }
    auraPosAttr.needsUpdate = true;
    auraColAttr.needsUpdate = true;
  }

  function writeBurst(world) {
    const t = (clock - burstAt) / BURST_TIME;
    if (t < 0 || t >= 1) { burst.visible = false; return; }
    burst.visible = true;
    burst.position.set(world.player.pos.x, world.player.pos.y + 0.05, world.player.pos.z);
    burst.scale.setScalar(0.5 + 4 * t);
    burstMat.opacity = 0.9 * (1 - t);
  }

  // Called once per rendered frame. Shows the effect only while Discordant Crescendo runs.
  function update(dt, world, actors) {
    const m = world.motif;
    const on = !!m && m.id === 'discordant-crescendo';
    if (!on) {
      setRigForm(actors, 'normal');
      if (group.visible) hide();
      return;
    }
    const rage = !!m.ending;
    setRigForm(actors, rage ? 'rage' : 'normal');
    group.visible = true;
    clock += dt;
    writeShards(world, m.data.done || []);
    aura.visible = rage;
    if (rage) {
      if (burstAt < 0) burstAt = clock;
      writeAura(world);
    }
    writeBurst(world);
  }

  function reset() {
    hide();
    clock = 0;
  }

  return { update, reset };
}

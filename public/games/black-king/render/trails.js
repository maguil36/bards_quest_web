// trails.js: slash arcs coloured per weapon, plus the shared up/facing orientation helper.
// An arc is a flat crescent around the player, drawn for the length of the swing.
import * as THREE from '../vendor/three.module.js';
import { WEAPON_VISUALS, EFFECTS } from '../data/visuals.js';
import { WEAPONS } from '../data/weapons.js';

const Y = new THREE.Vector3(0, 1, 0);
const tmpM = new THREE.Matrix4();
const tmpX = new THREE.Vector3();
const tmpZ = new THREE.Vector3();
const tmpU = new THREE.Vector3();

// Sets `out` to the rotation with local Y = up and local Z = facing projected on the up plane. Returns false if facing is parallel to up.
export function orientQuat(out, up, facing) {
  tmpU.set(up.x, up.y, up.z).normalize();
  tmpZ.set(facing.x, facing.y, facing.z);
  tmpZ.addScaledVector(tmpU, -tmpZ.dot(tmpU));
  if (tmpZ.lengthSq() < 1e-6) return false;
  tmpZ.normalize();
  tmpX.crossVectors(tmpU, tmpZ).normalize();
  tmpM.makeBasis(tmpX, tmpU, tmpZ);
  out.setFromRotationMatrix(tmpM);
  return true;
}

const geoCache = new Map();
// Tapered crescent in the XZ plane, facing +Z, spanning `deg` degrees. Radius 1 (scaled per swing).
// The tail is a point, the lead is thick. Vertex colour is a hued body (the material colour) with a bright leading edge,
// and alpha rises toward the lead, so the arc never reads as a flat slab.
function arcGeometry(deg) {
  const key = Math.round(deg);
  if (geoCache.has(key)) return geoCache.get(key);
  const seg = 18, half = (key * Math.PI) / 360;
  const pos = [], idx = [], col = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = -half + (2 * half * i) / seg;
    const thick = 0.34 * Math.pow(t, 1.4);
    const inner = 1 - thick;
    const sx = Math.sin(a), sz = Math.cos(a);
    pos.push(sx * inner, 0, sz * inner);
    pos.push(sx, 0, sz);
    const alpha = Math.pow(t, 1.3);
    // Inner edge: the hued body. Outer edge: brighter toward the lead, reaching white only at the tip.
    col.push(0.5 + 0.2 * t, 0.5 + 0.2 * t, 0.5 + 0.2 * t, alpha * 0.8);
    const lead = Math.pow(t, 4);
    col.push(0.6 + 1.6 * lead, 0.6 + 1.6 * lead, 0.6 + 1.6 * lead, alpha);
    if (i < seg) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  geoCache.set(key, g);
  return g;
}

function weaponMove(weapon, move) {
  return WEAPONS[weapon] && WEAPONS[weapon].moves && WEAPONS[weapon].moves[move];
}

export function createTrails(scene) {
  const pool = [];
  for (let i = 0; i < EFFECTS.arcPool; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(arcGeometry(120), mat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    pool.push({ mesh, t: 0, dur: 0, radius: 1, active: false, age: 0 });
  }
  const q = new THREE.Quaternion();
  const sweep = new THREE.Quaternion();
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.3); // the arc leans out of the horizontal

  function spawn(e, player) {
    // Oldest entry if the pool is full.
    let slot = pool.find((s) => !s.active) || pool.reduce((a, b) => (a.age > b.age ? a : b));
    const vis = WEAPON_VISUALS[e.weapon] || WEAPON_VISUALS.axe;
    const move = weaponMove(e.weapon, e.move);
    const reach = move && move.reach ? move.reach : vis.radius;
    const arc = move && move.arc ? move.arc : vis.arc;
    slot.mesh.geometry = arcGeometry(arc);
    slot.mesh.material.color.setHex(vis.color);
    slot.mesh.material.opacity = 0.85;
    slot.mesh.scale.set(reach, 1, reach);
    slot.mesh.visible = false;
    // The arc shows only while the weapon can connect, plus a short fade.
    const total = move ? move.startup + move.active + move.recovery : 1;
    const rate = (e.duration || 0.3) / total;
    slot.t = move ? -move.startup * rate : 0;
    slot.dur = (move ? move.active * rate : 0.1) + EFFECTS.arcFade;
    slot.radius = reach;
    slot.active = true;
    slot.age = 0;
    slot.yaw = 0;
    slot.owner = player;
    slot.ownerPos = { x: 0, y: 0, z: 0 };
  }

  return {
    handle(events, world) {
      for (const e of events) {
        if (e.type === 'swing') spawn(e, world.player);
      }
    },
    update(dt, world) {
      for (const s of pool) {
        s.age += dt;
        if (!s.active) continue;
        s.t += dt;
        if (s.t < 0) continue;
        s.mesh.visible = true;
        const k = s.t / s.dur;
        if (k >= 1) {
          s.active = false;
          s.mesh.visible = false;
          continue;
        }
        const p = world.player;
        const up = p.up;
        s.mesh.position.set(p.pos.x, p.pos.y, p.pos.z).addScaledVector(tmpU.set(up.x, up.y, up.z), 0.9);
        if (orientQuat(q, up, p.facing)) {
          // The crescent sweeps across during its life.
          sweep.setFromAxisAngle(Y, (k - 0.5) * 1.2);
          s.mesh.quaternion.copy(q).multiply(tilt).multiply(sweep);
        }
        s.mesh.material.opacity = 0.85 * (1 - k * k);
        const grow = 1 + k * 0.12;
        s.mesh.scale.set(s.radius * grow, 1, s.radius * grow);
      }
    }
  };
}

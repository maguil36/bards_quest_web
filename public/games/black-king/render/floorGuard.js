// floorGuard.js: keeps the point of a held weapon above the floor. Clips do this on their own keys, but the blend from
// one clip into the next can cut the corner through the ground. The weapon tips up in the hand by just enough.
import * as THREE from '../vendor/three.module.js';

// Metres from the grip to the far end. Weapons not listed are short, or soft.
const TIP = { polearm: 2.8, axe: 0.95, dualKnife: 0.66, rpg: 0.97, pawnSword: 0.85, club: 1.7, staff: 1.8 };
const CLEAR = 0.03;   // m the point stays above the floor
const STEEP = 0.35;   // when the weapon points almost straight down, it leans the way it last leaned

const dir = new THREE.Vector3(), at = new THREE.Vector3(), flat = new THREE.Vector3(), to = new THREE.Vector3();
const turn = new THREE.Quaternion(), par = new THREE.Quaternion();

function guardBone(b, len, up, floorAt) {
  const mem = b.userData.guard || (b.userData.guard = { rest: b.quaternion.clone(), flat: new THREE.Vector3() });
  b.quaternion.copy(mem.rest);
  b.updateWorldMatrix(true, false);
  const e = b.matrixWorld.elements;
  dir.set(e[0], e[1], e[2]).normalize();
  at.set(e[12], e[13], e[14]);
  const rise = dir.dot(up), h = at.dot(up) - floorAt;
  flat.copy(dir).addScaledVector(up, -rise);
  const lean = flat.length();
  if (h + rise * len >= CLEAR) { if (lean > STEEP) mem.flat.copy(flat).divideScalar(lean); return; }
  if (lean < STEEP) flat.addScaledVector(mem.flat, STEEP - lean);
  if (flat.lengthSq() < 1e-6) return;
  const y = Math.min(1, Math.max(-1, (CLEAR - h) / len));
  to.copy(flat).normalize().multiplyScalar(Math.sqrt(1 - y * y)).addScaledVector(up, y);
  turn.setFromUnitVectors(dir, to);
  b.parent.getWorldQuaternion(par);
  b.quaternion.copy(par).invert().multiply(turn).multiply(par).multiply(mem.rest);
}

// rig: a posed rig. up: the actor's up. floorAt: how far along `up` the floor is, or null when there is none below.
export function keepOffFloor(rig, up, floorAt) {
  const len = TIP[rig.weaponId];
  for (const side of ['R', 'L']) {
    const b = rig.bones[`weapon.${side}`];
    if (!b || (side === 'L' && rig.weaponId !== 'dualKnife')) continue;
    if (len && floorAt !== null) guardBone(b, len, up, floorAt);
    else if (b.userData.guard) b.quaternion.copy(b.userData.guard.rest);
  }
}

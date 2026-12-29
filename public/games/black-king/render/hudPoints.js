// hudPoints.js: where a thing in the world lies on the HUD, in HUD pixels. For the vials over the heads and the HUD's markers.
import * as THREE from '../vendor/three.module.js';
import { TUNING } from '../data/tuning.js';

const HEAD = 0.87;        // height of the head bone over the feet, as a share of the body's height
const NEAR_ENEMY = 1.5;   // m: a point this close to an enemy means that enemy
const MARK_UP = 1.1;      // m a marker sits above the point it is for
// m over the head bone and the head itself: a pawn's plume or crown, a rook's battlements, a bishop's tip.
export const HATS = { rook: 0.17, bishop: 0.03, other: 0.38, hero: 0.02 };

export function createHudPoints(view, actors) {
  const at = new THREE.Vector3(), bonePos = new THREE.Vector3();
  const heads = new WeakMap();   // entity -> its head's smoothed offset from its feet

  // A world point (in `v`, overwritten) to pixels. visible: false when it is off the screen.
  function toHud(v) {
    v.project(view.camera);
    const { width: w, height: h } = view.size;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: v.z < 1 && Math.abs(v.x) <= 1.2 && Math.abs(v.y) <= 1.2 };
  }

  return {
    // A marker over a point, above the enemy that stands there if there is one.
    marker(world, pos) {
      let best = null, bestD = NEAR_ENEMY * NEAR_ENEMY;
      for (const e of world.enemies) {
        const d = (e.pos.x - pos.x) ** 2 + (e.pos.y - pos.y) ** 2 + (e.pos.z - pos.z) ** 2;
        if (d < bestD) { bestD = d; best = e; }
      }
      at.set(pos.x, pos.y, pos.z);
      if (best) at.addScaledVector(best.up, MARK_UP); else at.y += MARK_UP;
      return toHud(at);
    },
    // The top of an entity's drawn head. The head's height over the body is smoothed, so a vial there follows a crouch but not
    // every step. `foot`: the y of its feet, to tell whether the other vial lies over the body.
    head(world, ent, dt) {
      const hero = ent === world.player, height = hero ? TUNING.player.height : ent.height;
      const vis = actors.visual(hero ? 'player' : ent.id), bone = vis?.rig?.bones?.head;
      const feet = vis ? vis.root.position : ent.pos;
      let off = heads.get(ent);
      if (!off) heads.set(ent, off = new THREE.Vector3().copy(ent.up).multiplyScalar(height * HEAD));
      if (bone) off.lerp(bone.getWorldPosition(bonePos).sub(feet), Math.min(1, dt * 5));
      const hat = hero ? HATS.hero : HATS[ent.type] ?? HATS.other;
      const pt = toHud(at.copy(feet).add(off).addScaledVector(ent.up, height * 0.14 + hat));
      pt.foot = toHud(at.copy(feet)).y;
      return pt;
    }
  };
}

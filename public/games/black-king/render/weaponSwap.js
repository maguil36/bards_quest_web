// weaponSwap.js: the picture of a weapon swap. The old weapon is put away (its stow clip on her upper body), then the new
// one comes out (its draw clip). Anything that needs the new weapon at once cuts the swap: it is in her hand that frame.
// Only the picture changes here; the sim, its timing and her attacks are the same.
import * as THREE from '../vendor/three.module.js';
import { rageFactor } from '../sim/rage.js';
import { TUNING } from '../data/tuning.js';

const LINE_MIN = 0.08;     // share of a chain that is out while a weapon is put away
const GROW = 0.09;         // s for a weapon to reach full size after a cut
const AWAY = 0.16;         // s for a put-away weapon to shrink to nothing
const CUT_GROW = 0.3;      // size of the new weapon when a cut puts it in her hand during the stow
const DRAW_GROW = 0.15;    // size of the new weapon at the start of its draw
const AWAY_AT = new THREE.Vector3(0, 0.02, -0.16);   // where a put-away weapon goes, in the chest's space

const smooth = (k) => k * k * (3 - 2 * k);

// Takes a put-away piece off the scene and frees what it owns. Weapon geometry and materials are shared (render/rig.js), so
// those stay.
function disposeTree(obj) {
  obj.parent && obj.parent.remove(obj);
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && !o.material.userData.shared) o.material.dispose();
  });
}

export function createWeaponSwap({ clips }) {
  const clipOf = (name) => clips[name] || null;

  // Stops the overlay when it is still `clip`; another clip that took over is left alone.
  function releaseOver(vis, clip, fade) {
    if (vis.animator.overClip !== clip) return;
    vis.animator.stopOver(fade);
    vis.overUntil = 0;
  }

  // Her hand lets go of the weapon (it stays where it is, on her chest) and takes `next`, or nothing.
  function handOff(vis, next) {
    const rig = vis.rig;
    for (const mesh of rig.letGo(rig.bones.chest)) vis.putAway.push({ mesh, t: 0, from: mesh.position.clone(), size: mesh.scale.x });
    rig.setWeapon(next);
  }

  // A swap starts when she switches weapons: `from` is put away, then `to` is drawn.
  function start(vis, from, to) {
    const { rig, animator: anim, swap: sw } = vis;
    if (!rig || !rig.letGo || !anim || !clipOf(`${to}_draw`)) return;
    if (sw && sw.phase === 'stow') {
      // The old weapon is still in her hand: switching back to it keeps it.
      if (to === sw.from) { releaseOver(vis, sw.clip, 0.05); vis.swap = null; rig.line = 1; }
      else sw.to = to;
      return;
    }
    const stow = clipOf(`${from}_stow`);
    if (!stow) return;
    vis.swap = { from, to, phase: 'stow', t: 0, line0: rig.line, clip: stow };
    anim.playOver(stow, { hold: true, fade: 0.06, duration: stow.duration });
    vis.overUntil = Infinity;
  }

  // The swap goes on only while nothing else needs her hands.
  const runs = (vis, ent) => ent.state === 'free' && !vis.overrideName && ent.weapon === vis.swap.to
    && vis.animator.overClip === vis.swap.clip;

  // Ends a swap that cannot go on: the new weapon is in her hand now and grows in.
  function cut(vis, ent) {
    const sw = vis.swap;
    releaseOver(vis, sw.clip, 0.05);
    if (sw.phase === 'stow') { handOff(vis, ent.weapon); vis.rig.grown = CUT_GROW; }
    vis.rig.line = 1;
    vis.swap = null;
  }

  function finish(vis) {
    releaseOver(vis, vis.swap.clip, 0.1);
    vis.swap = null;
    vis.rig.grown = vis.rig.line = 1;
  }

  // One frame of the swap. Rage speeds it up: the overlay and the swap's clock run at the same rate.
  function advance(vis, ent, dt) {
    const sw = vis.swap, rig = vis.rig, anim = vis.animator;
    const rate = rageFactor(ent, TUNING.rage.swapSpeedMax);
    anim.setOverSpeed(rate);
    sw.t += dt * rate;
    const len = sw.clip.duration;
    if (sw.phase === 'stow') {
      rig.line = sw.line0 + (LINE_MIN - sw.line0) * Math.min(1, sw.t / len);
      if (sw.t < len) return;
      const draw = clipOf(`${sw.to}_draw`);
      handOff(vis, sw.to);
      for (const m of Object.values(rig.weaponMeshes)) m.position.x = -(draw.slide || 0);
      rig.grown = DRAW_GROW;
      sw.phase = 'draw'; sw.t = 0; sw.clip = draw;
      anim.playOver(draw, { hold: true, fade: 0.06, duration: draw.duration, speed: rate });
      vis.overUntil = Infinity;
      return;
    }
    if (sw.t >= len) return finish(vis);
    rig.line = LINE_MIN + (1 - LINE_MIN) * sw.t / len;
    rig.grown = DRAW_GROW + (1 - DRAW_GROW) * Math.min(1, sw.t / (0.45 * len));
  }

  function shrinkAway(vis, dt) {
    const list = vis.putAway;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt;
      const k = smooth(Math.min(1, p.t / AWAY));
      p.mesh.position.lerpVectors(p.from, AWAY_AT, k);
      p.mesh.scale.setScalar(Math.max(0.001, p.size * (1 - k)));
      if (k >= 1) { list.splice(i, 1); disposeTree(p.mesh); }
    }
  }

  // Once per frame, before the poser. Returns the weapon to show in her hand: the old one during a stow, else ent.weapon.
  function update(vis, ent, dt) {
    const rig = vis.rig;
    if (!rig) return ent.weapon;
    if (vis.swap && !runs(vis, ent)) cut(vis, ent);
    if (vis.swap) advance(vis, ent, dt);
    else { rig.line = 1; rig.grown = Math.min(1, rig.grown + dt / GROW); }
    shrinkAway(vis, dt);
    return vis.swap && vis.swap.phase === 'stow' ? vis.swap.from : ent.weapon;
  }

  // Everything back to rest at once (a pooled or reset visual).
  function drop(vis) {
    if (vis.swap) { releaseOver(vis, vis.swap.clip, 0); vis.overUntil = 0; vis.swap = null; }
    for (const p of vis.putAway) disposeTree(p.mesh);
    vis.putAway.length = 0;
    if (vis.rig) { vis.rig.grown = 1; vis.rig.line = 1; }
  }

  return { start, update, drop };
}

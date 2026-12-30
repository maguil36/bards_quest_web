// trails.js: swing ribbons that follow the held weapon (render/ribbon.js), plus the shared up/facing orientation helper.
// A ribbon samples two world points on the weapon each render frame while the attack is in contact, and lasts
// `life` seconds of world time (frozen in hit-stop and pause). Two ribbons: the right hand, and the left for the knives.
import * as THREE from '../vendor/three.module.js';
import { WEAPON_VISUALS, EFFECTS } from '../data/visuals.js';
import { HAND } from '../data/weapons.js';
import { createRibbon } from './ribbon.js';

const tmpM = new THREE.Matrix4();
const tmpX = new THREE.Vector3();
const tmpZ = new THREE.Vector3();
const tmpU = new THREE.Vector3();

// Sets `out` to the rotation with local Y = up and local Z = facing projected on the up plane.
// Returns false if facing is parallel to up.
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

const CONTACT_FROM = 0.72; // the animator plays contact over the last 28% of the start-up

// Local x extent of a weapon mesh (weapon space: grip at 0, long axis +X). Cached per geometry.
const bounds = new WeakMap();
function extent(mesh) {
  const g = mesh.geometry;
  if (!bounds.has(g)) { g.computeBoundingBox(); bounds.set(g, { min: g.boundingBox.min.x, max: g.boundingBox.max.x }); }
  return bounds.get(g);
}

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _d = new THREE.Vector3();
const _b = new THREE.Vector3(), _t = new THREE.Vector3();

// Writes the base and tip of one weapon (world space) into b and t. False when the rig has no such weapon.
function weaponPoints(rig, side, cfg, b, t, key = null) {
  if (cfg.style === 'limb') {   // from the middle of the forearm or shin to just past the fist or boot
    const kick = cfg.kicks.includes(key), from = rig.bones?.[`${kick ? 'shin' : 'foreArm'}.${side}`], to = rig.bones?.[`${kick ? 'foot' : 'hand'}.${side}`];
    if (!from || !to) return false;
    from.getWorldPosition(_p); to.getWorldPosition(_q);
    b.lerpVectors(_p, _q, 0.5); t.lerpVectors(_p, _q, 1.3);
    return true;
  }
  const bone = rig.bones && rig.bones[`weapon.${side}`];
  const mesh = rig.weaponMeshes && rig.weaponMeshes[side];
  if (!bone) return false;
  if (cfg.style === 'blade') {
    if (!mesh) return false;
    const e = extent(mesh);
    _p.set(e.min + (e.max - e.min) * cfg.base, 0, 0);
    _q.set(e.max, 0, 0);
    mesh.localToWorld(_p); mesh.localToWorld(_q);
    b.copy(_p); t.copy(_q);
    return true;
  }
  const rope = rig.rope;
  if (!rope || !rope.P) return false;
  const P = rope.P, n = rope.n;
  if (cfg.style === 'line') { // whip: from the middle of the lash to its end, thin
    const mid = n >> 1;
    _t.set(P[(n - 1) * 3], P[(n - 1) * 3 + 1], P[(n - 1) * 3 + 2]);
    _b.set(P[mid * 3], P[mid * 3 + 1], P[mid * 3 + 2]);
    b.lerpVectors(_b, _t, 0.5); t.copy(_t);
    return true;
  }
  // smear (ball and chain): a short fat stroke along the chain at the ball
  _t.set(P[(n - 1) * 3], P[(n - 1) * 3 + 1], P[(n - 1) * 3 + 2]);
  _b.set(P[(n - 3) * 3], P[(n - 3) * 3 + 1], P[(n - 3) * 3 + 2]);
  _d.subVectors(_t, _b);
  if (_d.lengthSq() < 1e-9) return false;
  _d.normalize().multiplyScalar(0.3);
  b.copy(_t).sub(_d); t.copy(_t).add(_d);
  return true;
}

export function createTrails(scene, actors = null) {
  let actorsRef = actors;
  // Each ribbon remembers its attack and style, so it keeps fading after the swing ends.
  const slots = [0, 1].map(() => ({ r: createRibbon(scene), cfg: null, owner: null }));
  const tmpB = new THREE.Vector3(), tmpT = new THREE.Vector3();

  function inContact(a) {
    if (a.phase === 'active') return true;
    return a.phase === 'startup' && a.time >= a.startup * CONTACT_FROM;
  }

  function rigOf() {
    const vis = actorsRef && actorsRef.visual('player');
    return vis && vis.rig ? vis.rig : null;
  }

  function redraw(world) {
    for (const s of slots) {
      if (!s.cfg) continue;
      const crack = !!s.cfg.ribbon.crack && s === slots[0];
      s.r.draw(world.time, {
        life: s.cfg.ribbon.life, hex: s.cfg.color, steps: EFFECTS.ribbonSteps,
        hot: s.cfg.ribbon.hot, taper: s.cfg.ribbon.taper, crack
      });
    }
  }

  return {
    attach(a) { actorsRef = a; },
    // The end of her weapon now (world space), or null when its trail has no such point.
    tip(world) {
      const rig = rigOf(), cfg = WEAPON_VISUALS[world.player.weapon];
      return rig && cfg && cfg.style && weaponPoints(rig, 'R', cfg, _b, _t) ? { x: _t.x, y: _t.y, z: _t.z } : null;
    },
    reset() {
      for (const s of slots) {
        s.r.clear();
        s.r.flashWhip(-1);
        s.cfg = null;
        s.owner = null;
      }
    },
    handle(events, world) {
      for (const e of events) {
        if (e.type === 'hit' && e.weapon === 'whip') slots[0].r.flashWhip(world.time + 0.12);
      }
    },
    update(dt, world) {
      const p = world.player;
      const film = world.motif?.data?.finish, span = film?.ribbon;   // an ending of Fury Fugue swings her weapon too
      const a = p && (p.attack || (span && film.t >= span[0] && film.t < span[1] ? film.swing : null));
      const cfg = a ? WEAPON_VISUALS[a.weapon] : null;
      const rig = rigOf();
      const hasRibbon = !!(cfg && cfg.ribbon);
      if (rig && rig.root && hasRibbon && world.hitstop <= 0 && inContact(a)) {
        // Frozen during hit-stop: nothing is sampled then, and time does not move in the sim either.
        rig.root.updateMatrixWorld(true);
        const count = a.weapon === 'dualKnife' || a.weapon === HAND ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const side = i === 0 ? 'R' : 'L';
          const slot = slots[i];
          if (!weaponPoints(rig, side, cfg.ribbon, tmpB, tmpT, a.key)) continue;
          if (slot.owner !== a) { slot.r.clear(); slot.owner = a; }
          slot.cfg = cfg;
          slot.r.push(world.time, tmpB, tmpT);
        }
      }
      redraw(world);
    }
  };
}

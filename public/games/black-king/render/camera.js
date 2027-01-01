// camera.js: third-person orbit camera. Orientation uses quaternions only; the frame rolls to the player's up.
// Input: camera.forward() for movement; camera.rotate(dx, dy) for look (radians); camera.handle(events) for shake.
import * as THREE from '../vendor/three.module.js';
import { CAMERA, SHAKE } from '../data/visuals.js';
import { TUNING } from '../data/tuning.js';
import { AIM_CAM } from '../data/ranged.js';
import { rushes } from '../sim/ninja.js';
import { groundAt } from '../sim/ground.js';
import { clearView } from './viewLine.js';

const Y = new THREE.Vector3(0, 1, 0);
const ABUSE_SIDE = 1.15;  // rad: how far round to her side the view swings for an Abuse, so her back does not hide it
const ABUSE_CLOSE = 0.3;  // share of the distance the view moves in
const ABUSE_FAR = 9;      // m: a body thrown this far is let go of (from ABUSE_NEAR on, little by little), and the view is hers again
const ABUSE_NEAR = 5;
const AIM_BLEND = 10; // 1/s: how fast the over-the-shoulder view comes in and out

export function createCamera(threeCamera) {
  const cam = threeCamera;
  const st = {
    yaw: 0, pitch: CAMERA.pitch, dist: CAMERA.distance, extraDist: 0,
    frame: new THREE.Quaternion(), // maps local Y to the player's up
    goal: new THREE.Quaternion(), goalUp: new THREE.Vector3(0, 1, 0), // where the frame is rolling to
    target: new THREE.Vector3(), ready: false, shake: 0, shakeT: 0,
    swing: 0, swingTo: 0, close: 0, // Abuse view: extra yaw and closeness. The look direction the player steers by is unchanged
    body: null, lead: new THREE.Vector3(), back: 0, // where the abused body is (world), how far the view leans to it and backs off
    home: null, homeWait: 0, // the tilt to go back to after the view followed an enemy into the air
    rush: 0, // 0 to 1: the wide lens at a sprinter's speed
    aim: 0, // 0 normal view, 1 over-the-shoulder aim view
    free: 1, // share of the way out to its place that the view gets before something is in its way
    blade: false, bladeIn: 0, // blade mode last step, and the s left of the ease to the level blade view
  };
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const bodyTo = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const offset = new THREE.Vector3();
  const upW = new THREE.Vector3(0, 1, 0);
  const aimLook = new THREE.Vector3();

  // Local offset (camera relative to the target) in the frame of the player's up.
  function localToWorld(out, x, y, z) {
    return out.set(x, y, z).applyQuaternion(st.frame);
  }

  // Look in radians: dx turns the camera, dy tilts it.
  function rotate(dx, dy) {
    st.yaw -= dx;
    // The player has taken over. In blade mode only for as long as it lasts: the old tilt comes back after it.
    if (Math.abs(dy) > 0.01) { if (!st.blade) st.home = null; st.bladeIn = 0; }
    st.pitch = Math.min(CAMERA.maxPitch, Math.max(CAMERA.minPitch, st.pitch - dy));
  }

  // Look vector for input: where the camera points, pitch included (aiming needs it; movement projects it).
  function forward() {
    const cosP = Math.cos(st.pitch);
    localToWorld(tmpA, -Math.sin(st.yaw) * cosP, -Math.sin(st.pitch), -Math.cos(st.yaw) * cosP);
    return { x: tmpA.x, y: tmpA.y, z: tmpA.z };
  }

  // Which way "forward" on the stick goes: the level view as it will be once the frame has rolled over to `up`. So a run at
  // a wall goes on up it while the view is still turning.
  function heading(up) {
    turnGoal(tmpB.set(up.x, up.y, up.z).normalize());
    tmpA.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)).applyQuaternion(st.goal);
    return { x: tmpA.x, y: tmpA.y, z: tmpA.z };
  }

  // Turns the goal frame to a new up by the smallest rotation, so her heading carries over. Straight over (floor to
  // ceiling) it rolls about the view's own line, so forward stays forward.
  function turnGoal(up) {
    const c = st.goalUp.dot(up);
    if (c >= 0.9999) return;
    if (c < -0.999) tmpQ.setFromAxisAngle(tmpC.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)).applyQuaternion(st.goal).normalize(), Math.PI);
    else tmpQ.setFromUnitVectors(st.goalUp, up);
    st.goal.premultiply(tmpQ).normalize();
    st.goalUp.copy(up);
  }

  function handle(events) {
    for (const e of events) {
      let amt = 0;
      if (e.type === 'hit') amt = e.heavy || (e.hitstop || 0) >= 0.12 ? SHAKE.heavyHit : SHAKE.hit;
      else if (e.type === 'playerHurt') amt = SHAKE.playerHurt;
      else if (e.type === 'explosion') amt = SHAKE.explosion;
      else if (e.type === 'abuseHit') amt = e.boom ? SHAKE.explosion : SHAKE.abuseHit;
      else if (e.type === 'land' && e.speed > 10) amt = SHAKE.land;
      else if (e.type === 'parry') amt = SHAKE.parry;
      else if (SHAKE[e.type]) amt = SHAKE[e.type];
      if (amt > 0) st.shake = Math.min(1, Math.max(st.shake, amt));
    }
  }

  // Desired frame: the player's up, as a quaternion from local Y.
  function update(world, dt, alpha = 1) {
    const p = world.player;
    const up = tmpA.set(p.up.x, p.up.y, p.up.z).normalize();
    // Blade mode (Raucous Ritardando): the player turns the view, not the lock.
    const blade = !!(world.motif && world.motif.data && world.motif.data.blade);
    turnGoal(up);
    // Roll to the new up over surfaceTurnTime; alpha-based slerp, so it never flips.
    const k = 1 - Math.pow(0.001, dt / TUNING.player.surfaceTurnTime);
    st.frame.slerp(st.goal, st.ready ? Math.min(1, k) : 1);

    // Lock-on: swing yaw behind the line from the player to the locked enemy, and frame both.
    let lock = null;
    if (p.lockId != null) lock = world.enemies.find((e) => e.id === p.lockId && e.hp > 0) || null;
    let extraWanted = 0;
    if (lock) {
      tmpB.set(lock.pos.x - p.pos.x, lock.pos.y - p.pos.y, lock.pos.z - p.pos.z);
      const d = tmpB.clone().sub(up.clone().multiplyScalar(tmpB.dot(up)));
      const local = d.applyQuaternion(tmpQ.copy(st.frame).invert());
      if (local.lengthSq() > 0.01 && !blade) {
        const want = Math.atan2(-local.x, -local.z);
        const delta = Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw));
        st.yaw += delta * Math.min(1, dt * CAMERA.lockYawRate);
      }
      extraWanted = Math.min(4, Math.max(0, tmpB.length() - 6) * 0.5);
    }

    // The blade comes out: the view tilts to level (remembering the tilt to come back to), and holds it while out.
    if (blade && !st.blade) {
      if (st.home === null) st.home = st.pitch;
      st.bladeIn = CAMERA.bladeEase;
    }
    st.blade = blade;
    if (blade) {
      st.homeWait = 0.05;   // the tilt comes back only after the blade is put away
      if (st.bladeIn > 0) {
        st.pitch += (CAMERA.bladePitch - st.pitch) * (1 - Math.exp(-dt * 14));
        st.bladeIn -= dt;
      }
    }

    // Aim view: closer, over the right shoulder, narrower lens. Eases in and out.
    // Blade mode (Raucous Ritardando) goes part of the way there, so she does not hide what she cuts.
    const aimTo = p.attack && p.attack.aiming ? 1 : blade ? 0.45 : 0;
    st.aim += (aimTo - st.aim) * (1 - Math.exp(-dt * AIM_BLEND));

    // A follow-up shot at an enemy in the air: the view tilts up to it, and back down once the shot is away.
    const focus3 = p.attack && p.attack.charging && p.attack.focusId != null ? world.enemies.find((e) => e.id === p.attack.focusId) : null;
    if (focus3) {
      if (st.home === null) st.home = st.pitch;
      st.homeWait = 0.3;
      const k = 1 - Math.exp(-dt * 12);
      tmpB.set(focus3.pos.x, focus3.pos.y, focus3.pos.z)
        .addScaledVector(up, focus3.height * 0.5 || 0.8)
        .sub(st.target)
        .applyQuaternion(tmpQ.copy(st.frame).invert());
      tmpB.x -= Math.cos(st.yaw) * AIM_CAM.side; tmpB.z += Math.sin(st.yaw) * AIM_CAM.side;
      const want = Math.atan2(-tmpB.x, -tmpB.z);
      st.yaw += Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw)) * k;
      st.pitch += (Math.max(CAMERA.minPitch, Math.min(CAMERA.maxPitch, -Math.atan2(tmpB.y, Math.hypot(tmpB.x, tmpB.z)))) - st.pitch) * k;
    } else if (!blade && st.home !== null && (st.homeWait -= dt) <= 0) {
      st.pitch += (st.home - st.pitch) * (1 - Math.exp(-dt * 6));
      if (Math.abs(st.home - st.pitch) < 0.01) st.home = null;
    }

    // Abuse view: from the side nearer the current view. A fraymotif's ending keeps the wide view.
    const abusing = p.state === 'abuse' && !(world.motif && world.motif.ending);
    if (abusing && !st.abusing) {
      const f = tmpB.set(p.facing.x, p.facing.y, p.facing.z).applyQuaternion(tmpQ.copy(st.frame).invert());
      const behind = Math.atan2(-f.x, -f.z);
      const rel = Math.atan2(Math.sin(st.yaw - behind), Math.cos(st.yaw - behind));
      st.swingTo = (rel < 0 ? -ABUSE_SIDE : ABUSE_SIDE) - rel;
    }
    st.abusing = abusing;
    const ease = 1 - Math.exp(-dt * (abusing ? 9 : 5));
    st.swing += ((abusing ? st.swingTo : 0) - st.swing) * ease;
    st.close += ((abusing ? 1 : 0) - st.close) * ease;

    // Pull back when many enemies are near.
    let near = 0;
    for (const e of world.enemies) {
      if (e.hp > 0 && (e.pos.x - p.pos.x) ** 2 + (e.pos.y - p.pos.y) ** 2 + (e.pos.z - p.pos.z) ** 2 < CAMERA.pullRadius ** 2) near++;
    }
    extraWanted += Math.min(CAMERA.pullMaxExtra, (near / CAMERA.pullEnemies) * CAMERA.pullMaxExtra);
    st.extraDist += (extraWanted - st.extraDist) * (1 - Math.exp(-dt * 2));

    // Target: the player's head, lagging a little behind the body.
    tmpB.set(p.pos.x, p.pos.y, p.pos.z).addScaledVector(up, CAMERA.height);
    if (!st.ready) { st.target.copy(tmpB); st.ready = true; }
    st.target.lerp(tmpB, 1 - Math.exp(-dt * CAMERA.lag));

    // Abuse framing: look between her and the body wherever the clip has thrown it, and stand far enough back for both.
    // The picture is wider than it is tall, so a body thrown upward needs more room than one thrown along the ground.
    let reach = 0, high = 0;
    if (abusing && st.body) {
      bodyTo.copy(st.body).sub(st.target);
      const far = bodyTo.length(), hold = Math.min(1, Math.max(0, (ABUSE_FAR - far) / (ABUSE_FAR - ABUSE_NEAR)));
      reach = far * hold;
      high = Math.abs(bodyTo.dot(up)) * hold;
      bodyTo.setLength(reach * 0.5);
    } else bodyTo.set(0, 0, 0);
    const back = Math.max(0, reach - 1.6) * 0.75 + Math.max(0, high - 1.2) * 0.55;
    const follow = 1 - Math.exp(-dt * (!abusing ? 5 : back > st.back ? 14 : 6));   // out fast, back in gently
    st.lead.lerp(bodyTo, follow);
    st.back += (back - st.back) * follow;

    // Offset in the local frame, then to world. The aim view moves the camera to her right by `side`.
    const a = st.aim;
    let dist = (CAMERA.distance + st.extraDist + (AIM_CAM.dist - CAMERA.distance - st.extraDist) * a)
      * (1 - ABUSE_CLOSE * st.close) + st.back;
    const focus = tmpC.copy(st.target).add(st.lead);
    // Looking up, the view moves in along its own line instead of going into the ground,
    // so a shot still goes where it points.
    const drop = -Math.sin(st.pitch);
    const above = up.y > 0.9 ? focus.y - groundAt(world, focus.x, focus.z) - CAMERA.floor
      : p.grounded ? tmpB.copy(focus).sub(p.pos).dot(up) - CAMERA.floor : Infinity;
    if (drop > 0.01) dist = Math.min(dist, Math.max(0.9, above / drop));
    const tight = Math.min(1, Math.max(0, (3 - dist) / 1.6));   // close behind her, it looks past her shoulder
    const side = AIM_CAM.side * Math.max(a, tight);
    const cosP = Math.cos(st.pitch), sinY = Math.sin(st.yaw + st.swing), cosY = Math.cos(st.yaw + st.swing);
    localToWorld(offset, sinY * cosP * dist + cosY * side, Math.sin(st.pitch) * dist, cosY * cosP * dist - sinY * side);
    // A hill or a statue between her and the view: it comes in to this side of it, at once, and goes back out slowly.
    const free = clearView(world, focus, offset);
    st.free = free < st.free ? free : st.free + (free - st.free) * (1 - Math.exp(-dt * 4));
    offset.multiplyScalar(st.free);
    cam.position.copy(focus).add(offset);
    // Narrower lens while aiming.
    st.rush += ((rushes(p) ? 1 : 0) - st.rush) * (1 - Math.exp(-dt * 6));   // the lens opens up while she sprints or a rocket throws her
    const fov = CAMERA.fov + (AIM_CAM.fov - CAMERA.fov) * a + 9 * st.rush;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }

    // Keep inside the arena.
    const h = TUNING.arena.half - 0.6;
    cam.position.x = Math.min(h, Math.max(-h, cam.position.x));
    cam.position.z = Math.min(h, Math.max(-h, cam.position.z));
    cam.position.y = Math.max(groundAt(world, cam.position.x, cam.position.z) + CAMERA.floor * 0.9, Math.min(TUNING.arena.wallHeight - 0.6, cam.position.y));

    // Shake: a small random offset that decays.
    if (st.shake > 0) {
      st.shakeT += dt * 60;
      const m = st.shake * CAMERA.shakeMax;
      cam.position.x += Math.sin(st.shakeT * 1.7) * m * 0.5;
      cam.position.y += Math.sin(st.shakeT * 2.3 + 1) * m * 0.5;
      st.shake = Math.max(0, st.shake - dt * CAMERA.shakeDecay);
    }

    // Look at the target with the player's up as the camera's up.
    // While aiming the look point slides to her right, so the view runs along the look direction the sim aims with.
    upW.set(0, 1, 0).applyQuaternion(st.frame);
    cam.up.copy(upW);
    aimLook.copy(focus).add(localToWorld(tmpB, cosY * side, 0, -sinY * side));
    cam.lookAt(aimLook);
    cam.updateMatrixWorld();
    return alpha;
  }

  return {
    update, forward, heading, rotate, handle,
    setBody(pos) { st.body = pos; },
    get yaw() { return st.yaw; },
    get pitch() { return st.pitch; },
    get shake() { return st.shake; },
    reset() {
      st.ready = false; st.home = null; st.free = 1; st.shake = 0; st.blade = false; st.bladeIn = 0;
      st.swing = 0; st.close = 0; st.back = 0;
      st.lead.set(0, 0, 0); st.body = null;
      st.abusing = false; st.extraDist = 0;
      st.frame.identity(); st.goal.identity(); st.goalUp.copy(Y);
    },
  };
}

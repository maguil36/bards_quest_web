// rangedPawn.js: a blaster pawn. Holds a spacing ring around her (10-16 m), strafes, backs off when she closes in.
// Attacks: a 0.6 s windup, then a 3-shot burst through spawnProjectile. Shots lead her a little.
// Shooters have their own token pool (squad.js). Enraged: closes to 6 m and fires faster.
import { ENEMIES } from '../../data/enemies.js';
import { PROJECTILE, RANGED_AI } from '../../data/enemyAI.js';
import { TUNING } from '../../data/tuning.js';
import { statusFactor } from '../statusEffects.js';
import { spawnProjectile } from '../projectiles.js';
import { makePawnBrain, enter, steer, halt, faceTarget, planar, speedFor } from './pawn.js';
import { idleActStep, bowFirst } from './acts.js';

const kit = {
  noScatter: true,   // shoots her on walls and ceilings instead of scattering
  init(world, e) {
    const D = ENEMIES.rangedPawn;
    e.ai.standoff = world.rng.range(D.standoff[0], D.standoff[1]);
    e.ai.shotsLeft = 0;
    e.ai.nextShot = 0;
  },
  strikeEnter(world, e) {
    e.ai.shotsLeft = ENEMIES.rangedPawn.shots;
    e.ai.nextShot = 0;
  },
  strikeTime: (e) => burstTime(e),
  states: { circle, strike }
};

export const rangedBrain = makePawnBrain('rangedPawn', kit);

function shotGap(e) {
  const D = ENEMIES.rangedPawn;
  return D.shotGap * (e.antagonized ? D.enragedGapFactor : 1);
}

// Time from the first shot to the end of the burst.
function burstTime(e) {
  return (ENEMIES.rangedPawn.shots - 1) * shotGap(e) + 0.05;
}

// Spacing: a point at its standoff distance from her, offset a little sideways so it strafes.
// Too close, it backs off faster. Enraged, it holds 6 m.
function circle(world, e, dt) {
  const D = ENEMIES.rangedPawn, R = RANGED_AI, ai = e.ai;
  const p = world.player.pos;
  const d = planar(e.pos, p);
  e.cooldown -= dt;
  e.wantsToken = e.cooldown <= 0 && d <= D.maxRange;
  if (e.hasToken && d <= D.maxRange) { if (!bowFirst(world, e)) enter(world, e, 'windup'); return; }
  if (idleActStep(world, e, dt)) return;
  const want = e.antagonized ? D.enragedStandoff : ai.standoff;
  let rx = e.pos.x - p.x, rz = e.pos.z - p.z;
  const l = Math.hypot(rx, rz);
  if (l > 1e-6) { rx /= l; rz /= l; } else { rx = 1; rz = 0; }
  const tx = p.x + rx * want - rz * ai.orbit * R.strafeOffset;
  const tz = p.z + rz * want + rx * ai.orbit * R.strafeOffset;
  const close = !e.antagonized && d < D.minRange;
  steer(e, tx, tz, speedFor(e, R.strafeSpeed * (close ? R.retreatSpeed : 1)), dt);
}

// The burst: stands still, faces her, fires on schedule.
function strike(world, e, dt) {
  halt(e, dt);
  faceTarget(world, e);
  const gap = shotGap(e), ai = e.ai;
  while (ai.shotsLeft > 0 && e.stateTime + 1e-9 >= ai.nextShot) {
    fire(world, e);
    ai.shotsLeft--;
    ai.nextShot += gap;
  }
  if (e.stateTime >= burstTime(e)) enter(world, e, 'recover');
}

// One shot from the muzzle at her body, led by her velocity over the flight time.
function fire(world, e) {
  const D = ENEMIES.rangedPawn, p = world.player;
  const from = { x: e.pos.x, y: e.pos.y + D.muzzle, z: e.pos.z };
  const h = PROJECTILE.hitHeight;
  const aim = { x: p.pos.x + p.up.x * h, y: p.pos.y + p.up.y * h, z: p.pos.z + p.up.z * h };
  const flight = Math.hypot(aim.x - from.x, aim.y - from.y, aim.z - from.z) / D.shotSpeed;
  const t = flight * D.lead;
  const tx = aim.x + p.vel.x * t, ty = aim.y + p.vel.y * t, tz = aim.z + p.vel.z * t;
  let dx = tx - from.x, dy = ty - from.y, dz = tz - from.z;
  const l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) { dx = 0; dy = 0; dz = 1; } else { dx /= l; dy /= l; dz /= l; }
  const s = D.shotSpeed;
  const pr = spawnProjectile(world, {
    owner: e.id, pos: from, vel: { x: dx * s, y: dy * s, z: dz * s },
    radius: PROJECTILE.radius, damage: D.shotDamage * (e.antagonized ? TUNING.antagonize.damage : 1) * statusFactor(e, 'damage'), type: D.shotType
  });
  pr.onHit = () => { e.ai.hitLanded = true; };   // a shot that hits her counts for a gloat
}

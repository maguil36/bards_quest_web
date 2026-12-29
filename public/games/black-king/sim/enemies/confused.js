// confused.js: a confused enemy (a player blast set e.confusedUntil) staggers about and swings at the living enemies
// next to it. It never hurts her. Its brain does not run while it lasts (enemies/index.js calls confusedStep in place
// of the brain). Numbers: CONFUSED in data/ranged.js.
import { statusFactor } from '../statusEffects.js';
import { CONFUSED } from '../../data/ranged.js';
import { damageEnemy } from '../combat.js';
import { v, copy } from '../vec.js';
import { emit } from '../common.js';

const TWO_PI = Math.PI * 2;

// It is on its feet: grounded, or a bishop that is not flying (a hovering bishop drops out of the air when confused).
const onFeet = (e) => !!e.grounded || (e.type === 'bishop' && !e.ai.flying);

// The nearest living enemy (not abused) within swingRange of e, or null.
function nearestNeighbour(world, e) {
  let best = null, bestD = Infinity;
  for (const o of world.enemies) {
    if (o === e || o.state === 'dead' || o.state === 'abused' || !(o.hp > 0)) continue;
    const d = Math.hypot(o.pos.x - e.pos.x, o.pos.y - e.pos.y, o.pos.z - e.pos.z);
    if (d <= CONFUSED.swingRange && d < bestD) { bestD = d; best = o; }
  }
  return best;
}

// Runs one step of the confused state. Returns true while it is on: the brain must not run this step. brain: the
// type's brain (enemies/index.js BRAINS), for its interrupt hook. free(e): puts e in its free state when the
// confusion ends (freeFromHold in index.js). A broken enemy reels this way for abuse.reel s, then fights on.
export function confusedStep(world, e, dt, brain, free) {
  const on = world.time < (e.confusedUntil ?? 0) && onFeet(e);
  if (!on) {
    if (e.state === 'confused') free(e);
    return false;
  }
  if (e.state !== 'confused') {
    // Entering: its attack stops and it lets go of its attack token.
    brain?.interrupt?.(world, e, 'confuse');
    e.state = 'confused';
    e.hasToken = false;
    e.wantsToken = false;
    e.ai.swingCd = 0;
    e.ai.stepT = 0;
  }
  const ai = e.ai;
  ai.swingCd = Math.max(0, (ai.swingCd || 0) - dt);
  const target = nearestNeighbour(world, e);
  if (target) {
    // Turn to the neighbour and swing once per swingEvery. The neighbour flinches.
    const dx = target.pos.x - e.pos.x, dz = target.pos.z - e.pos.z;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-6) { e.facing.x = dx / dl; e.facing.y = 0; e.facing.z = dz / dl; }
    if (ai.swingCd <= 0) {
      ai.swingCd = CONFUSED.swingEvery;
      damageEnemy(world, target, {
        amount: CONFUSED.swingDamage,
        kind: 'confused',
        canKill: false,
        knock: CONFUSED.swingKnock,
        from: copy(v(), e.pos),
      });
      emit(world, 'confusedSwing', { enemyId: e.id, targetId: target.id });
    }
  }
  // Staggering: a new heading every stepMin to stepMax s. Some of the time it stands still.
  ai.stepT = (ai.stepT || 0) - dt;
  if (ai.stepT <= 0) {
    const r = world.rng;
    ai.heading = r.range(0, TWO_PI);
    ai.stepT = r.range(CONFUSED.stepMin, CONFUSED.stepMax);
    ai.walking = r.next() >= CONFUSED.stopChance;
  }
  const sp = ai.walking ? (e.speed || 4) * CONFUSED.walk * statusFactor(e, 'speed') : 0;
  const hx = Math.cos(ai.heading || 0) * sp, hz = Math.sin(ai.heading || 0) * sp;
  const k = Math.min(1, 6 * dt);   // eases into the new velocity; gravity stays in integrate
  e.vel.x += (hx - e.vel.x) * k;
  e.vel.z += (hz - e.vel.z) * k;
  if (ai.walking && !target) {
    e.facing.x = Math.cos(ai.heading || 0); e.facing.y = 0; e.facing.z = Math.sin(ai.heading || 0);
  }
  return true;
}

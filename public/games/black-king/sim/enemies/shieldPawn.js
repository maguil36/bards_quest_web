// shieldPawn.js: a sword pawn behind a shield. The shield (e.shield, cut by combat.damageEnemy) blocks frontal hits.
// It is lowered during its own windup, so it can be hit then. When it breaks: a 1 s stagger, then a braver pawn.
import { ENEMIES } from '../../data/enemies.js';
import { PAWN_MOVE_SETS } from '../../data/enemyAI.js';
import { makePawnBrain, enter, halt, faceTarget, ATTACK_STATES } from './pawn.js';

// States in which it faces her, every step. Attacks turn by their own track rate (pawnMoves.js) instead.
const FACE = new Set(['idle', 'circle', 'advance']);

const kit = {
  moves: PAWN_MOVE_SETS.shieldPawn,   // bash and slash
  init(world, e) {
    e.ai.stash = e.shield;
    e.ai.shieldUp = e.shield > 0;
    e.ai.shieldBroken = false;
  },
  // Runs before the states. Returns true when it changed state and the rest of the step should stop.
  pre(world, e) {
    const ai = e.ai;
    if (ai.shieldUp && e.shield <= 0) { breakShield(world, e); return true; }
    // A flinch or launch can interrupt a windup with the shield down: put it back up.
    if (!ai.shieldUp && !ai.shieldBroken && !ATTACK_STATES.has(e.state) && e.state !== 'stagger') raise(e);
    return false;
  },
  // After the state moved it, so it faces her even while steering.
  post(world, e) {
    if (FACE.has(e.state)) faceTarget(world, e);
  },
  enter(world, e, state) {
    if (state === 'windup') lower(e);
    else if (!ATTACK_STATES.has(state) && state !== 'stagger') raise(e);
  },
  states: {
    stagger(world, e, dt) {
      halt(e, dt);
      if (e.stateTime >= ENEMIES.shieldPawn.breakStagger) enter(world, e, 'circle');
    }
  }
};

export const shieldBrain = makePawnBrain('shieldPawn', kit);

function breakShield(world, e) {
  const D = ENEMIES.shieldPawn, ai = e.ai;
  ai.shieldUp = false;
  ai.shieldBroken = true;
  e.shield = 0;
  ai.brave = true;
  e.morale = Math.max(0, Math.min(100, e.morale + D.breakMorale));
  world.events.push({ type: 'shieldBroken', time: world.time, enemyId: e.id, pos: { x: e.pos.x, y: e.pos.y, z: e.pos.z } });
  enter(world, e, 'stagger');
}

// Takes the shield down for a windup. Its strength is kept in ai.stash.
function lower(e) {
  const ai = e.ai;
  if (!ai.shieldUp) return;
  ai.stash = e.shield;
  e.shield = 0;
  ai.shieldUp = false;
}

function raise(e) {
  const ai = e.ai;
  if (ai.shieldBroken || !(ai.stash > 0)) return;
  e.shield = ai.stash;
  ai.shieldUp = true;
}

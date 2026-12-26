// leadPawn.js: the lead pawn. A pawn-core enemy with a squad's worth of health. Its death scares the squad near it
// (squad.js noteDeath). While it circles, every few seconds it gives an order: two circling pawns near it lose their
// cooldown and attack at once.
import { PAWN_MOVE_SETS, LEAD_AI } from '../../data/enemyAI.js';
import { ACTS } from '../../data/quirks.js';
import { makePawnBrain } from './pawn.js';
import { startAct } from './acts.js';

const kit = {
  moves: PAWN_MOVE_SETS.pawn,
  init(world, e) { e.ai.orderT = LEAD_AI.orderFirst; },
  // Runs before the state. The order's effect lands LEAD_AI.orderAt into the order act.
  pre(world, e, dt) {
    const A = e.ai.act;
    if (e.state === 'act' && A && A.name === 'order' && !A.fired) {
      if (e.stateTime >= LEAD_AI.orderAt) { A.fired = true; giveOrder(world, e); }
      return;
    }
    if (e.state !== 'circle') return;
    e.ai.orderT -= dt;
    if (e.ai.orderT > 0 || e.antagonized) return;
    if (circlingNear(world, e).length < LEAD_AI.orderMin) return;
    e.ai.orderT = world.rng.range(LEAD_AI.orderEvery[0], LEAD_AI.orderEvery[1]);
    startAct(world, e, 'order', ACTS.order[0], ACTS.order[1]);
  }
};

export const leadPawnBrain = makePawnBrain('leadPawn', kit);

// Pawn-core enemies circling within orderNear of this one, other than itself.
function circlingNear(world, e) {
  const r2 = LEAD_AI.orderNear ** 2;
  const out = [];
  for (const o of world.enemies) {
    if (o === e || o.state !== 'circle' || o.quirk == null) continue;
    if ((o.pos.x - e.pos.x) ** 2 + (o.pos.z - e.pos.z) ** 2 <= r2) out.push(o);
  }
  return out;
}

// The nearest circling pawns to her get their cooldown cleared, so they go for a token at once.
function giveOrder(world, e) {
  const p = world.player.pos;
  const d2 = (o) => (o.pos.x - p.x) ** 2 + (o.pos.z - p.z) ** 2;
  const picked = circlingNear(world, e).sort((a, b) => d2(a) - d2(b)).slice(0, LEAD_AI.orderPick);
  for (const o of picked) o.cooldown = 0;
  world.events.push({ type: 'order', time: world.time, enemyId: e.id });
}

// leadPawn.js: the lead pawn. Its death scares the squad near it (squad.js noteDeath). It waits behind its line, 8.5
// m from her on the far side of its pawns, and fights only when she comes within 4 m or no other pawn is left. Every
// 5 to 7 s, while two or more squad members are free and none is frightened, it gives an order: an order act, then
// the order itself (issueOrder). squad.js keeps the order going and ends it. Orders: surround, rush, cover (shields
// in front of the shooters), hold. After a hold, the next order is always a rush.
import { PAWN_MOVE_SETS, LEAD_AI, NERVE } from '../../data/enemyAI.js';
import { ACTS } from '../../data/quirks.js';
import { makePawnBrain, enter, faceTarget, speedFor, ringCircle } from './pawn.js';
import { startAct } from './acts.js';
import { approach } from './pawnMoves.js';
import { TIMID_TYPES } from './nerve.js';
import { isSquadMember, livingAllies, frightened } from '../squad.js';
import { emit, planar } from '../common.js';

const kit = {
  moves: PAWN_MOVE_SETS.pawn,
  init(world, e) { e.ai.orderT = LEAD_AI.orderFirst; e.ai.lastOrder = null; e.ai.nextRush = false; },
  // Runs before the state. The order is chosen as its act starts, so the gesture is the order's own, and given
  // LEAD_AI.orderAt into it.
  pre(world, e, dt) {
    const A = e.ai.act;
    if (e.state === 'act' && A && A.name === 'order' && !A.fired) {
      if (e.stateTime >= LEAD_AI.orderAt) {
        A.fired = true;
        if (canOrder(world, e)) issueOrder(world, e, A.order);
      }
      return;
    }
    if (e.state !== 'circle' || e.antagonized) return;
    e.ai.orderT -= dt;
    if (e.ai.orderT > 0 || !canOrder(world, e)) return;
    e.ai.orderT = world.rng.range(LEAD_AI.orderEvery[0], LEAD_AI.orderEvery[1]);
    const order = pickOrder(world, e);
    if (startAct(world, e, 'order', ACTS.order[0] + order[0].toUpperCase() + order.slice(1), ACTS.order[1])) e.ai.act.order = order;
  },
  states: { circle: leadCircle }
};

export const leadPawnBrain = makePawnBrain('leadPawn', kit);

// Behind the line: it stays put, and attacks only when she is within 4 m or no pawn is left.
function leadCircle(world, e, dt) {
  if (e.hasToken) { enter(world, e, 'advance'); return; }
  if (e.antagonized) { ringCircle(world, e, dt); return; }
  const p = world.player.pos;
  const hold = !!world.squad && !!world.squad.order && world.squad.order.name === 'hold';
  e.cooldown -= dt;
  const alone = !livingAllies(world, e).some((o) => TIMID_TYPES.has(o.type));
  e.wantsToken = e.cooldown <= 0 && !hold && (planar(e.pos, p) <= 4 || alone);
  const line = linePoint(world, e);
  approach(e, line.x, line.z, speedFor(e, 0.8), dt);
  faceTarget(world, e);
}

// The spot behind its pawns: LEAD_AI.lineR from her, along the way its pawns stand (its own bearing when they are all
// on her).
function linePoint(world, e) {
  const p = world.player.pos;
  let wx = e.pos.x - p.x, wz = e.pos.z - p.z;
  let cx = 0, cz = 0, n = 0;
  for (const o of world.enemies) {
    if (o === e || !isSquadMember(o) || !TIMID_TYPES.has(o.type)) continue;
    cx += o.pos.x; cz += o.pos.z; n++;
  }
  if (n) {
    const mx = cx / n - p.x, mz = cz / n - p.z;
    if (Math.hypot(mx, mz) >= 1) { wx = mx; wz = mz; }
  }
  const l = Math.hypot(wx, wz) || 1;
  return { x: p.x + (wx / l) * LEAD_AI.lineR, z: p.z + (wz / l) * LEAD_AI.lineR };
}

// An order can be given with two or more squad members free, and none of them frightened, and no other order going.
function canOrder(world, e) {
  if (world.squad && world.squad.order) return false;
  const others = livingAllies(world, e);
  return others.length >= 2 && !others.some(frightened);
}

// The next order. A hold is a 25% roll; cover needs a ranged and a shield pawn and is never twice in a row; a rush
// when she attacks or is in an Abuse; otherwise surround and rush take turns.
function pickOrder(world, e) {
  const L = e.ai;
  if (L.nextRush) { L.nextRush = false; return 'rush'; }
  if (world.rng.next() < LEAD_AI.holdChance) return 'hold';
  const has = (t) => world.enemies.some((o) => o.type === t && o.state !== 'dead');
  if (has('rangedPawn') && has('shieldPawn') && L.lastOrder !== 'cover') return 'cover';
  const st = world.player.state;
  if (st === 'attack' || st === 'abuse') return 'rush';
  return L.lastOrder === 'surround' ? 'rush' : 'surround';
}

// Starts an order: the squad.js order record, the setup it needs (surround places, rush pawns), and the order event.
export function issueOrder(world, leader, name) {
  const sq = world.squad || (world.squad = { unreachTime: 0, unreachable: false });
  const L = leader.ai, p = world.player.pos;
  L.lastOrder = name;
  if (name === 'hold') L.nextRush = true;
  const bearing = (o) => Math.atan2(o.pos.z - p.z, o.pos.x - p.x);
  const free = world.enemies.filter((o) => TIMID_TYPES.has(o.type)
    && isSquadMember(o)
    && o.state === 'circle'
    && !o.antagonized
    && !o.hasToken
    && !frightened(o));
  const o = {
    name, by: leader.id, until: world.time + LEAD_AI.orderTime[name], turn: 0, turnAt: world.time + NERVE.turn,
    n: 0, angles: null, index: null, rushIds: []
  };
  if (name === 'surround' && free.length) {
    // Spread round her, in the order they stand now.
    const sorted = free.slice().sort((a, b) => bearing(a) - bearing(b));
    const base = bearing(sorted[0]);
    o.angles = {}; o.index = {};
    sorted.forEach((x, k) => { o.angles[x.id] = base + (2 * Math.PI * k) / sorted.length; o.index[x.id] = k; });
    o.n = sorted.length;
  }
  if (name === 'rush' && free.length) {
    // The nearest ready pawns, from different sides. Three when six or more are alive.
    const alive = livingAllies(world, leader).length + 1;
    const near = free.slice().sort((a, b) => planar(a.pos, p) - planar(b.pos, p));
    const pick = near.slice(0, Math.min(alive >= 6 ? 3 : 2, near.length));
    const base = bearing(pick[0]);
    pick.forEach((x, k) => { x.ai.slot = base + (2 * Math.PI * k) / pick.length; x.cooldown = 0; });
    o.rushIds = pick.map((x) => x.id);
  }
  sq.order = o;
  emit(world, 'order', { enemyId: leader.id, order: name });
}

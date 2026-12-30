// squad.js: attack tokens and squad rules for pawn-like enemies (any type with `squad: true` in data/enemies.js).
// Fear: only a leader's death scares the squad near it (noteDeath). Runs before enemies each step. Her reach state
// (world.squad.unreachable) is computed here too. The lead pawn's order (world.squad.order) is kept up here: it ends
// when the lead pawn goes, and a rush order hands its two pawns the attack tokens first.
import { ENEMIES, MAX_ATTACKERS, MAX_SHOOTERS } from '../data/enemies.js';
import { PAWN_AI, NERVE } from '../data/enemyAI.js';
import { tactics } from './enemies/slots.js';
import { startWatchers } from './enemies/acts.js';
import { v } from './vec.js';
import { heightOver } from './ground.js';
import { emit, findEnemy } from './common.js';

// A token is held through the whole attack. Leaving these states (flinch, flee, death...) releases it.
const TOKEN_STATES = new Set(['advance', 'windup', 'strike', 'recover']);
// States of a pawn that is frightened (scared, fleeing, cowering, walking back, rallying).
export const FEAR_STATES = new Set(['scared', 'flee', 'cower', 'regroup', 'rally']);
// A lead pawn in one of these states cannot keep an order going.
const ORDER_STOP = new Set([...FEAR_STATES, 'launched', 'confused', 'abused', 'dead']);

export function isSquadMember(e) {
  return e.kind === 'enemy' && e.state !== 'dead' && !!ENEMIES[e.type]?.squad;
}

// Frightened: in a fear state, or a fright is on its way.
export function frightened(e) {
  return FEAR_STATES.has(e.state) || e.ai.frightAt != null;
}

// Other living squad members, in arena order.
export function livingAllies(world, e) {
  const out = [];
  for (const o of world.enemies) if (o !== e && isSquadMember(o)) out.push(o);
  return out;
}

const planar2 = (a, b) => (a.pos.x - b.pos.x) ** 2 + (a.pos.z - b.pos.z) ** 2;

export function updateSquad(world, dt) {
  const sq = world.squad || (world.squad = { unreachTime: 0, unreachable: false });
  updateReach(world, sq, dt);
  const list = world.enemies.filter(isSquadMember);
  startWatchers(world, sq);
  tactics(world, list);
  updateOrder(world, sq);
  updateTokens(world, sq, list);
}

// She counts as out of reach when she stands on a wall or ceiling, or high in the air, for long enough.
function updateReach(world, sq, dt) {
  const p = world.player;
  const off = p.up.y < PAWN_AI.unreachUp;
  const high = heightOver(world, p.pos) > PAWN_AI.unreachHeight;
  sq.unreachTime = off || high ? sq.unreachTime + dt : 0;
  sq.unreachable = sq.unreachTime >= PAWN_AI.unreachTime;
}

// A leader died (a rook, a bishop or a lead pawn): every squad member near it may be scared. Each one a little apart,
// so they do not all hop on the same frame. Antagonized, confused, abused and launched pawns keep their nerve. A lead
// pawn's death also ends its order.
export function noteDeath(world, dead) {
  if (!ENEMIES[dead.type]?.leader) return;
  if (world.squad && world.squad.order && world.squad.order.by === dead.id) world.squad.order = null;
  emit(world, 'leaderDied', { enemyId: dead.id, pos: v(dead.pos.x, dead.pos.y, dead.pos.z) });
  const r2 = PAWN_AI.frightRadius ** 2;
  for (const o of world.enemies) {
    if (o === dead || !isSquadMember(o) || ENEMIES[o.type].leader) continue;
    if (o.antagonized || o.state === 'confused' || o.state === 'abused' || o.state === 'launched') continue;
    if (planar2(o, dead) > r2) continue;
    o.ai.frightAt = world.time + world.rng.range(0, PAWN_AI.frightSpread);
  }
}

// Melee and ranged attackers hold separate token pools: a shooter never takes a melee slot.
function tokenClass(e) {
  return ENEMIES[e.type]?.attack === 'ranged' ? 'ranged' : 'melee';
}

function tokenLimit(e) {
  return tokenClass(e) === 'ranged' ? MAX_SHOOTERS : MAX_ATTACKERS + (e.antagonized ? 1 : 0);
}

// The lead pawn's order: ends when its time is up or the lead pawn can no longer give it. Creeping turns of a
// surround move on here.
function updateOrder(world, sq) {
  const o = sq.order;
  if (!o) return;
  const L = findEnemy(world, o.by);
  if (!L || world.time >= o.until || ORDER_STOP.has(L.state)) {
    if (o.name === 'rush') for (const id of o.rushIds) { const e = findEnemy(world, id); if (e && e.state === 'circle') e.ai.slot = null; }
    sq.order = null;
    return;
  }
  if (o.name === 'surround' && o.n && world.time >= o.turnAt) {
    o.turn = (o.turn + 1) % o.n;
    o.turnAt += NERVE.turn;
  }
}

// While she plays a taunt the calm ones only stare: whoever is still walking up stops, and nobody new comes. A blow
// that is already on its way still lands, and those she has made angry before do not care.
const stares = (world, e) => !!world.player.taunt && !e.antagonized;

// Gives a token to `e` now. A full pool gives up the farthest plain advancer (not one in `protect`). False when none can go.
function takeToken(world, list, e, holders, protect) {
  if (stares(world, e)) return false;
  const cls = tokenClass(e);
  if (holders[cls] >= tokenLimit(e)) {
    const p = world.player.pos;
    let out = null, outD = -1;
    for (const o of list) {
      if (!o.hasToken || tokenClass(o) !== cls || o.state !== 'advance' || protect.includes(o.id)) continue;
      const d = (o.pos.x - p.x) ** 2 + (o.pos.z - p.z) ** 2;
      if (d > outD) { outD = d; out = o; }
    }
    if (!out) return false;
    out.hasToken = false;
    holders[cls]--;
  }
  e.hasToken = true;
  e.wantsToken = false;
  holders[cls]++;
  return true;
}

function updateTokens(world, sq, list) {
  for (const e of list) if (e.hasToken && (!TOKEN_STATES.has(e.state) || (e.state === 'advance' && stares(world, e)))) e.hasToken = false;
  const holders = { melee: 0, ranged: 0 };
  for (const e of list) if (e.hasToken) holders[tokenClass(e)]++;
  const p = world.player.pos;
  // A rusher (her finisher whiffed) takes a token first, and gives up the farthest attacker's slot if the pool is full.
  for (const e of list) {
    if (!e.ai.rush || e.hasToken) continue;
    e.ai.rush = false;
    takeToken(world, list, e, holders, []);
  }
  // A rush order: its pawns take the tokens before anyone else, and keep trying while the order lasts.
  const o = sq.order && sq.order.name === 'rush' ? sq.order : null;
  if (o) {
    for (const id of o.rushIds) {
      const e = list.find((x) => x.id === id);
      if (!e || e.hasToken || e.state !== 'circle') continue;
      takeToken(world, list, e, holders, o.rushIds);
    }
  }
  const rushing = o ? o.rushIds : [];
  const wanting = list
    .filter((e) => e.wantsToken && !e.hasToken)
    .sort((a, b) => (rushing.includes(a.id) ? 0 : 1) - (rushing.includes(b.id) ? 0 : 1)
      || ((a.pos.x - p.x) ** 2 + (a.pos.z - p.z) ** 2) - ((b.pos.x - p.x) ** 2 + (b.pos.z - p.z) ** 2));
  for (const e of wanting) {
    // An antagonized melee pawn may take the token past the limit by one.
    if (holders[tokenClass(e)] < tokenLimit(e)) takeToken(world, list, e, holders, []);
  }
}

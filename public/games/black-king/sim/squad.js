// squad.js: morale, attack tokens and squad rules for pawn-like enemies (any type with a `morale` entry in data/enemies.js).
// Runs before enemies each step. Her reach state (world.squad.unreachable) is computed here too.
import { ENEMIES, MAX_ATTACKERS, MAX_SHOOTERS } from '../data/enemies.js';
import { PAWN_AI } from '../data/enemyAI.js';
import { tactics } from './enemies/slots.js';

// A token is held through the whole attack. Leaving these states (flinch, flee, death...) releases it.
const TOKEN_STATES = new Set(['advance', 'windup', 'strike', 'recover']);

export function isSquadMember(e) {
  return e.kind === 'enemy' && e.state !== 'dead' && !!ENEMIES[e.type]?.morale;
}

// Other living squad members, in arena order.
export function livingAllies(world, e) {
  const out = [];
  for (const o of world.enemies) if (o !== e && isSquadMember(o)) out.push(o);
  return out;
}

const clampMorale = (x) => Math.max(0, Math.min(100, x));
const planar2 = (a, b) => (a.pos.x - b.pos.x) ** 2 + (a.pos.z - b.pos.z) ** 2;

export function updateSquad(world, dt) {
  const sq = world.squad || (world.squad = { unreachTime: 0, unreachable: false });
  updateReach(world, sq, dt);
  const list = world.enemies.filter(isSquadMember);
  for (const e of list) updateMorale(world, e, list, dt);
  tactics(world, list);
  updateTokens(world, list);
}

// She counts as out of reach when she stands on a wall or ceiling, or high in the air, for long enough.
function updateReach(world, sq, dt) {
  const p = world.player;
  const off = p.up.y < PAWN_AI.unreachUp;
  const high = p.pos.y > PAWN_AI.unreachHeight;
  sq.unreachTime = off || high ? sq.unreachTime + dt : 0;
  sq.unreachable = sq.unreachTime >= PAWN_AI.unreachTime;
}

function updateMorale(world, e, list, dt) {
  const m = ENEMIES[e.type].morale;
  const ai = e.ai;   // hurt morale is applied by combat.damageEnemy
  const r2 = m.nearRadius * m.nearRadius;
  let near = false;
  for (const o of list) if (o !== e && planar2(e, o) <= r2) { near = true; break; }
  e.morale = clampMorale(e.morale + (m.regen + (near ? m.nearAlly : PAWN_AI.aloneDrain)) * dt);
  if (e.state === 'abused' && !ai.abuseNoted) {
    ai.abuseNoted = true;
    dropAround(e, list, m.allyAbused, m.nearRadius * 2);
  }
}

// Adds `amount` (negative = a drop) to every squad member within `radius` of src, except src.
function dropAround(src, list, amount, radius) {
  const r2 = radius * radius;
  for (const o of list) if (o !== src && planar2(o, src) <= r2) o.morale = clampMorale(o.morale + amount);
}

// A squad member died. Allies nearby lose morale; an Abuse kill counts as abused unless the Abuse was already noted.
export function noteDeath(world, dead, abused = false) {
  const m = ENEMIES[dead.type]?.morale;
  if (!m) return;
  const amount = abused && !dead.ai.abuseNoted ? m.allyAbused : m.allyDied;
  dropAround(dead, world.enemies.filter(isSquadMember), amount, m.nearRadius * 2);
}

// Melee and ranged attackers hold separate token pools: a shooter never takes a melee slot.
export function tokenClass(e) {
  return ENEMIES[e.type]?.attack === 'ranged' ? 'ranged' : 'melee';
}

function updateTokens(world, list) {
  for (const e of list) if (e.hasToken && !TOKEN_STATES.has(e.state)) e.hasToken = false;
  const holders = { melee: 0, ranged: 0 };
  for (const e of list) if (e.hasToken) holders[tokenClass(e)]++;
  const p = world.player.pos;
  // A rusher (her finisher whiffed) takes a token first, and gives up the farthest attacker's slot if the pool is full.
  for (const e of list) {
    if (!e.ai.rush || e.hasToken) continue;
    e.ai.rush = false;
    const cls = tokenClass(e);
    const limit = cls === 'ranged' ? MAX_SHOOTERS : MAX_ATTACKERS + (e.antagonized ? 1 : 0);
    if (holders[cls] >= limit) {
      let out = null, outD = -1;
      for (const o of list) {
        if (!o.hasToken || tokenClass(o) !== cls || o.state !== 'advance') continue;
        const d = (o.pos.x - p.x) ** 2 + (o.pos.z - p.z) ** 2;
        if (d > outD) { outD = d; out = o; }
      }
      if (!out) continue;
      out.hasToken = false;
      holders[cls]--;
    }
    e.hasToken = true;
    e.wantsToken = false;
    holders[cls]++;
  }
  const wanting = list
    .filter((e) => e.wantsToken && !e.hasToken)
    .sort((a, b) => ((a.pos.x - p.x) ** 2 + (a.pos.z - p.z) ** 2) - ((b.pos.x - p.x) ** 2 + (b.pos.z - p.z) ** 2));
  for (const e of wanting) {
    const cls = tokenClass(e);
    // An antagonized melee pawn may take the token past the limit by one.
    const limit = cls === 'ranged' ? MAX_SHOOTERS : MAX_ATTACKERS + (e.antagonized ? 1 : 0);
    if (holders[cls] < limit) {
      e.hasToken = true;
      e.wantsToken = false;
      holders[cls]++;
    }
  }
}

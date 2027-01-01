// acts.js: short shows that do not change the fight. Quirk acts, lead pawn orders, watching an Abuse, a rook's
// scratch and a bishop's hat. An act halts the enemy, faces `face` ('player', or 'none' to keep its facing), and ends
// after `time` seconds in its free state (circle, walk or float). It never holds a token. A hit ends it
// (enemies/index.js).
import { ENEMIES } from '../../data/enemies.js';
import { QUIRKS, ROYAL, ACTS } from '../../data/quirks.js';
import { emit } from '../common.js';

const FREE_STATE = { rook: 'walk', bishop: 'float' };
const NONE = { act: null, watch: null, gloat: 0, cooldown: 1, speed: 1, trip: 0, bowFirst: false };

// The quirk data of a pawn-core enemy. A lead pawn ('royal') and types without a quirk get fixed values.
export function quirkOf(e) {
  return e.quirk === 'royal' ? ROYAL : (QUIRKS[e.quirk] || NONE);
}

// The quirk fewest living pawns have. Ties are broken with world.rng.
function pickQuirk(world) {
  const count = {};
  for (const k of Object.keys(QUIRKS)) count[k] = 0;
  for (const o of world.enemies) if (o.state !== 'dead' && count[o.quirk] !== undefined) count[o.quirk]++;
  let best = Infinity;
  let tied = [];
  for (const k of Object.keys(count)) {
    if (count[k] < best) { best = count[k]; tied = []; }
    if (count[k] === best) tied.push(k);
  }
  return world.rng.pick(tied);
}

// Starts an act. Returns false when it cannot (antagonized enemies never act, but they too look on during an Abuse).
export function startAct(world, e, name, clip, time, face = 'player') {
  if (e.antagonized && name !== 'watch') return false;
  e.ai.act = { name, clip, time, face };
  e.state = 'act';
  e.stateTime = 0;
  e.hasToken = false;
  e.wantsToken = false;
  emit(world, 'act', { enemyId: e.id, name });
  return true;
}

// Ends an act at once (a hit, a daze) and puts the enemy in `state`.
export function endAct(e, state) {
  e.ai.act = null;
  e.state = state;
  e.stateTime = 0;
}

// Runs while the enemy is in 'act'. A watch ends after she has left her Abuse for a while; other acts after their time.
export function updateAct(world, e, dt) {
  const k = Math.max(0, 1 - 6 * dt);
  e.vel.x *= k; e.vel.z *= k;
  const a = e.ai.act;
  if (!a) { endAct(e, FREE_STATE[e.type] || 'circle'); return; }
  if (a.face === 'player') faceHer(world, e);
  if (a.name === 'watch') {
    if (world.player.state === 'abuse') { a.until = null; return; }
    if (a.until == null) a.until = world.time + world.rng.range(ACTS.watchLinger[0], ACTS.watchLinger[1]);
    if (world.time < a.until) return;
  } else if (e.stateTime < a.time) return;
  endAct(e, FREE_STATE[e.type] || 'circle');
}

// Pawns circling her: a timer, then their quirk's idle act when she is in range and fewer than ACTS.max are showing
// one. Returns true when it started one.
export function idleActStep(world, e, dt) {
  const q = quirkOf(e), ai = e.ai;
  if (!q.act || e.antagonized) return false;
  ai.actT -= dt;
  if (ai.actT > 0) return false;
  const d = planarTo(e, world.player.pos);
  if (d < ACTS.near || d > ACTS.far || e.cooldown <= ACTS.quiet) return false;
  if (countActs(world, 'idle') >= ACTS.max) return false;
  ai.actT = world.rng.range(ACTS.every[0], ACTS.every[1]);
  return startAct(world, e, 'idle', q.act[0], q.act[1]);
}

// A polite pawn's first attack: with its token, within bowRange, it bows first and lets the token go (cooldown 0, so
// it takes the next one at once). Returns true when it bowed.
export function bowFirst(world, e) {
  const q = quirkOf(e), ai = e.ai;
  if (!q.bowFirst || ai.bowed || planarTo(e, world.player.pos) > ACTS.bowRange) return false;
  if (!startAct(world, e, 'bow', q.act[0], q.act[1])) return false;
  ai.bowed = true;
  e.cooldown = 0;
  return true;
}

// Rook and bishop: a timer that runs while they are free and far from her, then their own show.
// `def` is ACTS.rook or ACTS.bishop. Returns true when it started one.
export function farAct(world, e, dt, def, name) {
  const ai = e.ai;
  ai.actT -= dt;
  if (ai.actT > 0 || e.antagonized) return false;
  if (planarTo(e, world.player.pos) <= def.minDist) return false;
  ai.actT = world.rng.range(def.every[0], def.every[1]);
  return startAct(world, e, name, def.act[0], def.act[1]);
}

// While she Abuses someone nobody attacks: everyone on their feet drops what they were doing, also in mid wind-up,
// and looks on. Those who are stunned, frightened or in the air carry on with that. Called every step (sim/squad.js).
const NOT_WATCHING = new Set(['dead', 'abused', 'flinch', 'launched', 'dazed', 'enraged', 'towed', 'disarmed', 'confused',
  'scared', 'flee', 'regroup', 'stagger']);
export function startWatchers(world) {
  if (world.player.state !== 'abuse') return;
  for (const e of world.enemies) {
    const ai = e.ai;
    if (e.kind !== 'enemy' || NOT_WATCHING.has(e.state)) continue;
    e.cooldown = Math.max(e.cooldown || 0, ACTS.afterWatch);
    if (ai.castCd !== undefined) ai.castCd = Math.max(ai.castCd, ACTS.afterWatch);
    if (ai.act && ai.act.name === 'watch') continue;
    // a bishop in the air just circles
    if (ai.flying) { if (e.state === 'windup') { ai.spell = null; e.state = 'fly'; } continue; }
    if (!e.grounded) continue;
    startAct(world, e, 'watch', (e.quirk && quirkOf(e).watch) || ACTS.watch[e.type] || ACTS.watch.pawn, Infinity, 'player');
  }
}

// Gives a pawn-core enemy its quirk at spawn: `royal` for a lead pawn, else the one fewest pawns have.
export function assignQuirk(world, e) {
  if (!ENEMIES[e.type]?.squad) return;
  e.quirk = e.type === 'leadPawn' ? 'royal' : pickQuirk(world);
}

function countActs(world, name) {
  let n = 0;
  for (const o of world.enemies) if (o.state === 'act' && o.ai.act && o.ai.act.name === name) n++;
  return n;
}

export function planarTo(e, p) {
  return Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
}

export function faceHer(world, e) {
  const p = world.player.pos;
  const dx = p.x - e.pos.x, dz = p.z - e.pos.z, l = Math.hypot(dx, dz);
  if (l > 1e-6) { e.facing.x = dx / l; e.facing.y = 0; e.facing.z = dz / l; }
}

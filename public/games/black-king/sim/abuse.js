// abuse.js: the paired finisher on a broken enemy. Picks a clip for the held weapon, plays it, then kills the enemy.
// While the player mashes during the clip's `loop`, that part plays again and the OVERKILL number climbs
// (ui/overkill.js). Who does not mash at all gets the last blow at once.
import { v, sub, add, scale, dot, len, dist } from './vec.js';
import { emit, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { ABUSES } from '../data/abuses.js';
import { WEAPONS } from '../data/weapons.js';
import { setState } from './player.js';
import { takeArrows } from './arrows.js';
import { takeAxe, handsFull } from './hands.js';
import { takeCard } from './sylladex.js';
import { addRage } from './rage.js';
import { killEnemy, startMove } from './combat.js';
import { motifHook } from './motifs/index.js';
import { RITARDANDO } from '../data/fraymotifs.js';

const FACE_DIST = 1.1;       // m between her and the enemy during an abuse
const FACING_WEIGHT = 1.5;   // how much a turned-away enemy costs when picking the best target
const MASH_FROM = 0.3;       // s into an Abuse: a press before this is left over from the fight and buys no round

export function isBroken(e) {
  return e.state !== 'dead' && e.hp > 0 && (!!e.broken || e.hp / e.maxHp <= TUNING.abuse.brokenAt);
}

// In Rage Mode she takes anybody, whatever its health.
export const openToAbuse = (world, e) => isBroken(e) || (world.player.rageMode && e.state !== 'dead' && e.hp > 0);
const canBeAbused = (world, e) => openToAbuse(world, e) && e.state !== 'abused';

// The broken enemy to abuse: the lock if it is in range, else the nearest that she faces.
export function findBroken(world) {
  const p = world.player;
  const range = WEAPONS[p.weapon].abuseRange || TUNING.abuse.range;
  const lock = findEnemy(world, p.lockId);
  if (lock && canBeAbused(world, lock) && dist(lock.pos, p.pos) <= range) return lock;
  const fwd = planeDir(p.facing, p.up) || v(0, 0, -1);
  let best = null;
  let bestScore = Infinity;
  for (const e of world.enemies) {
    if (!canBeAbused(world, e)) continue;
    const rel = sub(e.pos, p.pos);
    const d = len(rel);
    if (d > range) continue;
    const cos = d > 1e-6 ? dot(scale(rel, 1 / d), fwd) : 1;
    const score = d + (1 - cos) * FACING_WEIGHT;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// Starts an Abuse on an enemy. `forced` skips the broken check (a parry on a pawn uses it).
export function startAbuse(world, enemy, { forced = false } = {}) {
  const p = world.player;
  if (!enemy || enemy.state === 'dead' || enemy.state === 'abused') return false;
  if (!forced && !openToAbuse(world, enemy)) return false;
  if (p.state === 'abuse' || p.state === 'dead') return false;
  // In a fraymotif's finale this may be the last Abuse, the one its ending grows out of.
  if (motifHook(world, 'abuseBegin', { enemy }) === true) return true;
  const pool = ABUSES[p.weapon];
  if (!pool || !pool.length) return false;
  // One she has not used on the last few.
  const last = (p.lastAbuse[p.weapon] ||= []);
  const choices = pool.filter((c) => !last.slice(-Math.ceil(pool.length / 2)).includes(c.clip));
  // The abuse-<weapon>-<n> scenarios force one clip.
  const clip = pool[world.debug.forceAbuse - 1] || world.rng.pick(choices);
  last.push(clip.clip);
  if (last.length > 9) last.shift();

  // Face to face.
  if (p.attack && p.attack.charging) emit(world, 'chargeCancel', { weapon: p.attack.weapon });
  p.attack = null;
  const toEnemy = planeDir(sub(enemy.pos, p.pos), p.up);
  if (toEnemy) p.facing = toEnemy;
  const fwd = planeDir(p.facing, p.up) || v(0, 0, -1);
  enemy.pos = add(p.pos, scale(fwd, FACE_DIST));
  enemy.vel = v();
  enemy.facing = scale(fwd, -1);
  enemy.state = 'abused';
  enemy.stateTime = 0;
  enemy.hasToken = false;
  enemy.wantsToken = false;

  // A fraymotif is running against the clock, or Rage Mode is: everything goes faster.
  const k = world.motif && (!world.motif.ending || p.rageMode) ? 1 / TUNING.abuse.motifRate : 1;
  p.abuse = {
    enemyId: enemy.id, clip: clip.clip, name: clip.name, time: 0, duration: clip.duration * k,
    hits: clip.hits.map((t) => t * k), next: 0, boom: clip.boom ?? -1,
    loop: clip.loop ? clip.loop.map((t) => t * k) : null, loops: 0, mashed: false, mashOver: false, overkill: 0, hitCount: 0, last: false, pace: k
  };
  p.idleTime = 0;
  setState(p, 'abuse');
  world.stats.abuses++;
  emit(world, 'abuseStart', { enemyId: enemy.id, clip: clip.clip, name: clip.name, duration: p.abuse.duration });
  return true;
}

// The whip fetches a broken enemy from across the floor, and the Abuse starts as it arrives.
function lasso(world, e) {
  const p = world.player;
  p.attack = null;
  setState(p, 'free');
  p.targetId = e.id;
  if (!startMove(world, 'P1', 'whip', { target: e })) return;
  p.lasso = { id: e.id, until: world.time + 1 };
}
function reel(world, p) {
  const e = findEnemy(world, p.lasso.id);
  if (!e || world.time > p.lasso.until || p.state === 'hurt') { p.lasso = null; return; }
  if (e.pull || dist(e.pos, p.pos) > TUNING.abuse.range) return;
  p.lasso = null;
  startAbuse(world, e);
}

// Ends an Abuse early or because the enemy is gone. No rewards.
function abortAbuse(world, enemy) {
  const p = world.player;
  const id = p.abuse ? p.abuse.enemyId : null;
  p.abuse = null;
  if (p.state === 'abuse') setState(p, 'free');
  if (enemy && enemy.state === 'abused') { enemy.state = 'flinch'; enemy.stateTime = 0; }
  emit(world, 'abuseEnd', { enemyId: id });
}

function finishAbuse(world, enemy) {
  const p = world.player;
  const id = enemy.id;
  const gain = TUNING.abuse.rage * (enemy.antagonized ? TUNING.abuse.antagonizedFactor : 1);
  p.abuse = null;
  setState(p, 'free');
  killEnemy(world, enemy, true);
  addRage(world, gain, enemy);
  p.idleTime = 0;
  emit(world, 'abuseEnd', { enemyId: id });
  motifHook(world, 'abuse', { enemy });
}

// Not one round bought: she gets it over with. On to just before the last blow, and the end after it is short.
// An explosion that was still to come goes off with that blow.
function skipToEnd(world, a) {
  const S = TUNING.abuse.skip, end = a.hits.length - 1, last = a.hits[end], left = a.duration - a.time;
  if (a.boom >= a.next) a.boom = end;
  a.time = Math.max(a.time, last - S.before * a.pace);
  a.duration = Math.min(a.duration, last + S.after * a.pace);
  a.next = end;
  emit(world, 'abuseSkip', { enemyId: a.enemyId, time: a.time, cut: left - (a.duration - a.time) });
}

// True while a press still counts: the MASH on the screen (ui/overkill.js).
export const mashOpen = (a) => !!a && !!a.loop && !a.mashOver && a.time <= a.loop[1];

// Presses during the first half raise the number, and one press in each round of the loop buys another round.
function mash(world, a, input, enemy) {
  if (!a.loop || a.mashOver) return;
  const pr = input.pressed;
  if ((pr.abuse || pr.light || pr.heavy) && a.time <= a.loop[1]) {
    a.mashed = a.mashed || a.time >= MASH_FROM * a.pace;
    a.overkill += TUNING.abuse.overkill.mash;
    emit(world, 'abuseMash', { overkill: a.overkill });
  }
  if (a.time < a.loop[1]) return;
  if (!a.mashed || a.loops >= TUNING.abuse.loops) {
    a.mashOver = true;
    if (!a.loops) skipToEnd(world, a);
    return;
  }
  a.time -= a.loop[1] - a.loop[0];
  a.loops++;
  a.mashed = false;
  a.next = a.hits.findIndex((t) => t > a.time);
  addRage(world, TUNING.abuse.loopRage, enemy);
  emit(world, 'abuseLoop', { enemyId: a.enemyId, time: a.time, back: a.loop[1] - a.loop[0] });
}

const canStart = (p) => p.state === 'free' || (p.state === 'attack' && !!p.attack && (p.attack.charging || p.attack.phase !== 'startup'));

// Raucous Ritardando's Annihilate comes out at once, even mid-swing, when there is Rage to pay for it.
const annihilateNow = (world, p) => world.motif && world.motif.id === 'raucous-ritardando' && !world.motif.ending
  && p.rage >= RITARDANDO.bladeCost && (p.state === 'attack' || p.state === 'block') && !(handsFull(world) && findBroken(world));

export function updateAbuse(world, input, dt) {
  const p = world.player;
  // A fraymotif holds her in its own ability (fury-fugue's mass Abuse, vengeful-vibrato's counter). It ends it.
  if (p.motifHold) return;
  if (!p.abuse) {
    if (p.state === 'abuse') setState(p, 'free');
    // A buffered press starts an Abuse when she is free, and cancels any attack that is past its wind-up.
    if (p.buffer && p.buffer.button === 'abuse' && (canStart(p) || annihilateNow(world, p))) {
      // A fraymotif may use the press for something of its own (true = used).
      if (motifHook(world, 'abusePress', { input }) === true) { p.buffer = null; return; }
      const target = findBroken(world);
      // Out of arm's reach, which only the whip allows: the lash fetches it first.
      if (target && dist(target.pos, p.pos) > TUNING.abuse.range) lasso(world, target);
      else if (target) startAbuse(world, target);
      if (target) p.buffer = null;
      // No one broken in reach: the press takes back the axe or the arrows in reach instead, or a card (hands.js, arrows.js,
      // sylladex.js). With full hands the axe comes last: it can only be refused.
      else if ((!handsFull(world) && takeAxe(world)) || takeArrows(world) || takeCard(world) || takeAxe(world)) p.buffer = null;
    }
    if (p.lasso) reel(world, p);
    return;
  }
  const a = p.abuse;
  const enemy = findEnemy(world, a.enemyId);
  if (p.state !== 'abuse' || !enemy || enemy.state === 'dead') {
    abortAbuse(world, enemy);
    return;
  }
  a.time += dt;
  // An Abuse is fighting, so Rage does not drain during a long mashed one.
  p.idleTime = 0;
  // She holds the pose; the enemy is pinned in front of her.
  const fwd = planeDir(p.facing, p.up) || v(0, 0, -1);
  enemy.pos = add(p.pos, scale(fwd, FACE_DIST));
  enemy.vel = v();
  while (a.next < a.hits.length && a.hits[a.next] <= a.time) {
    const last = a.next === a.hits.length - 1, O = TUNING.abuse.overkill;
    a.hitCount++;
    a.last = last;
    a.overkill += last ? Math.round(O.last * (1 + a.loops * O.lastPerLoop)) : Math.round(O.hit * (1 + a.hitCount * O.grow));
    emit(world, 'abuseHit', {
      enemyId: enemy.id,
      pos: v(enemy.pos.x, enemy.pos.y, enemy.pos.z),
      boom: a.next === a.boom,
      last,
      overkill: a.overkill,
    });
    if (last) world.hitstop = Math.max(world.hitstop, TUNING.abuse.lastHitstop);
    a.next++;
  }
  mash(world, a, input, enemy);   // after the blows: one may land right where the round ends
  if (a.time >= a.duration) finishAbuse(world, enemy);
}

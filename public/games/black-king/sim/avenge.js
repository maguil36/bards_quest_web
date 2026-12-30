// avenge.js: the guard, its parry, and the Tempest Tonic dodge. judgeHit decides what happens to each hit that
// reaches her. The guard: push the stick toward an attacker and click light once it glints red. A click within
// the weapon's guard.window of its blow parries; an earlier click only blocks, which wears the guard meter (p.guard). Empty,
// the meter breaks and she reels. One click per blow, the front only. Holding avenge does nothing on the ground; in
// Tempest Tonic it dodges on press instead. That press is remembered for input.buffer seconds, so it comes out as
// soon as she is free, even from the middle of a swing or a dodge.
import { sub, add, scale, dot, len, norm, flat, clone } from './vec.js';
import { emit, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES } from '../data/enemies.js';
import { setState, moveBasis } from './player.js';
import { reprojectFacing } from './gravity.js';
import { startAbuse } from './abuse.js';
import { motifHook } from './motifs/index.js';
import { flowUp } from './flow.js';
import { isAnchor } from './tow.js';
import { storeStick } from './targeting.js';

const DODGE_DEADZONE = 0.2;   // stick deflection below which the dodge goes straight back
const BLOWS = new Set(['windup', 'strike', 'charge']);


// Is the point `from` inside an arc of arcDeg degrees centred on her facing?
function inFront(p, from, arcDeg) {
  if (!from) return true;
  const rel = flat(sub(from, p.pos), p.up);
  const d = len(rel);
  const f = planeDir(p.facing, p.up);
  if (d < 1e-6 || !f) return true;
  return dot(scale(rel, 1 / d), f) >= Math.cos((arcDeg * Math.PI) / 360);
}

const isAttack = (b) => !!b && (b.button === 'light' || b.button === 'heavy');

function dropCharge(world, p) {
  if (p.attack && p.attack.charging) emit(world, 'chargeCancel', { weapon: p.attack.weapon });
}

// Takes `n` off the guard meter. Empty: it breaks.
function wear(world, p, n) {
  p.guard = Math.max(0, (p.guard ?? 1) - n);
  p.guardUsed = world.time;
  if (p.guard > 0 || p.guardDown) return false;
  p.guardDown = true;
  emit(world, 'guardBreak', {});
  return true;
}

// The meter comes back a little after the last blow, never while the guard is up.
function mend(world, p, dt) {
  const G = TUNING.guard;
  if (p.state !== 'block' && world.time - (p.guardUsed ?? -Infinity) > G.wait) p.guard = Math.min(1, (p.guard ?? 1) + G.regen * dt);
  if (p.guardDown && p.guard >= G.back) p.guardDown = false;
}

// The guard gave way: she reels for a moment, open to everything.
function reel(world, p) {
  p.attack = null;
  p.riposte = null;
  setState(p, 'hurt');
  p.stateTime = TUNING.player.hurtTime - TUNING.guard.reel;
}

function releaseBlock(world, p) {
  p.stance = null;
  setState(p, 'free');
}

// Free, in any phase of an attack (start-up and active too), or holding a charge. Not while a fraymotif holds her.
const canDodge = (p) => (p.state === 'free' || p.state === 'attack') && !p.motifHold;

function startDodge(world, p, input) {
  dropCharge(world, p);
  p.attack = null;
  p.buffer = null;
  p.chain = null;
  emit(world, 'dodgeStart', {});
  // Like walking, the dodge follows the camera. With no direction held she hops back.
  const { forward, right } = moveBasis(p, input.moveLook || input.look);
  const m = input.move;
  const dir = Math.hypot(m.x, m.y) > DODGE_DEADZONE
    ? norm(add(scale(right, m.x), scale(forward, m.y)))
    : scale(planeDir(p.facing, p.up) || forward, -1);
  const vy = dot(p.vel, p.up);
  p.vel = add(scale(dir, TUNING.dodge.speed), scale(p.up, vy));
  p.dodgeTime = 0;
  p.dodgeScored = false;
  setState(p, 'dodge');
}

export function updateAvenge(world, input, dt) {
  const p = world.player;
  mend(world, p, dt);
  if (p.dodgeRecover > 0) p.dodgeRecover = Math.max(0, p.dodgeRecover - dt);
  // A dodge press is remembered before the dodge's own early return, so one made mid-dodge still comes out after it.
  const tonic = !!world.motif && world.motif.id === 'tempest-tonic';
  if (tonic && input.pressed.avenge) p.dodgeUntil = world.time + TUNING.input.buffer;
  if (p.state === 'dodge') {
    p.dodgeTime += dt;
    // The recovery stops dodge from being pressed nonstop for free immunity.
    if (p.dodgeTime >= TUNING.dodge.time) { setState(p, 'free'); p.dodgeRecover = TUNING.dodge.recover; }
    return;
  }
  if (p.parrying && throughParry(world, p)) return;
  // In Tempest Tonic, avenge is a dodge on press and never a guard.
  if (tonic) {
    if (p.state === 'block') releaseBlock(world, p);
    if (p.dodgeUntil >= world.time && p.dodgeRecover <= 0 && canDodge(p)) {
      startDodge(world, p, input);
      p.dodgeUntil = -1;
    }
    return;
  }
  updateGuard(world, input, dt);
}

// The parry move plays (nothing reaches her: judgeHit), then the Abuse of the one she parried starts. True while it lasts.
function throughParry(world, p) {
  if (p.state === 'block' && world.time < p.parrying.until) return true;
  const e = findEnemy(world, p.parrying.id), up = p.state === 'block';
  p.parrying = null;
  if (!up) return false;
  if (e && startAbuse(world, e, { forced: true })) return true;
  releaseBlock(world, p);
  return true;
}

const riposteOpen = (world, p) => !!p.riposte
  && world.time <= p.riposte.until
  && (findEnemy(world, p.riposte.id) || { state: 'dead' }).state !== 'dead';

// How well the weapon in her hands guards: `window` s before the blow a click parries, `cost` what a block takes.
export const guardOf = (p) => WEAPONS[p.weapon].guard;
const cost = (p, blow) => (TUNING.parry[blow] * guardOf(p).cost) / TUNING.parry.block;

// What a click answers: the blow or shot that lands next among those the stick points at. A blow counts from its glint on.
function parryTarget(world, p) {
  if (!p.stick) return null;
  const R = TUNING.parry, cone = Math.cos((R.cone * Math.PI) / 180);
  const toward = (pos) => { const d = planeDir(sub(pos, p.pos), p.up); return !d || dot(d, p.stick) >= cone; };
  let best = null;
  const offer = (pos, left) => { if (!best || left < best.left) best = { pos: clone(pos), left: Math.max(0, left) }; };
  for (const e of world.enemies) {
    const left = ((e.ai && e.ai.blowAt) ?? -Infinity) - world.time;
    if (left < -R.slack || !BLOWS.has(e.state) || !e.ai.told || e.ai.hitDone) continue;
    if (len(sub(e.pos, p.pos)) <= R.range && toward(e.pos)) offer(e.pos, left);
  }
  for (const s of world.projectiles) {
    if (s.owner === 'player') continue;
    const to = sub(p.pos, s.pos), speed = len(s.vel), d = len(to);
    if (speed < 1e-6 || dot(s.vel, to) <= 0 || d / speed > R.shotLead) continue;
    if (toward(s.pos)) offer(s.pos, d / speed);
  }
  return best;
}

// She turns to it and stands ready until the blow is due. It breaks off any swing.
function takeStance(world, p, t) {
  dropCharge(world, p);
  p.attack = null;
  p.buffer = null;
  p.blockTime = 0;
  p.stance = { until: world.time + t.left + TUNING.parry.slack, spent: false };
  setState(p, 'block');
  const d = planeDir(sub(t.pos, p.pos), p.up);
  if (d) { p.facing = d; reprojectFacing(p); }
}

// The blow of this stance has come: she stands a moment longer, and the next blow takes a click of its own.
function spend(world, p) {
  if (!p.stance) return;
  p.stance.spent = true;
  p.stance.until = world.time + TUNING.parry.recover;
  p.blockTime = guardOf(p).window;
}

// A click with the stick toward an attacker that has glinted is the guard. Any other click is an attack (combat.js).
function updateGuard(world, input, dt) {
  const p = world.player;
  storeStick(p, input);
  const click = !!p.buffer && p.buffer.button === 'light' && !p.flying && !p.guardDown;
  const t = click ? parryTarget(world, p) : null;
  if (p.state === 'block') {
    if (t && (!p.stance || p.stance.spent)) { takeStance(world, p, t); return; }
    if (isAttack(p.buffer)) {
      // free this step: combat.js takes the press as the counter
      if (riposteOpen(world, p)) { releaseBlock(world, p); return; }
      p.buffer = null;   // more clicks do nothing
    }
    p.blockTime += dt;
    if (!p.stance || world.time >= p.stance.until) releaseBlock(world, p);
    return;
  }
  if (t && (p.state === 'free' || p.state === 'attack')) takeStance(world, p, t);
}

// Decides a hit on her. Mutates hit.amount when blocked. Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'.
export function judgeHit(world, hit) {
  const p = world.player;
  const pos = clone(hit.from || p.pos);
  if (p.parrying) { hit.amount = 0; return 'immune'; }
  // A fraymotif may decide the hit itself by answering with a verdict.
  const verdict = motifHook(world, 'judge', { hit });
  if (verdict) return verdict;
  if (p.state === 'dodge') {
    // Only the first hit in a dodge can be perfect, so one dodge cannot pay out twice.
    const perfect = !p.dodgeScored && p.dodgeTime <= TUNING.dodge.perfectWindow;
    p.dodgeScored = true;
    p.counter = Math.max(p.counter, TUNING.dodge.counterTime);
    const sourceId = hit.sourceId ?? null;
    emit(world, 'dodge', { perfect, sourceId });
    motifHook(world, 'dodge', { perfect, sourceId });
    return 'dodged';
  }
  // Ninja run: shots from the front are deflected for free. Melee is not blocked.
  if (hit.projectile && p.ninja && inFront(p, hit.from, TUNING.ninja.arc)) {
    emit(world, 'deflect', { mode: 'run', weapon: p.weapon, pos });
    return 'immune';
  }
  if (p.state !== 'block') return 'hit';
  if (!inFront(p, hit.from, TUNING.parry.arc)) return 'hit';   // the stance faces one way
  if (hit.projectile) return guardShot(world, p, hit, pos);
  return guardMelee(world, p, hit, pos);
}

// A shot on the guard: parried inside the window (it goes back), else deflected for no damage.
function guardShot(world, p, hit, pos) {
  if (p.blockTime < guardOf(p).window) {
    parried(world, p);
    emit(world, 'parry', { projectile: true, weapon: p.weapon, enemyId: hit.sourceId ?? null, pos });
    return 'parried';
  }
  hit.amount = 0;
  emit(world, 'deflect', { mode: 'guard', weapon: p.weapon, pos });
  spend(world, p);
  if (wear(world, p, cost(p, 'shot'))) reel(world, p);
  return 'blocked';
}

// A parry: the meter is full again, and it counts as a clean blow.
function parried(world, p) {
  p.guard = 1;
  flowUp(world);
  spend(world, p);
}

// A melee hit on the guard: parried inside the window, else stopped dead. She turns to it, is pushed back a little,
// and a small attacker bounces off.
function guardMelee(world, p, hit, pos) {
  if (p.blockTime < guardOf(p).window && parryMelee(world, p, hit)) return 'parried';
  const A = TUNING.avenge, e = findEnemy(world, hit.sourceId);
  hit.amount = 0;
  const f = planeDir(sub(pos, p.pos), p.up) || planeDir(p.facing, p.up);
  if (f) {
    p.facing = f;
    reprojectFacing(p);
    p.vel = add(p.vel, scale(f, -A.blockPush));
    if (e && ENEMIES[e.type].squad) e.vel = add(scale(f, A.recoil), scale(p.up, dot(e.vel, p.up)));
  }
  emit(world, 'blocked', { weapon: p.weapon, pos, enemyId: hit.sourceId ?? null });
  spend(world, p);
  const big = !!e && isAnchor(e);
  if (wear(world, p, cost(p, big ? 'big' : 'block'))) reel(world, p);
  return 'blocked';
}

function parryMelee(world, p, hit) {
  const e = findEnemy(world, hit.sourceId);
  if (!e || e.state === 'dead') return false;
  parried(world, p);
  emit(world, 'parry', { enemyId: e.id, pos: clone(e.pos), weapon: p.weapon });
  world.hitstop = Math.max(world.hitstop, TUNING.avenge.parryStop);
  const rule = (ENEMIES[e.type] || {}).parry ?? 'counter';
  // A small one is thrown off its feet by the parry itself, and the Abuse takes over from there.
  if (rule === 'abuse') {
    p.parrying = { id: e.id, until: world.time + TUNING.avenge.parryTime };
    e.state = 'flinch';
    e.stateTime = 0;
    return true;
  }
  // Counter: stagger the enemy and open a counter window for her.
  e.state = 'flinch';
  e.stateTime = 0;
  p.counter = TUNING.avenge.counterTime;
  p.riposte = { id: e.id, until: world.time + TUNING.avenge.counterTime };
  return true;
}

// avenge.js: the guard, its parry, and the dodge. judgeHit decides what happens to each hit that reaches her.
// The guard: push the stick toward an attacker and click light once it glints red. A click within the weapon's
// guard.window of its blow parries; an earlier click only blocks, which wears the guard meter (p.guard). Empty, the
// meter breaks and she reels. One click per blow, the front only. The guard does not use Shift.
// The dodge is Shift (avenge), and only while Tempest Tonic runs (its finale and ending too). Outside it Shift does
// nothing but slow a fall in the air (player.js). In the motif a press dodges anywhere: on the floor, a wall or the
// ceiling, in the air, even from the middle of a swing, a charge, a block or a hurt. A press made during a dodge or the
// wait after it is kept until that is over, so no press is lost. A dodge costs TUNING.dodge.cost Rage. With less Rage
// there is none, and the HUD says so; in debug mode it is free. Every attack she gets out of the way of is one dodged:
// one under way when she sets off, or one that begins during the dodge or its wait. It counts once and cannot hurt her
// until it is over. tryDodge is the one place a dodge starts.
import { sub, add, scale, dot, len, norm, flat, clone } from './vec.js';
import { emit, alive, findEnemy, planeDir } from './common.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { ENEMIES } from '../data/enemies.js';
import { setState, moveBasis } from './player.js';
import { reprojectFacing } from './gravity.js';
import { startAbuse } from './abuse.js';
import { motifHook } from './motifs/index.js';
import { flowUp } from './flow.js';
import { spendRage } from './rage.js';
import { isAnchor } from './tow.js';
import { storeStick } from './targeting.js';

const DODGE_DEADZONE = 0.2;   // stick deflection below which the dodge goes straight back
const BLOWS = new Set(['windup', 'strike', 'charge']);
const BLOW_LASTS = 0.1;   // s after its moment that a blow can still land
const BROKEN_OFF = new Set(['flinch', 'launched', 'dazed', 'abused', 'towed', 'disarmed', 'stagger']);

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
const inTonic = (world) => world.motif?.id === 'tempest-tonic';

function dropCharge(world, p) {
  if (p.attack && p.attack.charging) emit(world, 'chargeCancel', { weapon: p.attack.weapon });
}

// Takes `n` off the guard meter for a blow of enemy `id`. Empty: it breaks.
function wear(world, p, n, id) {
  p.guard = Math.max(0, (p.guard ?? 1) - n);
  p.guardUsed = world.time;
  if (p.guard > 0 || p.guardDown) return false;
  p.guardDown = true;
  emit(world, 'guardBreak', { by: findEnemy(world, id)?.type ?? null });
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

// Whether a dodge may start now. Free, in any phase of an attack, holding a charge, or reeling from a blow. Not while
// she drifts (zero gravity has its own Shift), a fraymotif holds or stages her, she is dead or in an Abuse, or she is
// parrying.
const dodgeFree = (p) => {
  if (p.drifting || p.motifHold || p.staged || p.parrying || p.state === 'dead' || p.state === 'abuse') return false;
  return p.state === 'free' || p.state === 'attack' || p.state === 'hurt';
};

// A blow that has glinted and is still to come, in s from now, or null.
const blowIn = (world, e) => (BLOWS.has(e.state) && e.ai && e.ai.told && !e.ai.hitDone ? e.ai.blowAt - world.time : null);

// Whether a blow, a shot or a spell of this enemy is still to come: from the start of its wind-up.
// A blessing is no attack.
const coming = (e) => alive(e) && BLOWS.has(e.state) && !!e.ai && !e.ai.hitDone && e.ai.spell !== 'bless';
// Shooters, spells and a charge reach her from anywhere.
const reachesFar = (e) => !!ENEMIES[e.type]?.shots || !!e.ai.spell || e.ai.attack === 'charge';

// What is coming at her: { id: who does it, shot, left: s until it lands, Infinity while that is not known }.
// A dodge gets her out of the way of all of it, wherever she looks.
export function threats(world) {
  const p = world.player, D = TUNING.dodge, out = [];
  for (const e of world.enemies) {
    if (!coming(e) || (!reachesFar(e) && len(sub(e.pos, p.pos)) > TUNING.parry.range)) continue;
    const left = blowIn(world, e);
    out.push({ id: e.id, shot: null, left: left === null ? Infinity : Math.max(0, left) });
  }
  for (const s of world.projectiles) {
    if (s.owner === 'player' || s.passed) continue;
    const to = add(sub(p.pos, s.pos), scale(p.up, TUNING.player.height / 2)), speed = len(s.vel);
    if (speed < 1e-6) continue;
    const left = dot(s.vel, to) / (speed * speed);
    if (left <= 0 || left > D.shotLead || len(sub(to, scale(s.vel, left))) > D.shotPast + (s.radius || 0)) continue;
    out.push({ id: s.owner, shot: s, left });
  }
  return out;
}

// One attack dodged: whoever made it is open to a counter. The same enemy counts once in one dodge,
// and one attack (`t`) once.
function scoreDodge(world, p, id, perfect, t = null) {
  if (t) { if (t.scored) return; t.scored = true; }
  if (p.evaded.includes(id)) return;
  p.evaded.push(id);
  p.idleTime = 0;   // she is fighting: her Rage does not fade
  p.counter = Math.max(p.counter, TUNING.dodge.counterTime);
  emit(world, 'dodge', { perfect, sourceId: id });
  motifHook(world, 'dodge', { perfect, sourceId: id });
}

// Takes note of what is coming at her: an attack she dodges cannot hurt her until it is over (settleDodges, judgeHit).
// While an entry for an enemy is in the list, the later blows and shots of that attack are covered by it.
function evade(world, p) {
  const slow = Math.max(0.1, world.enemyTimeScale);
  for (const t of threats(world)) {
    if (p.evading.some((o) => (o.shot ? o.shot === t.shot : o.id === t.id))) continue;
    p.evading.push({
      ...t, due: world.time + t.left, until: world.time + TUNING.dodge.holds / slow,
      perfect: t.left <= TUNING.dodge.perfectWindow, struck: false, scored: false
    });
  }
}

// What this enemy has in the air goes past her.
function missWith(world, id) {
  for (const s of world.projectiles) if (s.owner === id) s.passed = true;
}

// Each attack she dodged counts once, when its first blow has gone by (a shooter's, when its last shot is out), and
// stays in the list, harmless, until it is over. Its shots still in the air then go past her, however long they fly, so
// the list is free for the enemy's next attack. One that is broken off does not count.
function settleDodges(world, p) {
  if (!p.evading.length) return;
  const now = world.time;
  p.evading = p.evading.filter((t) => {
    if (now >= t.until) return false;
    if (t.shot) {
      if (now < t.due) return true;
      t.shot.passed = true;   // hopping straight back keeps her on its line: dodged is dodged, so it goes past her
      scoreDodge(world, p, t.id, t.perfect, t);
      return false;
    }
    const e = findEnemy(world, t.id);
    if (!alive(e)) { missWith(world, t.id); return false; }
    if (BROKEN_OFF.has(e.state)) { t.struck = false; return true; }   // a heavy shrugs it off, and goes on with its blow
    if (BLOWS.has(e.state)) {
      t.struck = t.struck || e.state !== 'windup';
      if (e.state === 'windup') t.cast = e.ai.castCd;
      const left = blowIn(world, e);
      if (left !== null && left > 0) t.due = now + left;   // slowed enemies are later than they were going to be
      else if (now >= t.due + BLOW_LASTS) scoreDodge(world, p, t.id, t.perfect, t);
      return true;
    }
    // It did all it had. A bishop's spell counts only if it was cast: release() sets castCd anew, so an interrupted one does not.
    if (t.struck || (e.type === 'bishop' && e.ai.castCd > t.cast)) scoreDodge(world, p, t.id, t.perfect, t);
    missWith(world, t.id);
    return !!e.ai.shock;   // a slam's shockwave runs on after it
  });
}

// With no direction held she hops away from the nearest attacker, wherever she looks. Nobody: null (straight back).
function hopAway(world, p) {
  let from = null, near = Infinity;
  for (const t of p.evading) {
    const e = findEnemy(world, t.id), d = alive(e) ? len(sub(e.pos, p.pos)) : Infinity;
    if (d < near) { near = d; from = e; }
  }
  return from && planeDir(sub(p.pos, from.pos), p.up);
}

function startDodge(world, p, input) {
  dropCharge(world, p);
  p.attack = null;
  p.buffer = null;
  p.chain = null;
  emit(world, 'dodgeStart', {});
  p.dodgeTime = 0;
  p.evaded = [];
  // p.evading is not emptied: an attack dodged before and still going stays in it.
  evade(world, p);
  // Like walking, the dodge follows the camera. With no direction held she hops away from whoever is attacking her.
  const { forward, right } = moveBasis(p, input.moveLook || input.look);
  const m = input.move;
  const dir = Math.hypot(m.x, m.y) > DODGE_DEADZONE
    ? norm(add(scale(right, m.x), scale(forward, m.y)))
    : hopAway(world, p) || scale(planeDir(p.facing, p.up) || forward, -1);
  const vy = dot(p.vel, p.up);
  p.vel = add(scale(dir, TUNING.dodge.speed), scale(p.up, vy));
  setState(p, 'dodge');
}

// The one way a dodge starts, and only called in Tempest Tonic. Not allowed: the press is dropped with no word. Too little
// Rage: no dodge, and noRage tells the HUD. In debug mode (world.debug.freeDodge) it takes none.
function tryDodge(world, p, input) {
  if (!dodgeFree(p)) return;
  if (!world.debug.freeDodge && !spendRage(world, TUNING.dodge.cost)) { emit(world, 'noRage', { why: 'dodge' }); return; }
  startDodge(world, p, input);
}

export function updateAvenge(world, input, dt) {
  const p = world.player, tonic = inTonic(world);
  mend(world, p, dt);
  // In the dodge and the wait after it, an attack that begins now is dodged too.
  if (p.state === 'dodge' || p.dodgeRecover > 0) evade(world, p);
  settleDodges(world, p);
  if (p.dodgeRecover > 0) p.dodgeRecover = Math.max(0, p.dodgeRecover - dt);
  // A press is remembered for input.buffer s, and through the dodge she is in and the wait after it.
  // The motif's end drops it.
  const waiting = p.dodgeUntil >= world.time && (p.state === 'dodge' || p.dodgeRecover > 0);
  if (!tonic) p.dodgeUntil = -1;
  else if (input.pressed.avenge || waiting) p.dodgeUntil = world.time + TUNING.input.buffer;
  if (p.state === 'dodge') {
    p.dodgeTime += dt;
    // The recovery stops dodge from being pressed nonstop for free immunity.
    if (p.dodgeTime >= TUNING.dodge.time) { setState(p, 'free'); p.dodgeRecover = TUNING.dodge.recover; }
    return;
  }
  if (p.parrying && throughParry(world, p)) return;
  if (!tonic) { updateGuard(world, input, dt); return; }
  // Here avenge is a dodge and there is no guard: a stance that was up ends.
  if (p.state === 'block') releaseBlock(world, p);
  if (p.dodgeRecover <= 0 && p.dodgeUntil >= world.time) { p.dodgeUntil = -1; tryDodge(world, p, input); }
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
  // The attack this hit belongs to: a shot is its own, a blow is its enemy's.
  const t = p.evading.find((o) => (o.shot ? o.shot === hit.shot : o.id === (hit.sourceId ?? null))) || null;
  if (p.state === 'dodge') {
    scoreDodge(world, p, hit.sourceId ?? null, p.dodgeTime <= TUNING.dodge.perfectWindow, t);
    return 'dodged';
  }
  // An attack she dodged does not hurt her after the dodge either. In the guard, what the guard faces is the guard's.
  if (t && !(p.state === 'block' && inFront(p, hit.from, TUNING.parry.arc))) {
    scoreDodge(world, p, t.id, t.perfect, t);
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
  if (wear(world, p, cost(p, 'shot'), hit.sourceId)) reel(world, p);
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
  if (wear(world, p, cost(p, big ? 'big' : 'block'), hit.sourceId)) reel(world, p);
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

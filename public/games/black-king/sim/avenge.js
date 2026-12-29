// avenge.js: guard, counter, parry and the Tempest Tonic dodge. judgeHit decides what happens to each hit that reaches her.
// There are two guards. TUNING.avenge.hold picks which one runs: false (the default) is the new one, as in Metal Gear Rising.
// The new guard: push the stick toward an attacker and click light once it glints red. A click within avenge.parryWindow of
// its blow parries; an earlier click only blocks, which wears the meter and earns no counter. One click per blow, the front
// only, and Shift does nothing on the ground (updateRising, the parry section below).
// The held guard (hold true, off for now):
// Held (p.guardHeld): nothing gets through, from any side, also in the middle of a swing: the swing breaks off and the blow
// meets the guard. With no blow the swing plays to its end. Every blow, and every press, wears the guard meter (p.guard).
// Empty, the guard breaks: she reels, and it stays down for a while (p.guardDown).
// An attack just after a block is a counter (p.riposte, combat.js). Clicked while the blow is still on its way it is too
// early: nothing happens, and that blow gives no counter.
// Pressed just before the blow (the enemy glints red, event 'tell'): a parry, which fills the meter and, once the parry move
// has played (p.parrying), goes on into an Abuse on small ones. A short tap is enough: the guard then stays up for the whole
// parry window. A press that parries nothing shuts the window for a moment, so tapping away parries nothing.
import { v, sub, add, scale, dot, len, norm, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { setState, moveBasis } from './player.js';
import { reprojectFacing } from './gravity.js';
import { startAbuse } from './abuse.js';
import { motifHook } from './motifs/index.js';
import { flowUp } from './flow.js';
import { isAnchor } from './tow.js';
import { storeStick } from './targeting.js';

const DODGE_DEADZONE = 0.2;   // stick deflection below which the dodge goes straight back

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const findEnemy = (world, id) => world.enemies.find((e) => e.id === id) || null;
const copyV = (a) => v(a.x, a.y, a.z);

function planeDir(vec, up) {
  const f = flat(vec, up);
  const l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
}

// Is the point `from` inside an arc of arcDeg degrees centred on her facing?
function inFront(p, from, arcDeg) {
  if (!from) return true;
  const rel = flat(sub(from, p.pos), p.up);
  const d = len(rel);
  const f = planeDir(p.facing, p.up);
  if (d < 1e-6 || !f) return true;
  return dot(scale(rel, 1 / d), f) >= Math.cos((arcDeg * Math.PI) / 360);
}

// Free, in an attack's recovery, or holding a charge (which the guard then drops).
const canAct = (p) => p.state === 'free' || (p.state === 'attack' && !!p.attack && (p.attack.charging || (p.attack.phase === 'recovery' && !p.attack.queued)));
// A fresh press breaks off any swing. Holding waits for its end, so she can attack with the guard key down.
const canBreakOff = (p) => p.state === 'attack' && !!p.attack;
const isAttack = (b) => !!b && (b.button === 'light' || b.button === 'heavy');

// Where the guard should face: an enemy winding up or striking, else a shot coming at her, else the nearest enemy.
function guardTarget(world, p) {
  const A = TUNING.avenge;
  let best = null, bestD = Infinity;
  for (const e of world.enemies) {
    if (e.state !== 'windup' && e.state !== 'strike') continue;
    const d = len(flat(sub(e.pos, p.pos), p.up));
    if (d < bestD) { best = e.pos; bestD = d; }
  }
  if (best) return best;
  for (const s of world.projectiles) {
    if (s.owner === 'player') continue;
    const toHer = sub(p.pos, s.pos);
    const d = len(toHer);
    if (d > A.shotAimRange || dot(s.vel, toHer) <= 0) continue;
    if (d < bestD) { best = s.pos; bestD = d; }
  }
  if (best) return best;
  for (const e of world.enemies) {
    if (e.state === 'dead') continue;
    const d = len(flat(sub(e.pos, p.pos), p.up));
    if (d <= A.aimRange && d < bestD) { best = e.pos; bestD = d; }
  }
  return best;
}

// Snaps her facing to the guard target, so the guard always faces the danger.
function aimGuard(world, p) {
  const t = guardTarget(world, p);
  if (!t) return;
  const d = planeDir(sub(t, p.pos), p.up);
  if (!d) return;
  p.facing.x = d.x; p.facing.y = d.y; p.facing.z = d.z;
  reprojectFacing(p);
}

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
  p.blocking = false;
  p.riposte = null;
  setState(p, 'hurt');
  p.stateTime = TUNING.player.hurtTime - TUNING.guard.reel;
}

// `press`: a fresh press, which opens the parry window unless the last one was wasted. Holding on never does.
function enterBlock(world, p, press = false) {
  dropCharge(world, p);
  p.attack = null;
  const open = press && world.time >= (p.parryShut ?? 0);
  p.blockTime = open ? 0 : TUNING.avenge.parryWindow;
  p.parryTry = open;
  p.blocking = true;
  setState(p, 'block');
  aimGuard(world, p);
}

function releaseBlock(world, p) {
  p.blocking = false;
  p.stance = null;
  setState(p, 'free');
}

function startDodge(world, p, input) {
  dropCharge(world, p);
  p.attack = null;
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
  p.blocking = false;
  setState(p, 'dodge');
}

export function updateAvenge(world, input, dt) {
  const p = world.player;
  mend(world, p, dt);
  // A press made during hit-stop or a stagger can arrive as a hold only: it still counts, but it breaks off no swing.
  const press = !!input.pressed.avenge || (!!input.held.avenge && !p.guardWas && p.state !== 'attack');
  p.guardWas = !!input.held.avenge;
  if (press) p.guardPress = world.time;
  if (p.dodgeRecover > 0) p.dodgeRecover = Math.max(0, p.dodgeRecover - dt);
  if (p.state === 'dodge') {
    p.dodgeTime += dt;
    // The recovery stops dodge from being pressed nonstop for free immunity.
    if (p.dodgeTime >= TUNING.dodge.time) { setState(p, 'free'); p.dodgeRecover = TUNING.dodge.recover; }
    return;
  }
  // In Tempest Tonic, avenge is a dodge on press and never a guard.
  const dodges = !!world.motif && world.motif.id === 'tempest-tonic';
  if (!dodges && rising()) { updateRising(world, input, dt); return; }
  // Held avenge is the guard. It comes up out of a hurt too.
  const held = !!input.held.avenge;
  p.guardHeld = held && !dodges && !p.flying && !p.guardDown;
  if (p.parrying && throughParry(world, p)) return;
  if (p.state === 'block') {
    // Tapped again behind the guard she already has up: a new try at a parry.
    if (press) {
      wear(world, p, Math.min(TUNING.guard.press, p.guard * 0.5));
      if (p.parryTry) { wasted(world, p); p.blockTime = TUNING.avenge.parryWindow; }   // twice for one blow: mashing
      else enterBlock(world, p, true);
    }
    behindGuard(world, p, held, dt);
    return;
  }
  if (dodges) {
    if (input.pressed.avenge && p.dodgeRecover <= 0 && canAct(p)) startDodge(world, p, input);
    return;
  }
  if (p.flying || p.guardDown) return;
  if (press) wear(world, p, Math.min(TUNING.guard.press, (p.guard ?? 1) * 0.5));   // a press alone never breaks it
  if (press && canBreakOff(p)) { enterBlock(world, p, true); return; }
  if (!held) return;
  const reeling = p.state === 'hurt' && p.stateTime >= TUNING.avenge.hurtGuard;   // one blow may land, not a second
  const idle = p.state === 'free' || (p.state === 'attack' && !!p.attack && p.attack.charging);
  // Pressed a moment ago, while she could not raise it: that still counts as the press.
  if (reeling || (idle && (!isAttack(p.buffer) || blowComing(world, p)))) enterBlock(world, p, world.time - (p.guardPress ?? -1) < TUNING.input.buffer);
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

// Is a blow on its way? Someone near her with a melee attack is winding up or striking.
function blowComing(world, p) {
  return world.enemies.some((e) => (e.state === 'windup' || e.state === 'strike') && (ENEMIES[e.type] || {}).parry !== 'reflect'
    && len(sub(e.pos, p.pos)) <= TUNING.avenge.answerRange);
}
const riposteOpen = (world, p) => !!p.riposte && world.time <= p.riposte.until && (findEnemy(world, p.riposte.id) || { state: 'dead' }).state !== 'dead';

// In the guard. A click goes out at once as a counter, or as a plain attack when nothing is coming. With a blow on its way it
// is too early, and spoils that blow's counter.
function behindGuard(world, p, held, dt) {
  if (isAttack(p.buffer)) {
    if (riposteOpen(world, p) || !blowComing(world, p)) { releaseBlock(world, p); return; }   // free this step: combat.js takes the press
    tooEarly(world, p);
  }
  const was = p.blockTime;
  if (!held && was >= TUNING.avenge.parryWindow) { releaseBlock(world, p); return; }
  p.blockTime += dt;
  if (p.parryTry && p.blockTime >= TUNING.avenge.parryWindow) wasted(world, p);
  aimGuard(world, p);
}

// A press that parried nothing: the next ones, for a while, open no window.
function wasted(world, p) {
  p.parryTry = false;
  p.parryShut = world.time + TUNING.guard.whiffLock;
}

function tooEarly(world, p) {
  p.buffer = null;
  if (world.time - (p.spoiled ?? -Infinity) > TUNING.avenge.spoil) emit(world, 'tooEarly', {});
  p.spoiled = world.time;
}

// A blow that finds her in mid-swing with the guard held. A long finisher takes it in its stride from a small enemy
// ('stands'); any other swing gives way to the guard, and a click that was waiting for the next swing came too early.
function guardSwing(world, p, stands) {
  if (stands) return;
  const early = p.attack.queued || isAttack(p.buffer);
  enterBlock(world, p);   // no parry: that takes a press
  if (early) tooEarly(world, p);
}

// ---------- the guard of Metal Gear Rising (TUNING.avenge.hold is false) ----------

const rising = () => !TUNING.avenge.hold;
const BLOWS = new Set(['windup', 'strike', 'charge']);

// What a click answers: the blow or shot that lands next among those the stick points at. A blow counts from its glint on.
function parryTarget(world, p) {
  if (!p.stick) return null;
  const R = TUNING.parry, cone = Math.cos((R.cone * Math.PI) / 180);
  const toward = (pos) => { const d = planeDir(sub(pos, p.pos), p.up); return !d || dot(d, p.stick) >= cone; };
  let best = null;
  const offer = (pos, left) => { if (!best || left < best.left) best = { pos: copyV(pos), left: Math.max(0, left) }; };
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
  p.blocking = true;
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
  p.blockTime = TUNING.avenge.parryWindow;
}

// A click with the stick toward an attacker that has glinted is the guard. Any other click is an attack (combat.js).
function updateRising(world, input, dt) {
  const p = world.player;
  p.guardHeld = false;
  if (p.parrying && throughParry(world, p)) return;
  storeStick(p, input);
  const click = !!p.buffer && p.buffer.button === 'light' && !p.flying && !p.guardDown;
  const t = click ? parryTarget(world, p) : null;
  if (p.state === 'block') {
    if (t && (!p.stance || p.stance.spent)) { takeStance(world, p, t); return; }
    if (isAttack(p.buffer)) {
      if (riposteOpen(world, p)) { releaseBlock(world, p); return; }   // free this step: combat.js takes the press as the counter
      p.buffer = null;   // more clicks do nothing
    }
    p.blockTime += dt;
    if (!p.stance || world.time >= p.stance.until) releaseBlock(world, p);
    return;
  }
  if (t && (p.state === 'free' || p.state === 'attack')) takeStance(world, p, t);
}

// Decides a hit on her. Mutates hit.amount when blocked. Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'.
// stands: she is in a move that this blow cannot stop (combat.js).
export function judgeHit(world, hit, stands = false) {
  const p = world.player;
  const pos = copyV(hit.from || p.pos);
  if (p.parrying) { hit.amount = 0; return 'immune'; }
  const swinging = p.state === 'attack' && !!p.attack && !!p.guardHeld;
  if (swinging) guardSwing(world, p, stands);
  // The step in which a move ended: she is free, and the guard would only come up in the next one.
  else if (p.guardHeld && p.state === 'free') enterBlock(world, p);
  // A fraymotif may decide the hit itself by answering with a verdict.
  const verdict = motifHook(world, 'judge', { hit, front: true });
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
  if (swinging && stands) {
    hit.amount = 0;
    emit(world, hit.projectile ? 'deflect' : 'blocked', { mode: 'guard', weapon: p.weapon, pos, enemyId: hit.sourceId ?? null });
    if (wear(world, p, hit.projectile ? TUNING.guard.shot : TUNING.guard.block)) reel(world, p);
    return 'blocked';
  }
  if (p.state !== 'block') return 'hit';
  if (rising() && !inFront(p, hit.from, TUNING.parry.arc)) return 'hit';   // the stance faces one way
  if (hit.projectile) return guardShot(world, p, hit, pos);
  return guardMelee(world, p, hit, pos);
}

// A shot on the guard: parried inside the window (it goes back), else deflected for no damage.
function guardShot(world, p, hit, pos) {
  if (p.blockTime < TUNING.avenge.parryWindow) {
    parried(world, p);
    emit(world, 'parry', { projectile: true, weapon: p.weapon, enemyId: hit.sourceId ?? null, pos });
    return 'parried';
  }
  hit.amount = 0;
  emit(world, 'deflect', { mode: 'guard', weapon: p.weapon, pos });
  spend(world, p);
  if (wear(world, p, rising() ? TUNING.parry.shot : TUNING.guard.shot)) reel(world, p);
  return 'blocked';
}

// A parry: the meter is full again, and it counts as a clean blow.
function parried(world, p) {
  p.parryTry = false;
  p.parryShut = 0;
  p.guard = 1;
  flowUp(world);
  spend(world, p);
}

// A melee hit on the guard: parried inside the window, else stopped dead. She turns to it, is pushed back a little, a small
// attacker bounces off, and for a moment her next attack is a counter.
function guardMelee(world, p, hit, pos) {
  if (p.blockTime < TUNING.avenge.parryWindow && parryMelee(world, p, hit)) return 'parried';
  const A = TUNING.avenge, e = findEnemy(world, hit.sourceId);
  hit.amount = 0;
  p.guardHit = world.time;
  const f = planeDir(sub(pos, p.pos), p.up) || planeDir(p.facing, p.up);
  if (f) {
    p.facing = f;
    reprojectFacing(p);
    p.vel = add(p.vel, scale(f, -A.blockPush));
    if (e && ENEMIES[e.type].squad) e.vel = add(scale(f, A.recoil), scale(p.up, dot(e.vel, p.up)));
  }
  if (!rising() && e && e.state !== 'dead' && world.time - (p.spoiled ?? -Infinity) > A.spoil) p.riposte = { id: e.id, until: world.time + A.riposteTime };
  emit(world, 'blocked', { weapon: p.weapon, pos, enemyId: hit.sourceId ?? null });
  spend(world, p);
  const big = !!e && isAnchor(e);
  const cost = rising() ? (big ? TUNING.parry.big : TUNING.parry.block) : (big ? TUNING.guard.big : TUNING.guard.block);
  if (wear(world, p, cost)) reel(world, p);
  return 'blocked';
}

function parryMelee(world, p, hit) {
  const e = findEnemy(world, hit.sourceId);
  if (!e || e.state === 'dead') return false;
  parried(world, p);
  emit(world, 'parry', { enemyId: e.id, pos: copyV(e.pos), weapon: p.weapon });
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

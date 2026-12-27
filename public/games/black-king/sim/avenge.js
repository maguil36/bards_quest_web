// avenge.js: guard, counter, parry and the Tempest Tonic dodge. judgeHit decides what happens to each hit that reaches her.
// Held (p.guardHeld): nothing gets through, from any side, also in the middle of a swing: the swing breaks off and the blow
// meets the guard. With no blow the swing plays to its end.
// An attack after a block is a counter (p.riposte, combat.js). Pressed too early, while the blow is still on its way, it
// waits behind the guard (p.answer) and becomes the counter as the blow lands.
// Pressed just before the blow (the enemy glints red, event 'tell'): a parry, which goes straight into an Abuse on small
// ones. A short tap is enough: the guard then stays up for the whole parry window.
import { v, sub, add, scale, dot, len, norm, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { setState, moveBasis } from './player.js';
import { reprojectFacing } from './gravity.js';
import { startAbuse } from './abuse.js';
import { motifHook } from './motifs/index.js';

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

function enterBlock(world, p) {
  dropCharge(world, p);
  p.attack = null;
  // A re-press within repressLockout of a release gets no parry window (no mashing for free parries).
  const sinceRelease = world.time - (p.avengeReleasedAt ?? -Infinity);
  p.blockTime = sinceRelease < TUNING.avenge.repressLockout ? TUNING.avenge.parryWindow : 0;
  p.blocking = true;
  setState(p, 'block');
  aimGuard(world, p);
}

function releaseBlock(world, p) {
  p.blocking = false;
  p.avengeReleasedAt = world.time;
  setState(p, 'free');
}

function startDodge(world, p, input) {
  dropCharge(world, p);
  p.attack = null;
  // Like walking, the dodge follows the camera. With no direction held she hops back.
  const { forward, right } = moveBasis(p, input.look);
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
  if (p.dodgeRecover > 0) p.dodgeRecover = Math.max(0, p.dodgeRecover - dt);
  if (p.state === 'dodge') {
    p.dodgeTime += dt;
    // The recovery stops dodge from being pressed nonstop for free immunity.
    if (p.dodgeTime >= TUNING.dodge.time) { setState(p, 'free'); p.dodgeRecover = TUNING.dodge.recover; }
    return;
  }
  // In Tempest Tonic, avenge is a dodge on press and never a guard.
  const dodges = !!world.motif && world.motif.id === 'tempest-tonic';
  // Held avenge is the guard. It comes up out of a hurt too.
  const held = !!input.held.avenge;
  p.guardHeld = held && !dodges && !p.flying;
  if (p.state === 'block') { behindGuard(world, p, held, dt); return; }
  p.answer = null;
  if (dodges) {
    if (input.pressed.avenge && p.dodgeRecover <= 0 && canAct(p)) startDodge(world, p, input);
    return;
  }
  if (p.flying) return;
  if (input.pressed.avenge && canBreakOff(p)) { enterBlock(world, p); return; }
  if (!held) return;
  const reeling = p.state === 'hurt' && p.stateTime >= TUNING.avenge.hurtGuard;   // one blow may land, not a second
  const idle = p.state === 'free' || (p.state === 'attack' && !!p.attack && p.attack.charging);
  if (reeling || (idle && (!isAttack(p.buffer) || blowComing(world, p)))) enterBlock(world, p);
}

// Is a blow on its way? Someone near her with a melee attack is winding up or striking.
function blowComing(world, p) {
  return world.enemies.some((e) => (e.state === 'windup' || e.state === 'strike') && (ENEMIES[e.type] || {}).parry !== 'reflect'
    && len(sub(e.pos, p.pos)) <= TUNING.avenge.answerRange);
}
const riposteOpen = (world, p) => !!p.riposte && world.time <= p.riposte.until && (findEnemy(world, p.riposte.id) || { state: 'dead' }).state !== 'dead';

// In the guard. A click goes out at once as a counter, or as a plain attack when nothing is coming; else it waits for the blow.
function behindGuard(world, p, held, dt) {
  const up = held || p.blockTime < TUNING.avenge.parryWindow;
  if (isAttack(p.buffer)) { p.answer = { button: p.buffer.button, back: !!p.buffer.back }; p.buffer = null; }
  if (p.answer && (!up || riposteOpen(world, p) || !blowComing(world, p))) {
    p.buffer = { ...p.answer, age: 0 };
    p.answer = null;
    releaseBlock(world, p);   // she is free this step and combat.js takes the press
  } else if (up) { p.blockTime += dt; aimGuard(world, p); } else releaseBlock(world, p);
}

// A blow that finds her in mid-swing with the guard held. A long finisher takes it in its stride from a small enemy
// ('stands'); any other swing gives way to the guard, and a click that was waiting for the next swing becomes the answer.
function guardSwing(world, p, stands) {
  if (stands) return;
  const q = p.attack.queued || (isAttack(p.buffer) ? p.buffer : null);
  enterBlock(world, p);
  p.blockTime = TUNING.avenge.parryWindow;   // no parry: that takes a press
  if (q) { p.answer = { button: q.button, back: !!q.back }; p.buffer = null; }
}

// Decides a hit on her. Mutates hit.amount when blocked. Returns 'hit' | 'blocked' | 'parried' | 'dodged' | 'immune'.
// stands: she is in a move that this blow cannot stop (combat.js).
export function judgeHit(world, hit, stands = false) {
  const p = world.player;
  const pos = copyV(hit.from || p.pos);
  const swinging = p.state === 'attack' && !!p.attack && !!p.guardHeld;
  if (swinging) guardSwing(world, p, stands);
  // The step in which a move ended: she is free, and the guard would only come up in the next one.
  else if (p.guardHeld && p.state === 'free') { enterBlock(world, p); p.blockTime = TUNING.avenge.parryWindow; }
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
    return 'blocked';
  }
  if (p.state !== 'block') return 'hit';
  if (hit.projectile) return guardShot(world, p, hit, pos);
  return guardMelee(world, p, hit, pos);
}

// A shot on the guard: parried inside the window (it goes back), else deflected for no damage.
function guardShot(world, p, hit, pos) {
  if (p.blockTime < TUNING.avenge.parryWindow) {
    emit(world, 'parry', { projectile: true, weapon: p.weapon, enemyId: hit.sourceId ?? null, pos });
    return 'parried';
  }
  hit.amount = 0;
  emit(world, 'deflect', { mode: 'guard', weapon: p.weapon, pos });
  return 'blocked';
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
    if (e && ENEMIES[e.type].squad) e.vel = add(e.vel, scale(f, A.recoil));
  }
  if (e && e.state !== 'dead') p.riposte = { id: e.id, until: world.time + A.riposteTime };
  emit(world, 'blocked', { weapon: p.weapon, pos, enemyId: hit.sourceId ?? null });
  return 'blocked';
}

function parryMelee(world, p, hit) {
  const e = findEnemy(world, hit.sourceId);
  if (!e || e.state === 'dead') return false;
  emit(world, 'parry', { enemyId: e.id, pos: copyV(e.pos), weapon: p.weapon });
  const rule = (ENEMIES[e.type] || {}).parry ?? 'counter';
  if (rule === 'abuse' && startAbuse(world, e, { forced: true })) return true;
  // Counter: stagger the enemy and open a counter window for her.
  e.state = 'flinch';
  e.stateTime = 0;
  p.counter = TUNING.avenge.counterTime;
  p.riposte = { id: e.id, until: world.time + TUNING.avenge.counterTime };
  return true;
}

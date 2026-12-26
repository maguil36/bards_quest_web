// avenge.js: block, parry and the Tempest Tonic dodge. judgeHit decides what happens to each hit that reaches her.
import { v, sub, add, scale, dot, len, norm, flat } from './vec.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { setState, moveBasis } from './player.js';
import { startAbuse } from './abuse.js';
import { motifHook } from './motifs/index.js';

const REPRESS_WINDOW = 0.3;   // s after a release in which a new press gets no fresh parry window
const DODGE_DEADZONE = 0.2;   // stick deflection below which the dodge goes straight back

const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });
const findEnemy = (world, id) => world.enemies.find((e) => e.id === id) || null;
const copyV = (a) => v(a.x, a.y, a.z);

function planeDir(vec, up) {
  const f = flat(vec, up);
  const l = len(f);
  return l > 1e-6 ? scale(f, 1 / l) : null;
}

// Is the point `from` inside the block arc in front of her?
function inFront(p, from) {
  if (!from) return true;
  const rel = flat(sub(from, p.pos), p.up);
  const d = len(rel);
  const f = planeDir(p.facing, p.up);
  if (d < 1e-6 || !f) return true;
  return dot(scale(rel, 1 / d), f) >= Math.cos((TUNING.avenge.blockArc * Math.PI) / 360);
}

// Free, or in the recovery of an attack: the only times she can start to block or dodge.
const canAct = (p) => p.state === 'free' || (p.state === 'attack' && !!p.attack && p.attack.phase === 'recovery');

function enterBlock(world, p) {
  p.attack = null;
  const sinceRelease = world.time - (p.avengeReleasedAt ?? -Infinity);
  // A quick re-press after a release gets no parry window.
  p.blockTime = sinceRelease < REPRESS_WINDOW ? TUNING.avenge.parryWindow : 0;
  p.blocking = true;
  setState(p, 'block');
}

function releaseBlock(world, p) {
  p.blocking = false;
  p.avengeReleasedAt = world.time;
  setState(p, 'free');
}

function startDodge(p, input) {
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
  if (p.state === 'block') {
    if (input.held.avenge) p.blockTime += dt;
    else releaseBlock(world, p);
    return;
  }
  if (!canAct(p)) return;
  // In Tempest Tonic, avenge is a dodge on press and never a block.
  if (world.motif && world.motif.id === 'tempest-tonic') {
    if (input.pressed.avenge && p.dodgeRecover <= 0) startDodge(p, input);
    return;
  }
  if (input.held.avenge) enterBlock(world, p);
}

// Decides a hit on her. Mutates hit.amount when blocked. Returns 'hit' | 'blocked' | 'parried' | 'dodged'.
export function judgeHit(world, hit) {
  const p = world.player;
  const pos = copyV(hit.from || p.pos);
  // A fraymotif may decide the hit itself by answering with a verdict.
  const verdict = motifHook(world, 'judge', { hit, front: inFront(p, hit.from) });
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
  if (p.state !== 'block' || !inFront(p, hit.from)) return 'hit';
  if (p.blockTime < TUNING.avenge.parryWindow && parry(world, p, hit)) return 'parried';
  hit.amount = hit.amount * TUNING.avenge.blockFactor;
  emit(world, 'blocked', { pos, amount: hit.amount });
  return 'blocked';
}

function parry(world, p, hit) {
  if (hit.projectile) {
    // projectiles.js sends the shot back when it sees 'parried'.
    emit(world, 'parry', { enemyId: hit.sourceId ?? null, pos: copyV(hit.from || p.pos) });
    return true;
  }
  const e = findEnemy(world, hit.sourceId);
  if (!e || e.state === 'dead') return false;
  emit(world, 'parry', { enemyId: e.id, pos: copyV(e.pos) });
  const rule = (ENEMIES[e.type] || {}).parry ?? 'counter';
  if (rule === 'abuse' && startAbuse(world, e, { forced: true })) return true;
  // Counter: stagger the enemy and open a counter window for her.
  e.state = 'flinch';
  e.stateTime = 0;
  p.counter = TUNING.avenge.counterTime;
  return true;
}

// grist.js: the grist a broken statue bursts into, and how it gets to her. A piece lies where it lands; when she is near enough
// (GRIST.pull) it flies to her by itself and is hers at her middle, as long as she has room for that kind (the Switch game's
// limit, gristLimit). Nothing is lost over the limit: a piece that cannot be taken stays on the board.
//
// Enemies never drop grist.
//
// State: world.grist = { held: { <grist id>: n }, pieces: [{ id, grist, amount, pos, vel, landed, since, speed, taken }],
// nextPiece, rng }. `speed` is null until the piece flies to her. It has dice of its own, so the grist changes nothing about
// what the enemies do.
import { GRIST_IDS, gristLimit } from '../../switch/map/mapGrist.js';
import { GRIST } from '../data/grist.js';
import { TUNING } from '../data/tuning.js';
import { v, clone } from './vec.js';
import { emit, clampTo } from './common.js';
import { createRng } from './rng.js';
import { groundAt } from './ground.js';

const LIMIT_OF = (grist) => gristLimit('alexis', grist);
const ROOM_OF = (g, grist) => LIMIT_OF(grist) - g.held[grist];

// Her grist: every kind she holds, from the start grist (at most her limit of each).
export function createGrist(start = {}, seed = 1) {
  const held = {};
  for (const id of GRIST_IDS) held[id] = Math.max(0, Math.min(gristLimit('alexis', id), Math.floor(start[id] || 0)));
  return { held, pieces: [], nextPiece: 1, rng: createRng(seed * 6151 + 29) };
}

// What a broken statue of this kind bursts into: its pieces, thrown out in a random direction. With the board full of grist
// (GRIST.most) it drops one piece of each kind instead.
export function dropGrist(world, kind, pos) {
  const g = world.grist, entries = GRIST.drops[kind];
  if (!g || !entries) return;
  const full = g.pieces.length >= GRIST.most;
  let count = 0;
  for (const [grist, amount, pieces] of entries) {
    const n = full ? 1 : pieces;
    const share = Math.floor(amount / n);
    for (let i = 0; i < n; i++) {
      const a = g.rng.range(0, Math.PI * 2), out = g.rng.range(GRIST.burst.out[0], GRIST.burst.out[1]);
      const up = g.rng.range(GRIST.burst.up[0], GRIST.burst.up[1]);
      const piece = {
        id: g.nextPiece++, grist, amount: i === 0 ? amount - share * (n - 1) : share,
        pos: v(pos.x, pos.y + 1.5, pos.z), vel: v(Math.cos(a) * out, up, Math.sin(a) * out),
        landed: false, since: world.time, speed: null, taken: false
      };
      g.pieces.push(piece);
      count++;
    }
  }
  emit(world, 'gristDrop', { pos: clone(pos), count });
}

// One piece, lying on the floor or falling to it, or flying to her.
function moveFree(world, piece, dt, lim) {
  if (!piece.landed) {
    piece.vel.y -= GRIST.gravity * dt;
    piece.pos.x = clampTo(piece.pos.x + piece.vel.x * dt, lim);
    piece.pos.z = clampTo(piece.pos.z + piece.vel.z * dt, lim);
    piece.pos.y += piece.vel.y * dt;
  }
  const floor = groundAt(world, piece.pos.x, piece.pos.z) + GRIST.lies;
  if (piece.landed) piece.pos.y = floor;   // a hill under it may be on the move
  else if (piece.pos.y <= floor) {
    piece.pos.y = floor;
    if (piece.vel.y < -2) {   // it bounces, and rolls on a little less fast
      piece.vel.y = -piece.vel.y * GRIST.bounce;
      piece.vel.x *= 0.5; piece.vel.z *= 0.5;
    } else {
      piece.landed = true;
      piece.vel = v();
    }
  }
}

// On its way to her: faster each step up to her top speed, straight at her middle. Taken when it gets there, as far as her
// room goes: what does not fit stays on the board, and falls to the floor (nothing is lost).
function flyTo(world, g, piece, dt, mid) {
  piece.speed = Math.min(GRIST.fastest, piece.speed + GRIST.accel * dt);
  const dx = mid.x - piece.pos.x, dy = mid.y - piece.pos.y, dz = mid.z - piece.pos.z;
  const d = Math.hypot(dx, dy, dz), step = piece.speed * dt;
  if (d <= Math.max(GRIST.take, step)) {
    const add = Math.min(piece.amount, ROOM_OF(g, piece.grist));
    g.held[piece.grist] += add;
    piece.amount -= add;
    if (piece.amount <= 0) piece.taken = true;
    else { piece.speed = null; piece.landed = false; piece.vel = v(); }
    emit(world, 'gristTaken', { grist: piece.grist, amount: add, held: g.held[piece.grist], pos: clone(piece.pos) });
    return;
  }
  piece.pos.x += dx / d * step; piece.pos.y += dy / d * step; piece.pos.z += dz / d * step;
}

// Once a step: a drop for every statue that broke in it (its event says what it was), then the pieces move.
export function updateGrist(world, dt) {
  const g = world.grist;
  if (!g) return;
  for (let i = 0, n = world.events.length; i < n; i++) {
    const e = world.events[i];
    if (e.type === 'statueBreak') dropGrist(world, e.kind, e.pos);
  }
  const p = world.player, lim = TUNING.arena.half - 0.6, mid = v(p.pos.x + p.up.x, p.pos.y + p.up.y, p.pos.z + p.up.z);
  for (const piece of g.pieces) {
    if (piece.speed !== null) {
      if (p.state === 'dead' || ROOM_OF(g, piece.grist) <= 0) {   // she is down, or full of that kind: it falls again
        piece.speed = null; piece.landed = false;
        piece.vel = v();
        moveFree(world, piece, dt, lim);
      } else flyTo(world, g, piece, dt, mid);
      continue;
    }
    moveFree(world, piece, dt, lim);
    if (p.state !== 'dead' && world.time - piece.since >= GRIST.wait && ROOM_OF(g, piece.grist) > 0) {
      const d = Math.hypot(piece.pos.x - mid.x, piece.pos.y - mid.y, piece.pos.z - mid.z);
      if (d <= GRIST.pull) { piece.speed = 4; piece.vel = v(); piece.landed = false; }
    }
  }
  g.pieces = g.pieces.filter((piece) => !piece.taken);
}

// field.js: the battlefield's moving parts (data/field.js): hills that rise and sink between waves, launch pads, and the
// statues that stand in the way until they break. State: world.field = { hills: [{ now, to }], pads: [{ x, z, readyAt }],
// statues: [{ id, kind, dark, x, z, r, h, hp, brokenAt }] }. brokenAt: the wave it broke in, or null while it stands.
import { HILLS, HILL_TIME, PADS, STATUES } from '../data/field.js';
import { emit } from './common.js';
import { groundAt, heightOver } from './ground.js';
import { v } from './vec.js';

const stands = (hill, wave) => hill.up.some(([from, to]) => wave >= from && wave <= to);

// wave: the first one, whose hills stand from the start.
export function createField(wave = 1) {
  return {
    hills: HILLS.map((h) => { const now = stands(h, wave) ? 1 : 0; return { now, to: now }; }),
    pads: PADS.at.map(({ x, z }) => ({ x, z, readyAt: 0 })),
    statues: STATUES.at.map((s, id) => ({ id, ...s, ...STATUES.kinds[s.kind], hp: STATUES.hp, brokenAt: null }))
  };
}

// The board for wave n: which hills are on their way up or down from now on, and the statues that stand again.
// atOnce: no wait (a wave started from a test scene).
export function layoutFor(world, n, atOnce = false) {
  const f = world.field;
  let moves = 0;
  HILLS.forEach((h, i) => {
    const hill = f.hills[i];
    hill.to = stands(h, n) ? 1 : 0;
    if (atOnce) hill.now = hill.to;
    else if (hill.now !== hill.to) { moves++; emit(world, 'hillMove', { hill: i, up: hill.to > hill.now, pos: v(h.x, 0, h.z) }); }
  });
  for (const s of f.statues) {
    if (s.brokenAt === null || n < s.brokenAt + STATUES.back) continue;
    s.brokenAt = null;
    s.hp = STATUES.hp;
    emit(world, 'statueBack', { id: s.id, pos: v(s.x, groundAt(world, s.x, s.z), s.z) });
  }
  return moves;
}

function moveHills(world, dt) {
  for (const h of world.field.hills) {
    if (h.now === h.to) continue;
    const step = dt / HILL_TIME;
    h.now = h.to > h.now ? Math.min(h.to, h.now + step) : Math.max(h.to, h.now - step);
  }
}

// Whoever stands on a pad goes up: she, if she is on her feet and doing nothing else that holds her there, and enemies
// that were knocked onto one.
function usePads(world) {
  const p = world.player, r2 = PADS.radius * PADS.radius;
  for (const pad of world.field.pads) {
    if (world.time < pad.readyAt) continue;
    const on = (a) => a.grounded && a.up.y > 0.99 && (a.pos.x - pad.x) ** 2 + (a.pos.z - pad.z) ** 2 <= r2;
    let threw = false;
    if (p.state === 'free' && !p.attack && !p.flying && on(p)) {
      p.vel.y = PADS.up;
      p.grounded = false;
      threw = true;
    }
    for (const e of world.enemies) {
      if (e.state !== 'launched' || !on(e)) continue;
      e.vel.y = PADS.up * 0.8;
      e.grounded = false;
      threw = true;
    }
    if (!threw) continue;
    pad.readyAt = world.time + PADS.wait;
    emit(world, 'padJump', { pos: v(pad.x, groundAt(world, pad.x, pad.z), pad.z) });
  }
}

export const standing = (world) => (world.field ? world.field.statues.filter((s) => s.brokenAt === null) : []);

// Moves an actor out of a statue it has walked into. A body that runs straight at the middle slips off to one side.
export function keepOut(world, a, radius) {
  if (!world.field || a.up.y < 0.99) return null;
  for (const s of world.field.statues) {
    if (s.brokenAt !== null) continue;
    const dx = a.pos.x - s.x, dz = a.pos.z - s.z, min = s.r + radius, d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    if (a.pos.y >= groundAt(world, s.x, s.z) + s.h) continue;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
    a.pos.x = s.x + nx * min; a.pos.z = s.z + nz * min;
    const into = a.vel.x * nx + a.vel.z * nz;
    if (into < 0) {
      a.vel.x -= nx * into; a.vel.z -= nz * into;
      if (Math.hypot(a.vel.x, a.vel.z) < 0.35 * -into) { a.vel.x += -nz * into * -0.6; a.vel.z += nx * into * -0.6; }
    }
    return { statue: s, speed: Math.max(0, -into) };
  }
  return null;
}

// The first statue the segment a-b goes into, or null: { statue, t, point }.
export function statueHit(world, a, b, radius = 0) {
  let best = null;
  for (const s of world.field ? world.field.statues : []) {
    if (s.brokenAt !== null) continue;
    const dx = b.x - a.x, dz = b.z - a.z, fx = a.x - s.x, fz = a.z - s.z, r = s.r + radius;
    const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - r * r;
    let t;
    if (C <= 0) t = 0;
    else {
      const disc = B * B - 4 * A * C;
      if (A < 1e-12 || disc < 0) continue;
      t = (-B - Math.sqrt(disc)) / (2 * A);
      if (t < 0 || t > 1) continue;
    }
    const y = a.y + (b.y - a.y) * t, foot = groundAt(world, s.x, s.z);
    if (y > foot + s.h || y < foot) continue;
    if (!best || t < best.t) best = { statue: s, t, point: v(a.x + dx * t, y, a.z + dz * t) };
  }
  return best;
}

// Damage to a statue. At 0 it falls apart: event 'statueBreak'. dir: where the blow was going.
export function hurtStatue(world, s, amount, dir = null) {
  if (s.brokenAt !== null) return false;
  s.hp -= amount;
  const pos = v(s.x, groundAt(world, s.x, s.z), s.z);
  if (s.hp > 0) { emit(world, 'statueHit', { id: s.id, pos, share: s.hp / STATUES.hp }); return false; }
  s.brokenAt = world.wave ? world.wave.n : 1;
  emit(world, 'statueBreak', { id: s.id, kind: s.kind, dark: !!s.dark, pos, dir: dir ? { ...dir } : null });
  return true;
}

// Bodies thrown or charging into a statue: a rook goes straight through it, anyone else cracks it.
function crashes(world) {
  for (const e of world.enemies) {
    const b = e.bumped;
    if (!b || b.speed < STATUES.crash.speed) continue;
    if (e.state === 'charge') hurtStatue(world, b.statue, STATUES.hp, e.facing);
    else if (e.state === 'launched') hurtStatue(world, b.statue, STATUES.crash.damage, e.facing);
    e.bumped = null;
  }
}

// Her heavy blows: every statue in the move's reach and in front of her takes it once. (combat.js hitActive)
export function strikeStatues(world, p, reach, amount) {
  for (const s of standing(world)) {
    const dx = s.x - p.pos.x, dz = s.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d - s.r > reach || Math.abs(heightOver(world, p.pos)) > s.h || dx * p.facing.x + dz * p.facing.z < 0.3 * d) continue;
    hurtStatue(world, s, amount, { x: dx / (d || 1), y: 0, z: dz / (d || 1) });
  }
}

export function updateField(world, dt) {
  if (!world.field) return;
  moveHills(world, dt);
  usePads(world);
  crashes(world);
}

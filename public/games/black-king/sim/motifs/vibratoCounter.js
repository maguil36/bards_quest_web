// vibratoCounter.js: Vengeful Vibrato's last counter, as a film (numbers: COUNTER in data/fraymotifs.js). She stops the blow
// dead, and it goes on ringing in her weapon. Everybody near is lifted off the floor and shaken by it, harder and harder;
// then she gives all of it back, through the one who struck her: he turns toward the way the storm runs (the way with
// room for the flight), flies straight across the board, and crashes into the wall. Everybody else is hurt and thrown as
// the blast reaches them. The plan is run by stepEnding (fugueEndings.js).
import { COUNTER as C } from '../../data/fraymotifs.js';
import { TUNING } from '../../data/tuning.js';
import { STATUES } from '../../data/field.js';
import { v, sub, add } from '../vec.js';
import { emit, alive } from '../common.js';
import { groundAt } from '../ground.js';
import { statueHit, hurtStatue } from '../field.js';

const TAU = Math.PI * 2;
const CHEST = 1;
const WALL_GAP = 1.2;        // m: where a body that flies to a wall stops, short of it
const FLOOR_CLEAR = 0.9;     // m: the least he is over the floor in his flight (the hills too)
const LINE_STEPS = 20;       // keys of the flight, evenly in time
const HOLD_STEPS = 8;        // keys of the turn round to the way, before the blow
const SLOW_MOVE = 0.6;       // m he moves in the slow start of the blow
// How far round her fwd the flight may turn, least first: the first with room wins.
const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4, Math.PI];

// The least he is over the floor s seconds after the blow: from where he hung up to FLOOR_CLEAR, with no jump.
const clearAt = (s) => C.high[0] + (FLOOR_CLEAR - C.high[0]) * Math.min(1, s / C.slowFor);

// How far it is from c to the wall along d, and which wall that is (its normal points back into the board).
function roomAlong(c, d, lim) {
  let room = Infinity, normal = v(0, 0, 0);
  if (Math.abs(d.x) > 1e-9) {
    const t = (d.x > 0 ? lim - c.x : -lim - c.x) / d.x;
    if (t < room) { room = t; normal = v(d.x > 0 ? -1 : 1, 0, 0); }
  }
  if (Math.abs(d.z) > 1e-9) {
    const t = (d.z > 0 ? lim - c.z : -lim - c.z) / d.z;
    if (t < room) { room = t; normal = v(0, 0, d.z > 0 ? -1 : 1); }
  }
  return { room: Math.max(0, room), normal };
}

// The way he flies from c: fwd turned as little as possible, so that there are at least C.room m to the wall. If no turn
// gives that, the one with the most room. { way, room, normal }.
export function flightWay(c, fwd) {
  const lim = TUNING.arena.half - WALL_GAP, a0 = Math.atan2(fwd.z, fwd.x);
  let best = null;
  for (const turn of TURNS) {
    const a = a0 + turn, way = v(Math.cos(a), 0, Math.sin(a));
    const { room, normal } = roomAlong(c, way, lim);
    if (room >= C.room) return { way, room, normal };
    if (!best || room > best.room) best = { way, room, normal };
  }
  return best;
}

// victim: the one she countered. others: everybody else it reaches. hurt(world, enemy, amount, velocity): what it does to one.
export function planCounter(world, victim, others, hurt) {
  const p = world.player, c = { ...p.pos }, d = sub(victim.pos, c), l = Math.hypot(d.x, d.z);
  const fwd = l > 0.05 ? v(d.x / l, 0, d.z / l) : v(p.facing.x, 0, p.facing.z);
  const { way, room, normal } = flightWay(c, fwd);
  const strike = C.catch + C.hum, hit = strike + C.strike, crash = hit + C.slowFor + C.flight;
  const chest = add(victim.pos, v(0, CHEST, 0));
  const a0 = Math.atan2(fwd.z, fwd.x), a1 = Math.atan2(way.z, way.x);
  let by = (a1 - a0) % TAU;
  if (by > Math.PI) by -= TAU; else if (by < -Math.PI) by += TAU;

  // Where he is held: in front of her weapon, on the way. He is turned round to it during the hum, and it holds until the blow.
  const S = v(c.x + way.x * C.hold, 0, c.z + way.z * C.hold), yS = groundAt(world, S.x, S.z) + C.high[0];
  const approach = [];
  for (let k = 0; k < HOLD_STEPS; k++) {
    const u = k / (HOLD_STEPS - 1), s = u * u * (3 - 2 * u);
    const shake = k && k < HOLD_STEPS - 1 ? C.shake * Math.sin(k * 2.7) : 0;
    approach.push({ t: C.catch + (strike - C.catch) * u, a: a0 + by * s, r: l + (C.hold - l) * s + shake, y: victim.pos.y + (yS - victim.pos.y) * s });
  }
  approach.push({ t: hit, a: a1, r: C.hold, y: yS });

  // The flight: a straight line from where he is at the blow to the wall. Slow for the first slowFor s (SLOW_MOVE m), then
  // at a steady pace to the wall. Over the floor, and up in an arc, then down to C.wall m up where it hits.
  const E = v(c.x + way.x * room, 0, c.z + way.z * room), yEnd = groundAt(world, E.x, E.z) + C.wall;
  const L = Math.max(0.01, room - C.hold), u0 = Math.min(0.5, SLOW_MOVE / L);
  const share = (s) => (s <= 0 ? 0 : s < C.slowFor ? (u0 * s) / C.slowFor : u0 + (1 - u0) * Math.min(1, (s - C.slowFor) / C.flight));
  const flight = [];
  for (let k = 0; k < LINE_STEPS; k++) {
    const t = hit + ((crash - hit) * k) / (LINE_STEPS - 1), u = share(t - hit);
    const x = S.x + (E.x - S.x) * u, z = S.z + (E.z - S.z) * u;
    const up = yS + (yEnd - yS) * u + C.arc * 4 * u * (1 - u);
    flight.push({ t, x, y: Math.max(groundAt(world, x, z) + clearAt(t - hit), up), z });
  }
  const crashAt = { x: E.x, y: yEnd, z: E.z };

  const f = {
    kind: 'vibrato', t: 0, dur: hit + C.after, at: c, fwd: way, from: fwd, way, foe: { ...victim.pos }, end: null, next: 0,
    crashAt, normal, last: null,
    marks: { hum: C.catch, strike, hit, crash }, moves: [], beats: [],
    slow: [[hit, hit + C.slowFor, C.slow], [crash, crash + 0.06, 0.25]],
    swing: { weapon: p.weapon, phase: 'active', key: 'fugue' }, ribbon: [strike, hit + 0.3]
  };
  const beat = (t, run) => f.beats.push({ t, run });
  p.facing = { ...fwd };
  victim.pose = 'stare';
  beat(0, (w) => {
    emit(w, 'fugueClip', { clip: `${p.weapon}_vibratoCounter`, duration: f.dur });
    emit(w, 'vibratoCatch', { enemyId: victim.id, pos: { ...chest } });
  });
  f.moves.push(
    { who: victim.id, keys: approach, about: c },
    { who: victim.id, keys: flight },
    { who: 'end', keys: flight },
    { who: 'turn', t0: C.catch, t1: strike - 0.25, a: a1 }
  );
  beat(C.catch, (w) => { victim.pose = 'flail'; emit(w, 'vibratoHum', { duration: C.hum }); });
  others.forEach((e, i) => {
    const far = Math.hypot(e.pos.x - c.x, e.pos.z - c.z), at = hit + far / C.speed;
    const high = C.high[0] + ((C.high[1] - C.high[0]) * ((i * 5) % 7)) / 6;
    e.pose = 'stare';
    f.moves.push({ who: e.id, t0: C.catch + (C.hum * 0.5 * far) / C.radius, t1: at, to: v(e.pos.x, e.pos.y + high, e.pos.z), high: 0, shake: C.shake });
    beat(C.catch + (C.hum * 0.5 * far) / C.radius, () => { e.pose = 'flail'; });
    beat(at, (w) => {
      const x = e.pos.x - c.x, z = e.pos.z - c.z, k = Math.hypot(x, z) || 1;
      if (alive(e)) emit(w, 'fugueHit', { enemyId: e.id, kind: 'vibrato', power: 1, pos: v(e.pos.x, e.pos.y + CHEST, e.pos.z) });
      hurt(w, e, C.damage, v((x / k) * C.push, C.toss, (z / k) * C.push));
    });
  });
  beat(hit, (w) => {
    w.enemyTimeScale = 1;
    emit(w, 'vibratoBurst', { enemyId: victim.id, pos: v(c.x, c.y, c.z), foe: { ...victim.pos }, way: { ...way }, radius: C.radius, speed: C.speed });
  });
  // The wall: he takes the most of it here. Everybody else is let go of at the same time (finish() in vengeful-vibrato.js).
  beat(crash, (w) => {
    if (alive(victim)) emit(w, 'vibratoCrash', { enemyId: victim.id, pos: { ...crashAt }, normal: { ...normal } });
    hurt(w, victim, C.victimDamage, v(normal.x * 3, 1.2, normal.z * 3));
  });

  // Every step: he stays over the floor, and a statue he flies into breaks.
  f.step = (w) => {
    if (f.t <= hit || f.t >= crash || !f.end) return;
    const low = (q) => { const g = groundAt(w, q.x, q.z) + clearAt(f.t - hit); if (q.y < g) q.y = g; };
    low(f.end);
    if (alive(victim) && victim.state === 'abused') low(victim.pos);
    if (f.last) {
      const s = statueHit(w, f.last, f.end, 0.5);
      if (s) hurtStatue(w, s.statue, STATUES.hp, f.way);
    }
    f.last = { ...f.end };
  };

  f.beats.sort((a, b) => a.t - b.t);
  return f;
}

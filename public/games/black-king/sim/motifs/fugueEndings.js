// fugueEndings.js: Fury Fugue's last blow, one for each weapon (numbers: data/fugue.js). The whole ending is worked out when
// it starts: nobody in it can do anything of their own any more, so the camera (render/cinema.js) and the clips know in
// advance what happens when.
//
// plan = { kind, t, dur, at, fwd, marks: { name: s }, moves: [...], beats: [{ t, run }], slow: [[from, to, scale]] }
//   moves  { who, t0, t1, ... }: who is an enemy's id, 0 (her), or 'end' (the ball, or the axe in the air: plan.end)
//          { keys: [{ t, ... }], about }  a smooth path through its keys: x y z, or a r y round the point `about`
//          { to, high }                   from wherever it is at t0 to a point, over an arc
//   beats  what happens at one moment
//   ribbon [from, to]: while her weapon leaves its trail (render/trails.js takes `swing` for an attack)
// Everybody it holds is in the state 'abused', which the sim does not move; she is `staged` (player.js), so neither is she.
import { FUGUE, FUGUE_KINDS, FUGUE_OTHER } from '../../data/fugue.js';
import { TUNING } from '../../data/tuning.js';
import { v, add, sub, scale, len, dist } from '../vec.js';
import { emit, alive, clamp, findEnemy } from '../common.js';
import { groundAt } from '../ground.js';
import { statueHit } from '../field.js';

const TAU = Math.PI * 2;
const CHEST = 1;
const angleOf = (from, to) => Math.atan2(to.z - from.z, to.x - from.x);
const dirOf = (a) => v(Math.cos(a), 0, Math.sin(a));
const ahead = (a, from) => { const d = (a - from) % TAU; return d < 0 ? d + TAU : d; };   // how far round it is, the way she swings
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const share = (all, n, [least, most]) => clamp(all / Math.max(1, n), least, most);

// A point of the floor `over` m up, inside the walls.
function onFloor(world, x, z, over = 0) {
  const lim = TUNING.arena.half - 1.5;
  x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
  return v(x, groundAt(world, x, z) + over, z);
}

// A smooth curve through keys that are not evenly spaced in time: each key's slope comes from its two neighbours.
function along(keys, t, field) {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0][field];
  if (t >= keys[n - 1].t) return keys[n - 1][field];
  let i = 0;
  while (t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], h = b.t - a.t || 1e-6, u = (t - a.t) / h;
  const slope = (k) => (k <= 0 || k >= n - 1 ? 0 : (keys[k + 1][field] - keys[k - 1][field]) / (keys[k + 1].t - keys[k - 1].t));
  const u2 = u * u, u3 = u2 * u;
  return a[field] * (2 * u3 - 3 * u2 + 1) + slope(i) * h * (u3 - 2 * u2 + u) + b[field] * (3 * u2 - 2 * u3) + slope(i + 1) * h * (u3 - u2);
}

// Nearest first, then the nearest to that one, and so on.
function chainFrom(from, list) {
  const left = [...list], out = [];
  let at = from;
  while (left.length) {
    left.sort((a, b) => far(a.pos, at) - far(b.pos, at));
    out.push(left.shift());
    at = out[out.length - 1].pos;
  }
  return out;
}

const clip = (f, t, name, duration, loop = false) => f.beats.push({ t, run: (w) => emit(w, 'fugueClip', { clip: name, duration, loop }) });
const beat = (f, t, run) => f.beats.push({ t, run });
const face = (f, t, to) => beat(f, t, (w) => { const d = sub(to(), w.player.pos), l = Math.hypot(d.x, d.z); if (l > 0.05) w.player.facing = v(d.x / l, 0, d.z / l); });
const pose = (e, name) => { e.pose = name; };

// A blow of the ending that nobody dies of yet.
function strike(world, f, e, power = 1) {
  if (!alive(e)) return;
  pose(e, 'flail');
  emit(world, 'abuseHit', { enemyId: e.id, pos: v(e.pos.x, e.pos.y, e.pos.z) });
  emit(world, 'fugueHit', { enemyId: e.id, kind: f.kind, power, pos: v(e.pos.x, e.pos.y + CHEST, e.pos.z) });
}

// Which way the heap goes: `want`, or as near to it as leaves room for it between the statues.
function clearWay(world, from, want, reach) {
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
    const d = dirOf(want + turn), to = add(from, scale(d, reach + 2.5)), lim = TUNING.arena.half - 3;
    if (Math.abs(to.x) > lim || Math.abs(to.z) > lim) continue;
    if (!statueHit(world, v(from.x, from.y + 1, from.z), v(to.x, from.y + 1, to.z), 1.6)) return want + turn;
  }
  return want;
}

const toWay = (from, to, other) => { const x = to.x - from.x, z = to.z - from.z, l = Math.hypot(x, z); return l > 0.05 ? v(x / l, 0, z / l) : dirOf(other); };

// Places in a heap: five below, four on them, two, and one on top. Past that they go round again, a little wider.
const LAYERS = [[5, 0.85, 0], [4, 0.6, 0.62], [2, 0.36, 1.25], [1, 0, 1.8]];
function heapSlot(world, pile, i, width = 1) {
  let k = i % 12;
  const wide = width * (1 + 0.4 * Math.floor(i / 12));
  for (const [n, r, y] of LAYERS) {
    if (k < n) { const a = (k / n) * TAU + y; return onFloor(world, pile.x + Math.cos(a) * r * wide, pile.z + Math.sin(a) * r * wide, y); }
    k -= n;
  }
  return pile;
}

function whip(world, f, targets, end) {
  const W = FUGUE.whip, c = f.at, p = world.player;
  const list = [...targets].sort((a, b) => far(a.pos, c) - far(b.pos, c)), first = list.shift();
  const a0 = angleOf(c, first.pos), few = list.length <= 3;
  const rest = list.map((e) => ({ e, turn: ahead(angleOf(c, e.pos), a0) + (few ? TAU : 0) })).sort((x, y) => x.turn - y.turn);
  const reach = (e) => clamp(far(e.pos, c), ...W.reach);
  const over = (x, z, y) => groundAt(world, x, z) + y;
  const keyAt = (t, a, r, y) => { const d = dirOf(a); return { t, a, r, y: over(c.x + d.x * r, c.z + d.z * r, y) }; };

  const way = clearWay(world, c, a0, W.ahead), pile = onFloor(world, c.x + Math.cos(way) * W.ahead, c.z + Math.sin(way) * W.ahead);
  f.pile = pile;
  clip(f, 0, 'whip_fugueLash', W.lash);
  face(f, 0, () => first.pos);
  beat(f, W.grab, (w) => { p.tetherId = first.id; strike(w, f, first); });

  const keys = [keyAt(W.grab, a0, far(first.pos, c), 0), keyAt(W.lash, a0 + 0.3, reach(first), W.high)];
  let t = W.lash + (few ? W.lap : 0), last = a0 + 0.3;
  if (few) keys.push(keyAt(W.lash + W.lap * 0.55, a0 + Math.PI, W.reach[0] + 1.6, W.high + 0.4));
  const step = share(W.whack, rest.length, W.step);
  rest.forEach(({ e, turn }, i) => {
    t += step;
    last = Math.max(last + 0.12, a0 + turn);
    keys.push(keyAt(t, last, reach(e), W.high));
    beat(f, t, (w) => { strike(w, f, e); strike(w, f, first, 0); });
    f.moves.push({ who: e.id, t0: t, t1: t + W.toss, to: heapSlot(world, pile, i), high: W.tossHigh });
    beat(f, t + W.toss, (w) => { pose(e, 'down'); emit(w, 'fugueLand', { enemyId: e.id, pos: { ...e.pos } }); });
  });
  // On round to the heap, up over her head, and down on top of it.
  const top = heapSlot(world, pile, list.length ? Math.min(11, list.length + 1) : 0);
  // With the heap just past the last one she goes round once more, so the blow always comes down right on it.
  const left = ahead(angleOf(c, top), last), turnTo = last + (left < 1.1 ? left + TAU : left), down = t + Math.max(W.slam, W.toss + 0.12, (turnTo - last) * 0.17);
  keys.push(keyAt((t + down) / 2, (last + turnTo) / 2, W.ahead * 0.8, W.slamHigh));
  keys.push({ t: down, a: turnTo, r: far(top, c), y: top.y });
  f.moves.push({ who: first.id, keys, about: c });
  // She turns with the one on the rope, like somebody throwing a hammer.
  f.step = () => {
    const d = sub(first.pos, c), l = Math.hypot(d.x, d.z);
    if (f.t > W.lash && f.t < down && l > 0.3) p.facing = v(d.x / l, 0, d.z / l);
  };
  clip(f, W.lash, 'whip_fugueSwing', Math.max(0.3, t - W.lash), true);
  clip(f, t, 'whip_fugueSlam', down - t + 0.25);
  f.marks = { grab: W.grab, swing: W.lash, slam: t };
  beat(f, down, (w) => {
    strike(w, f, first, 2);
    pose(first, 'down');
    first.pos = { ...top };
    emit(w, 'quake', { pos: { ...pile }, radius: 3 });
    w.hitstop = Math.max(w.hitstop, 0.09);
  });

  // In the order they were thrown there: each goes up from the place in the heap where it lies.
  storm(world, f, [first, ...rest.map((r) => r.e)], { pile, top, way: toWay(c, pile, way), down }, end);
}

// The second half of it: she rips the whole heap off the floor with one low lash, whips it to pieces in the air, faster and
// faster, draws all the way back while everybody hangs there, and cracks the whip once, through all of them.
function storm(world, f, all, { pile, top, way, down }, end) {
  const W = FUGUE.whip, c = f.at, p = world.player, n = all.length;
  const rip = down + 0.25, lift = rip + W.rip, from = lift + W.rise, hush = from + W.storm, crack = hush + W.hush, burst = crack + W.freeze, turn = burst + W.turn;
  const sky = v(pile.x, pile.y + W.sky, pile.z), side = v(way.z, 0, -way.x);
  const by = (f0, s, y) => ({ x: c.x + way.x * f0 + side.x * s, y: Math.max(c.y, groundAt(world, c.x + way.x * f0 + side.x * s, c.z + way.z * f0 + side.z * s)) + y, z: c.z + way.z * f0 + side.z * s });
  f.sky = sky;
  f.way = way;
  f.marks = { ...f.marks, down, rip, lift, storm: from, hush, crack, burst, turn };

  // Up they go, turning over each other in a loose ring, and there they stay.
  all.forEach((e, i) => {
    const lies = i ? heapSlot(world, pile, i - 1) : top, a = angleOf(pile, lies), r = n > 1 ? W.ring * (i % 2 ? 1 : 0.55) : 0.05;
    const y = sky.y + (((i * 5) % 7) / 6 - 0.5) * W.ringHigh * (n > 1 ? 1 : 0);
    f.moves.push({ who: e.id, about: pile, keys: [
      { t: lift, a, r: far(lies, pile), y: lies.y }, { t: lift + W.rise * 0.6, a: a + 0.8, r: r * 0.9, y: y + 0.5 }, { t: from, a: a + 1.3, r, y },
      { t: hush, a: a + 4, r: r * 1.15, y: y + 0.3 }, { t: crack, a: a + 4.3, r: r * 0.8, y: y + 0.15 }, { t: burst, a: a + 4.32, r: r * 0.8, y: y + 0.15 }
    ] });
  });
  beat(f, lift, (w) => { for (const e of all) pose(e, 'flail'); emit(w, 'fugueRip', { pos: { ...pile }, sky: { ...sky } }); w.hitstop = Math.max(w.hitstop, 0.05); });

  // The end of the whip: low behind her, under the heap, and then from one to the next, out past each of them.
  const tip = [{ t: down + 0.1, ...top }, { t: rip + W.rip * 0.5, ...by(-3.5, -3, 0.3) }, { t: lift, x: pile.x, y: pile.y + 0.2, z: pile.z }, { t: lift + W.rise * 0.6, ...by(6.5, 2, W.sky) }];
  for (let k = 0; k < W.lashes; k++) {
    const t = from + W.storm * (1 - (1 - k / W.lashes) ** W.faster), next = from + W.storm * (1 - (1 - (k + 1) / W.lashes) ** W.faster), e = all[(k * 5) % n];
    const out = k * 2.4, d = v(Math.cos(out), Math.sin(k * 1.7) * 0.7, Math.sin(out));
    tip.push({ t, ...sky }, { t: (t + next) / 2, ...add(sky, scale(d, W.ring + 1.6)) });
    beat(f, t, (w) => {
      strike(w, f, e, 0.5 + (0.5 * k) / W.lashes);
      f.jolts[e.id] = { t: f.t, d };
      emit(w, 'fugueLash', { pos: v(e.pos.x, e.pos.y + CHEST, e.pos.z), sky: { ...sky }, dir: { ...d }, k, of: W.lashes });
    });
  }
  // All the way back behind her, and there it waits.
  tip.push({ t: hush + W.hush * 0.4, ...by(-3, -2.5, 4.5) }, { t: hush + W.hush * 0.75, ...by(-7.5, -1, 0.7) }, { t: crack - 0.09, ...by(-7.8, -0.9, 0.6) }, { t: crack, x: sky.x, y: sky.y + CHEST, z: sky.z });
  const turning = f.step;
  f.jolts = {};
  f.step = (w) => {
    turning(w);
    if (f.t > down + 0.1 && f.t < burst) p.tetherAt = v(along(tip, f.t, 'x'), along(tip, f.t, 'y'), along(tip, f.t, 'z'));
    if (f.t < from || f.t > crack) return;
    for (const e of all) {   // each lash throws the one it hits, and it swings back
      const j = f.jolts[e.id];
      if (j && e.state === 'abused') { const k = W.jolt * Math.exp(-(f.t - j.t) * 8); e.pos.x += j.d.x * k; e.pos.y += j.d.y * k; e.pos.z += j.d.z * k; }
    }
  };
  beat(f, down + 0.1, () => { p.tetherId = null; });
  beat(f, hush, (w) => { for (const e of all) pose(e, 'stare'); emit(w, 'fugueHush', { pos: { ...c }, sky: { ...sky }, time: W.hush }); });

  // One crack. The world stops on it, with the line through all of them, and then it reaches them.
  beat(f, crack, (w) => {
    for (const e of all) strike(w, f, e, 2);
    emit(w, 'fugueCrack', { pos: { ...sky }, hand: v(c.x, c.y + 1.4, c.z), ids: all.map((e) => e.id) });
    w.hitstop = Math.max(w.hitstop, 0.1);
  });
  beat(f, burst, (w) => {
    p.tetherAt = null;
    emit(w, 'fugueBurst', { pos: { ...sky }, floor: { ...pile }, at: all.map((e) => ({ ...e.pos })) });
    all.forEach((e, i) => {
      const a = (i / n) * TAU + 0.4, vel = v(Math.cos(a) * W.away, W.up, Math.sin(a) * W.away);
      end(w, e, vel, true);
      if (alive(e)) { e.state = 'launched'; e.stateTime = 0; e.vel = vel; e.grounded = false; }   // half dead, it still flies
    });
  });
  f.ribbon = [rip + W.rip * 0.5, hush];
  f.slow.push([crack, burst + W.slowFor, W.slow]);

  clip(f, rip, 'whip_fugueRip', from - rip);
  face(f, rip, () => pile);
  clip(f, from, 'whip_fugueStorm', hush - from, true);
  clip(f, hush, 'whip_fugueDraw', W.hush);
  clip(f, crack, 'whip_fugueCrack', turn - crack);
  // She has turned her back before the last of them is down.
  f.moves.push({ who: 'turn', t0: turn, t1: turn + 0.4, a: Math.atan2(-way.z, -way.x) });
  clip(f, turn, 'whip_fugueDone', W.after);
  f.dur = turn + W.after;
}

function polearm(world, f, targets, end) {
  const P = FUGUE.polearm, c = f.at, n = targets.length;
  const spin = P.raise + P.draw, out = spin + P.spin, y0 = groundAt(world, c.x, c.z);
  f.dur = out + P.land + P.after;
  clip(f, 0, 'polearm_fugueWhirl', f.dur);
  f.moves.push({ who: 0, keys: [{ t: 0, ...at(c, 0) }, { t: P.raise, ...at(c, 0) }, { t: spin, ...at(c, P.rise * 0.7) }, { t: out - 0.3, ...at(c, P.rise) }, { t: out, ...at(c, P.rise) }, { t: out + P.land, ...at(c, 0) }] });
  // Round and round, faster and faster. They spread out over the turn, so none is behind another.
  const around = [...targets].sort((a, b) => angleOf(c, a.pos) - angleOf(c, b.pos)), base = n ? angleOf(c, around[0].pos) : 0;
  around.forEach((e, i) => {
    const own = angleOf(c, e.pos), slot = base + (i / n) * TAU, turnIn = ahead(slot, own) % TAU;
    const r = P.orbit[i % 2], y = P.high[0] + ((P.high[1] - P.high[0]) * ((i * 5) % 7)) / 6, start = own + (turnIn > Math.PI ? turnIn - TAU : turnIn);
    const keys = [{ t: P.raise, a: own, r: far(e.pos, c), y: e.pos.y }, { t: P.raise + P.draw * 0.5, a: (own + start) / 2 + 0.5, r: (far(e.pos, c) + r) / 2, y: y0 + y * 0.6 }];
    for (let k = 0; k <= 10; k++) { const u = k / 10; keys.push({ t: spin + u * P.spin, a: start + 1 + P.turns * TAU * (0.35 * u + 0.65 * u * u), r, y: y0 + y }); }
    f.moves.push({ who: e.id, keys, about: c });
    beat(f, P.raise, () => pose(e, 'flail'));
    e.fugueTurn = keys[keys.length - 1].a;
  });
  for (let k = 0; k < P.hits; k++) beat(f, spin + (P.spin * (k + 0.5)) / P.hits, (w) => { for (const e of targets) strike(w, f, e, k / P.hits); });
  beat(f, out, (w) => {
    emit(w, 'fugueFling', { pos: v(c.x, c.y + P.rise + CHEST, c.z), radius: 7 });
    around.forEach((e, i) => {
      const a = e.fugueTurn + 0.7, d = dirOf(a);
      delete e.fugueTurn;
      end(w, e, v(d.x * P.away, P.up + (i % 3), d.z * P.away));
    });
  });
  f.marks = { spin: P.raise, up: spin, fling: out, land: out + P.land };
  f.ribbon = [P.raise, f.dur - 0.4];
  f.slow.push([out, out + P.slowFor, P.slow]);

  function at(q, over) { return { x: q.x, y: y0 + over, z: q.z }; }
}

function dualKnife(world, f, targets, end) {
  const K = FUGUE.dualKnife;
  const order = chainFrom(f.at, targets), hops = [];
  while (hops.length < Math.max(K.least, order.length)) hops.push(order[hops.length % order.length]);
  const each = share(K.all, hops.length, K.hop);
  let t = K.crouch, at = f.at, way = f.fwd;
  clip(f, 0, 'dualKnife_fugueCrouch', K.crouch);
  face(f, 0, () => order[0].pos);
  hops.forEach((e, i) => {
    // Through it and out on the other side. When she comes from right beside it, she goes round to a new side.
    const rel = v(e.pos.x - at.x, 0, e.pos.z - at.z), l = len(rel);
    way = l > 0.4 ? scale(rel, 1 / l) : dirOf(Math.atan2(way.z, way.x) + 2.2);
    if (hops[i - 1] === e) way = dirOf(Math.atan2(rel.z, rel.x) + 0.9);
    const spot = onFloor(world, e.pos.x + way.x * (K.past + (e.radius || 0.4)), e.pos.z + way.z * (K.past + (e.radius || 0.4)));
    const to = way, t0 = t;
    beat(f, t0, (w) => { w.player.facing = { ...to }; });
    clip(f, t0, i % 2 ? 'dualKnife_fugueLeap2' : 'dualKnife_fugueLeap', each);
    f.moves.push({ who: 0, t0, t1: t0 + each, to: spot, high: K.high + (i % 2) * 0.5 });
    beat(f, t0 + each * 0.62, (w) => { strike(w, f, e); pose(e, 'cut'); });
    t += each;
    at = spot;
  });
  // Over backwards, away from all of them, and she stands with her back to them.
  const mid = scale(order.reduce((s, e) => add(s, e.pos), v()), 1 / order.length), off = sub(at, mid);
  const out = Math.hypot(off.x, off.z) > 0.6 ? Math.atan2(off.z, off.x) : Math.atan2(way.z, way.x);
  const stand = onFloor(world, at.x + Math.cos(out) * K.flipAway, at.z + Math.sin(out) * K.flipAway), flip = t, rest = t + K.flip, fall = rest + K.hold;
  beat(f, flip, (w) => { w.player.facing = dirOf(out); });
  clip(f, flip, 'dualKnife_fugueFlip', K.flip);
  f.moves.push({ who: 0, t0: flip, t1: rest, to: stand, high: K.flipHigh });
  clip(f, rest, 'dualKnife_fuguePose', K.hold + K.fall);
  beat(f, fall, (w) => {
    emit(w, 'fugueFall', { pos: { ...mid }, ids: order.map((e) => e.id), at: order.map((e) => ({ ...e.pos })) });
    order.forEach((e, i) => { const a = i * 2.4; end(w, e, v(Math.cos(a) * 3, 3.4, Math.sin(a) * 3)); });
  });
  f.stand = stand;
  f.mid = mid;
  f.marks = { go: K.crouch, flip, rest, fall };
  f.ribbon = [K.crouch, rest];
  f.slow.push([fall, fall + 0.4, K.slow]);
  f.dur = fall + K.fall;
}

function ballAndChain(world, f, targets, end) {
  const B = FUGUE.ballAndChain, c = f.at, p = world.player;
  const near = [...targets].sort((a, b) => far(a.pos, c) - far(b.pos, c)), half = Math.floor(near.length / 2);
  const a0 = Math.atan2(f.fwd.z, f.fwd.x);
  const reach = (e) => clamp(far(e.pos, c), ...B.reach);
  const key = (t, a, r, y) => { const d = dirOf(a); return { t, a, r, y: groundAt(world, c.x + d.x * r, c.z + d.z * r) + y }; };
  const keys = [key(0, a0 - 2.2, 1.4, 0.4), key(B.wind * 0.5, a0 - 1.2, 1.6, 0.8)];
  clip(f, 0, 'ballAndChain_fugueWind', B.wind);
  clip(f, B.wind, 'ballAndChain_fugueSpin', 0.4, true);
  // Where the ball comes down. The last one it hits is knocked there, and lies under it.
  const way = clearWay(world, c, a0, B.ahead), hole = onFloor(world, c.x + Math.cos(way) * B.ahead, c.z + Math.sin(way) * B.ahead);
  let t = B.wind, prey = null;
  B.laps.forEach((time, lap) => {
    const mine = (lap ? near.slice(half) : near.slice(0, half)).map((e) => ({ e, turn: ahead(angleOf(c, e.pos), a0) || TAU })).sort((x, y) => x.turn - y.turn);
    const start = a0 + lap * TAU, from = t, widest = mine.length ? Math.max(...mine.map((m) => reach(m.e))) : 3;
    if (!lap) keys.push(key(from, start, Math.min(3, widest), B.high));
    let lastTurn = 0;
    for (const { e, turn } of mine) {
      const when = from + (time * turn) / TAU;
      if (turn - lastTurn > 0.3 && turn < TAU - 0.25) { keys.push(key(when, start + turn, reach(e), B.high)); lastTurn = turn; }
      const off = dirOf(start + turn + Math.PI / 2 - 0.35);
      if (lap && e === mine[mine.length - 1].e) {
        prey = e;
        const lands = Math.min(when + 0.6, from + time + B.smash * 0.7);
        f.moves.push({ who: e.id, t0: when, t1: lands, to: hole, high: 2.4 });
        beat(f, when, (w) => { strike(w, f, e, 1.5); });
        beat(f, lands, () => { pose(e, 'down'); });
        continue;
      }
      beat(f, when, (w) => {
        strike(w, f, e, 1.5);
        end(w, e, v(off.x * B.away, B.up, off.z * B.away));
        w.hitstop = Math.max(w.hitstop, 0.035);
      });
    }
    t += time;
    keys.push(key(t, start + TAU, lap ? 4 : widest * 0.5 + 2, lap ? 1.6 : B.high));
  });
  // Up, over, and into the floor.
  const end0 = a0 + 2 * TAU, a1 = end0 + Math.max(0.9, ahead(way, end0)), down = t + B.smash;
  keys.push(key(t + B.smash * 0.55, (end0 + a1) / 2, 2, B.smashHigh), key(down, a1, B.ahead, 0.3), key(down + 0.3, a1, B.ahead, 0.3));
  f.moves.push({ who: 'end', keys, about: c });
  clip(f, t, 'ballAndChain_fugueSmash', B.smash + B.after);
  f.pile = hole;
  beat(f, 0, () => { p.tetherAt = v(); });
  f.step = (w) => {
    if (!f.end) return;
    p.tetherAt = f.end;
    const d = sub(f.end, c), l = Math.hypot(d.x, d.z);
    if (f.t < down && l > 0.3) p.facing = v(d.x / l, 0, d.z / l);
  };
  beat(f, down, (w) => {
    if (prey) { strike(w, f, prey, 2); end(w, prey, v(Math.cos(way) * 3, B.up * 1.4, Math.sin(way) * 3)); }
    emit(w, 'quake', { pos: { ...hole }, radius: B.quake }); emit(w, 'fugueSmash', { pos: { ...hole } });
    w.hitstop = Math.max(w.hitstop, 0.1);
  });
  f.marks = { spin: B.wind, lap2: B.wind + B.laps[0], smash: t, down };
  f.ribbon = [B.wind, down];
  f.slow.push([t + B.smash * 0.45, down, B.slow]);
  f.dur = down + B.after;
}

function axe(world, f, targets, end) {
  const X = FUGUE.axe, c = f.at;
  const order = chainFrom(c, targets), list = [];
  while (list.length < Math.max(X.least, order.length)) list.push(order[list.length % order.length]);
  const hand = v(c.x, c.y + 1.2, c.z), body = (e) => v(e.pos.x, e.pos.y + X.high, e.pos.z);
  let t = X.throw, at = hand;
  const keys = [{ t, ...hand }], ends = order.map((e) => list.lastIndexOf(e));
  list.forEach((e, i) => {
    let to = body(e);
    // Hit twice in a row (somebody alone): it goes out past and round, and comes back through.
    if (far(to, at) < 1.2) {
      const a = i * 2.3, out = X.leg[1] * 0.5;
      t += out;
      keys.push({ t, x: to.x + Math.cos(a) * 3.2, y: to.y + 1, z: to.z + Math.sin(a) * 3.2 });
    }
    t += clamp(dist(to, at) / X.speed, ...X.leg);
    keys.push({ t, ...to });
    const from = at, last = ends.includes(i);
    beat(f, t, (w) => {
      strike(w, f, e, last ? 1.5 : 1);
      if (!last) return;
      const d = sub(to, from), l = Math.hypot(d.x, d.z) || 1;
      end(w, e, v((d.x / l) * X.away, X.up, (d.z / l) * X.away));
    });
    at = to;
  });
  const back = t + X.back, away = Math.atan2(c.z - at.z, c.x - at.x);
  // A wide turn home, and in from behind her at the height of her hand.
  keys.push({ t: t + X.back * 0.5, x: (at.x + c.x) / 2 + Math.cos(away + 1.57) * 2, y: hand.y + 1.6, z: (at.z + c.z) / 2 + Math.sin(away + 1.57) * 2 });
  keys.push({ t: back, x: c.x - Math.cos(away) * 0.5, y: c.y + 1.55, z: c.z - Math.sin(away) * 0.5 });
  f.moves.push({ who: 'end', keys });
  clip(f, 0, 'axe_fugueThrow', X.throw + 0.2);
  face(f, 0, () => order[0].pos);
  clip(f, X.throw + 0.2, 'axe_fugueWait', Math.max(0.4, back - 0.22 - X.throw - 0.2));
  f.moves.push({ who: 'turn', t0: X.throw + 0.15, t1: Math.min(back - 0.3, X.throw + 0.9), a: away });
  clip(f, back - 0.22, 'axe_fugueCatch', 0.22 + X.after);
  beat(f, X.throw, (w) => emit(w, 'axeThrow', { pos: { ...hand } }));
  beat(f, back, (w) => { f.end = null; f.fly = null; emit(w, 'axeTaken', { pos: { ...hand } }); emit(w, 'fugueCatch', { pos: { ...hand } }); w.hitstop = Math.max(w.hitstop, 0.06); });
  f.marks = { throw: X.throw, home: t, back };
  f.slow.push([keys[keys.length - 3].t, keys[keys.length - 3].t + 0.12, X.slow]);
  f.dur = back + X.after;
}

const PLANS = { whip, polearm, dualKnife, ballAndChain, axe };

export const endingOf = (weapon) => FUGUE_KINDS[weapon] || FUGUE_OTHER;

// end(world, enemy, velocity, popped): what the ending does to one of them in the end (fury-fugue.js).
export function planEnding(world, targets, end) {
  const p = world.player, kind = endingOf(p.weapon), l = Math.hypot(p.facing.x, p.facing.z) || 1;
  const f = {
    kind, t: 0, dur: 1, swing: { weapon: kind, phase: 'active', key: 'fugue' }, at: { ...p.pos }, fwd: v(p.facing.x / l, 0, p.facing.z / l), mid: scale(targets.reduce((s, e) => add(s, e.pos), v()), 1 / targets.length),
    end: null, marks: {}, moves: [], beats: [], slow: [], next: 0
  };
  PLANS[kind](world, f, targets, end);
  f.beats.sort((a, b) => a.t - b.t);
  return f;
}

// Where a move has somebody at time t. from: where they were when it began.
// Where a move has its body at t. Nobody is flung through a wall: they slide along it.
function placeAt(m, t, from) {
  const at = pathAt(m, t, from), lim = TUNING.arena.half - 0.7;
  at.x = clamp(at.x, -lim, lim);
  at.z = clamp(at.z, -lim, lim);
  return at;
}

function pathAt(m, t, from) {
  if (m.keys) {
    const y = along(m.keys, t, 'y');
    if (!m.about) return v(along(m.keys, t, 'x'), y, along(m.keys, t, 'z'));
    const a = along(m.keys, t, 'a'), r = Math.max(0, along(m.keys, t, 'r'));
    return v(m.about.x + Math.cos(a) * r, y, m.about.z + Math.sin(a) * r);
  }
  const u = clamp((t - m.t0) / (m.t1 - m.t0), 0, 1);
  const s = m.shake ? m.shake * (0.4 + u) : 0;
  return v(from.x + (m.to.x - from.x) * u + s * Math.sin(t * 71 + m.who), from.y + (m.to.y - from.y) * u + m.high * 4 * u * (1 - u), from.z + (m.to.z - from.z) * u + s * Math.cos(t * 83 + m.who * 2));
}

const spanOf = (m) => (m.keys ? [m.keys[0].t, m.keys[m.keys.length - 1].t] : [m.t0, m.t1]);

function applyMove(world, f, m, was) {
  const [t0, t1] = spanOf(m);
  if (f.t < t0 || was > t1 || m.done) return;
  const p = world.player, e = typeof m.who === 'number' && m.who !== 0 ? findEnemy(world, m.who) : null;
  if (m.who === 'turn') {
    m.from ??= Math.atan2(p.facing.z, p.facing.x);
    const u = clamp((f.t - t0) / (t1 - t0), 0, 1), s = u * u * (3 - 2 * u);
    let by = (m.a - m.from) % TAU;
    if (by > Math.PI) by -= TAU; else if (by < -Math.PI) by += TAU;
    p.facing = dirOf(m.from + by * s);
  } else if (m.who === 'end') {
    const at = placeAt(m, f.t, null), d = f.end && sub(at, f.end), l = d ? len(d) : 0;
    f.end = at;
    // The axe in the air, as world.axe is one (render/axeFx.js draws both).
    if (f.kind === 'axe') f.fly = { state: 'fly', pos: at, dir: l > 1e-4 ? scale(d, 1 / l) : (f.fly?.dir || f.fwd), spin: f.t * FUGUE.axe.spin };
  }
  else if (m.who === 0) { m.from ||= { ...p.pos }; p.pos = placeAt(m, f.t, m.from); p.pos.y = Math.max(p.pos.y, groundAt(world, p.pos.x, p.pos.z)); }
  else if (alive(e) && e.state === 'abused') {
    m.from ||= { ...e.pos };
    const to = placeAt(m, f.t, m.from), dx = f.at.x - to.x, dz = f.at.z - to.z, l = Math.hypot(dx, dz);
    e.pos = to;
    if (m.about && l > 0.2) e.facing = v(dx / l, 0, dz / l);
  }
  if (f.t >= t1) m.done = true;
}

// One step of the ending (or of another film planned the same way: vibratoCounter.js). True while it goes on.
export function stepEnding(world, f, dt) {
  const was = f.t, p = world.player;
  f.t += dt;
  for (const m of f.moves) applyMove(world, f, m, was);
  if (f.step) f.step(world);
  while (f.next < f.beats.length && f.beats[f.next].t <= f.t) f.beats[f.next++].run(world);
  const slow = f.slow.find(([a, b]) => f.t >= a && f.t < b);
  world.timeScale = slow ? slow[2] : 1;
  p.vel = v();
  return f.t < f.dur;
}

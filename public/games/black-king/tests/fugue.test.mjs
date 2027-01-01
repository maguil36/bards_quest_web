// fugue.test.mjs: Fury Fugue's mass Abuse as a film, one ending per weapon (sim/motifs/fugueEndings.js, data/fugue.js).
// A case is a crowd of enemies at 2 to 11 m on every side, or standing on a hill, or with her on a wall, or 4 m up in the
// air. The ending plays by itself, so each case is pressed and run to its end once (memoised, see played()).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif, abortMotif } from '../sim/motifs/index.js';
import { groundAt } from '../sim/ground.js';
import { TUNING } from '../data/tuning.js';
import { FINALE } from '../data/fraymotifs.js';
import { HILLS } from '../data/field.js';
import { WAVES } from '../data/waves.js';
import { CLIPS } from '../anims/index.js';
import { pointAt } from '../anims/fk.js';

const WEAPONS = ['whip', 'polearm', 'dualKnife', 'ballAndChain', 'axe'];
const SIZES = [1, 2, 5, 12];
// The crowd is the first n of this list, so a crowd of 2 has a pawn and a rook, and one of 5 has every kind of heavy and pawn.
const MIX = ['pawn', 'rook', 'shieldPawn', 'bishop', 'leadPawn', 'rangedPawn', 'pawn', 'shieldPawn', 'rook', 'pawn', 'leadPawn', 'bishop'];
const PAWNS = new Set(['pawn', 'shieldPawn', 'rangedPawn', 'leadPawn']);
const HEAVY = new Set(['rook', 'bishop']);
const HALF = TUNING.arena.half;
const CAP = 15;        // s: a run that has not ended by now is stuck
const MAX_SPAN = 9;    // s: the ending ends by itself within this
const SETTLE = 1;      // s after the end, to see that she stays where she should
const GAP = 0.12;      // s allowed between one clip's end and the next clip's start
const KILL_RAGE = TUNING.abuse.rage * TUNING.abuse.antagonizedFactor;   // what an antagonized kill gives

const count = (events, type) => events.filter((e) => e.type === type).length;
const label = (c) => `${c.weapon} ${c.where} ${c.n}${c.broken ? ' broken heavies' : ''}${c.clear ? ' last wave' : ''}`;
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// Keeps a crowd spot inside the walls, with room to spare.
const inside = (x) => Math.max(-HALF + 1.5, Math.min(HALF - 1.5, x));

// Her, with Fury Fugue armed and her weapon in hand, and the crowd around her. where: flat (the middle), hill (the top of the
// hill at 31, -27), wall (up the west wall, 1.5 m off the floor, up along +x), air (4 m up over the middle).
// clear: empty the field first (for the last wave). broken: every rook and bishop starts broken.
function scene({ weapon, n, where = 'flat', seed = 1, scenario = 'empty', broken = false, clear = false }) {
  const w = createWorld({ seed, scenario });
  w.debug.freezeAI = true;
  w.player.anthem = 100;
  w.player.weapon = weapon;
  w.player.hp = 50;
  w.player.rage = 0;
  ok(startMotif(w, 'fury-fugue'), 'fury fugue starts');
  // The goal met and the countdown in its last FINALE seconds: armed on the next step.
  w.motif.progress = w.motif.goal;
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT);
  ok(w.motif.armed, 'armed in the finale');
  if (clear) { w.enemies.length = 0; w.wave.queue.length = 0; }
  const p = w.player;
  if (where === 'hill') {
    const h = HILLS.find((o) => o.x === 31 && o.z === -27);
    p.pos = v(h.x, groundAt(w, h.x, h.z), h.z);
  }
  if (where === 'wall') {
    p.up = v(1, 0, 0);
    p.pos = v(-(HALF - 1), 1.5, 0);
    p.grounded = false;
  }
  if (where === 'air') {
    p.pos = v(0, 4, 0);
    p.grounded = false;
  }
  for (let i = 0; i < n; i++) {
    // 2 to 11 m out, spread round her so that no two stand on the same line.
    const a = (i / n) * Math.PI * 2 + 0.3, d = 2 + ((i * 7) % 10);
    const x = inside(p.pos.x + Math.cos(a) * d), z = inside(p.pos.z + Math.sin(a) * d);
    // The first one is broken, so that the Abuse press has one in reach (abuse.js findBroken: 3 m). Out of the air, nobody
    // on the floor is that close to her, so it hangs beside her at her own height.
    const first = i === 0;
    const y = first && where === 'air' ? p.pos.y - 0.5 : groundAt(w, x, z);
    const e = spawnEnemy(w, MIX[i], v(x, y, z));
    e.vel = v();
    if (broken && HEAVY.has(e.type)) { e.hp = e.maxHp * TUNING.abuse.brokenAt; e.broken = true; }
    if (first) { e.hp = e.maxHp * TUNING.abuse.brokenAt; e.broken = true; }
  }
  return w;
}

// Presses the armed Abuse, runs the ending to its end, then SETTLE s more. Keeps a frame of every step: her, the enemies,
// the flags the tests read. audit() looks at the rules that hold at every step.
function play(c) {
  const w = scene(c);
  const rec = { c, w, base: 0, events: [], frames: [], held0: [], ended: false, steps: 0, problems: {}, abuses0: w.stats.abuses };
  const frame = () => {
    const p = w.player, fin = w.motif && w.motif.data.finish;
    return {
      time: w.time - rec.base, motif: !!w.motif, ft: fin ? fin.t : null,
      fly: fin && fin.fly ? { ...fin.fly.pos } : null, pile: fin && fin.pile ? { ...fin.pile } : null,
      axe: !!w.axe, timeScale: w.timeScale, staged: p.staged, state: p.state, weapon: p.weapon,
      tetherId: p.tetherId, tetherAt: p.tetherAt ? { ...p.tetherAt } : null, motifHold: p.motifHold,
      p: { x: p.pos.x, y: p.pos.y, z: p.pos.z }, up: { ...p.up }, ground: groundAt(w, p.pos.x, p.pos.z),
      enemies: w.enemies.map((e) => ({
        id: e.id, type: e.type, state: e.state, hp: e.hp, maxHp: e.maxHp,
        x: e.pos.x, y: e.pos.y, z: e.pos.z, ground: groundAt(w, e.pos.x, e.pos.z)
      }))
    };
  };
  const press = run(w, DT, { pressed: { abuse: true } });
  rec.events.push(...press);
  const start = press.find((e) => e.type === 'fugueStart');
  ok(start, `${label(c)}: the press starts the ending`);
  rec.base = start.time;
  rec.kind = start.kind;
  rec.dur = start.duration;
  rec.marks = w.motif.data.finish.marks;
  rec.rage0 = w.player.rage;
  rec.held0 = w.enemies.filter((e) => e.state === 'abused').map((e) => e.id);
  rec.frames.push(frame());
  while (w.motif && rec.steps < CAP / DT) {
    rec.events.push(...run(w, DT));
    rec.steps++;
    rec.frames.push(frame());
  }
  rec.ended = !w.motif;
  for (let i = 0; i < SETTLE / DT; i++) {
    rec.events.push(...run(w, DT));
    rec.frames.push(frame());
  }
  audit(rec);
  return rec;
}

// The rules that hold at every step: nothing is NaN, nobody held sinks more than 0.06 m or leaves the walls, and nobody
// held moves more than 4 m between two steps. Each problem is listed with its time, the first few are kept.
function audit(rec) {
  const pr = { nan: [], under: [], outside: [], jump: [] };
  let prev = null;
  for (const f of rec.frames) {
    if (![f.p.x, f.p.y, f.p.z].every(Number.isFinite)) pr.nan.push(`she at ${f.time.toFixed(2)} s`);
    for (const e of f.enemies) {
      if (![e.x, e.y, e.z].every(Number.isFinite)) pr.nan.push(`${e.type} ${e.id} at ${f.time.toFixed(2)} s`);
      if (e.state !== 'abused') continue;
      if (e.y - e.ground < -0.06) pr.under.push(`${e.type} ${e.id} ${(e.y - e.ground).toFixed(3)} m under at ${f.time.toFixed(2)} s`);
      if (Math.abs(e.x) > HALF || Math.abs(e.z) > HALF) pr.outside.push(`${e.type} ${e.id} at ${e.x.toFixed(2)}, ${e.z.toFixed(2)}`);
      const before = prev && prev.enemies.find((o) => o.id === e.id);
      if (before && before.state === 'abused') {
        const d = dist3(e, before);
        if (d > 4) pr.jump.push(`${e.type} ${e.id} moved ${d.toFixed(2)} m at ${f.time.toFixed(2)} s`);
      }
    }
    prev = f;
  }
  rec.problems = pr;
}

// The enemy as the last frame that has it shows it (the dead leave the list at some point).
function finalOf(rec, id) {
  for (let i = rec.frames.length - 1; i >= 0; i--) {
    const e = rec.frames[i].enemies.find((o) => o.id === id);
    if (e) return e;
  }
  return null;
}

const typeOf = (rec, id) => finalOf(rec, id).type;
const lastFrame = (rec) => rec.frames[rec.frames.length - 1];

const cache = new Map();
const played = (c) => {
  const key = JSON.stringify(c);
  if (!cache.has(key)) cache.set(key, play(c));
  return cache.get(key);
};

const CASES = [];
for (const weapon of WEAPONS) {
  for (const n of SIZES) CASES.push({ weapon, n, where: 'flat' });
  CASES.push({ weapon, n: 12, where: 'flat', broken: true });
  CASES.push({ weapon, n: 12, where: 'hill' }, { weapon, n: 5, where: 'wall' }, { weapon, n: 5, where: 'air' });
}

// ---------- every weapon, every crowd ----------

test('fugue: each ending runs by itself within 9 s, succeeds, kills every pawn, halves each rook and bishop (or kills a broken one), and hits every held enemy', () => {
  for (const c of CASES) {
    const r = played(c), L = label(c);
    ok(r.ended, `${L}: the ending ends by itself within ${CAP} s`);
    ok(r.steps * DT <= MAX_SPAN, `${L}: ends after ${(r.steps * DT).toFixed(2)} s, within ${MAX_SPAN}`);
    const end = r.events.find((e) => e.type === 'motifEnd');
    ok(end && end.success === true, `${L}: success`);
    for (const id of r.held0) {
      const e = finalOf(r, id);
      if (PAWNS.has(e.type)) {
        eq(e.state, 'dead', `${L}: ${e.type} ${id} dies`);
      } else if (c.broken) {
        eq(e.state, 'dead', `${L}: broken ${e.type} ${id} dies`);
      } else {
        ok(e.state !== 'dead' && e.state !== 'abused', `${L}: ${e.type} ${id} alive and let go`);
        near(e.hp, e.maxHp * 0.5, 1e-6, `${L}: ${e.type} ${id} half its health`);
      }
      ok(r.events.some((x) => x.type === 'fugueHit' && x.enemyId === id), `${L}: ${e.type} ${id} got a fugueHit`);
    }
  }
});

test('fugue: each kill gives the Rage an Abuse gives and no health, and the Abuse counts once', () => {
  for (const c of CASES) {
    const r = played(c), L = label(c);
    const kills = count(r.events.filter((e) => e.abused && e.type === 'enemyDied'), 'enemyDied');
    near(r.w.player.rage - r.rage0, kills * KILL_RAGE, 1e-6, `${L}: Rage for ${kills} kills`);
    eq(r.w.player.hp, 50, `${L}: no health for ${kills} kills`);
    eq(r.w.stats.abuses, r.abuses0 + 1, `${L}: one abuse counted`);
  }
});

test('fugue: no position is NaN; nobody held goes more than 0.06 m under the floor or outside the walls; nobody held jumps more than 4 m in a step', () => {
  for (const c of CASES) {
    const r = played(c), L = label(c);
    for (const k of ['nan', 'under', 'outside', 'jump']) {
      eq(r.problems[k].length, 0, `${L} ${k}: first ${r.problems[k].slice(0, 2).join('; ')}`);
    }
  }
});

test('fugue: every clip named exists in CLIPS, the clips leave her no gap, and the last clip lasts to the end of the ending', () => {
  for (const c of CASES) {
    const r = played(c), L = label(c);
    const clips = r.events.filter((e) => e.type === 'fugueClip');
    ok(clips.length > 0, `${L}: the ending has clips`);
    for (const e of clips) ok(CLIPS[e.clip], `${L}: clip ${e.clip} exists`);
    ok(clips[0].time - r.base <= DT + 1e-9, `${L}: the first clip starts at once`);
    for (let i = 0; i + 1 < clips.length; i++) {
      const a = clips[i], b = clips[i + 1];
      // A loop repeats until the next clip starts, so only a clip that plays once can leave a gap.
      if (a.loop) continue;
      const gap = (b.time - a.time) - a.duration;
      // Each clip starts on the step that passes its time, so a start can be one step late.
      ok(gap <= GAP + DT, `${L}: ${(gap).toFixed(3)} s gap after ${a.clip}`);
    }
    const last = clips[clips.length - 1];
    if (!last.loop) {
      const upTo = last.time - r.base + last.duration;
      ok(upTo >= r.dur - DT, `${L}: the last clip ${last.clip} ends at ${upTo.toFixed(2)} s, the ending at ${r.dur.toFixed(2)} s`);
    }
  }
});

test('fugue: afterwards she is free and on the floor: time back to 1, not staged, no tether, no hold, her own weapon, feet on the ground', () => {
  for (const c of CASES) {
    const r = played(c), L = label(c), p = r.w.player, last = lastFrame(r);
    eq(r.w.timeScale, 1, `${L}: time scale`);
    eq(p.staged, false, `${L}: not staged`);
    eq(p.tetherId, null, `${L}: no tether`);
    eq(p.tetherAt, null, `${L}: no tether point`);
    eq(p.state, 'free', `${L}: free`);
    eq(p.motifHold, null, `${L}: no hold`);
    eq(p.weapon, c.weapon, `${L}: her weapon`);
    ok(Math.abs(p.pos.y - groundAt(r.w, p.pos.x, p.pos.z)) <= 0.02, `${L}: feet ${(last.p.y - last.ground).toFixed(3)} m off the floor`);
  }
});

test('fugue: started on a wall or 4 m up in the air, she is upright all the way, and on the floor at the start and the end', () => {
  for (const c of CASES.filter((x) => x.where === 'wall' || x.where === 'air')) {
    const r = played(c), L = label(c);
    const tipped = r.frames.find((f) => f.up.y < 0.99);
    ok(!tipped, `${L}: not upright at ${tipped && tipped.time.toFixed(2)} s`);
    // The polearm lifts her on purpose, so during the ending only sinking counts as off the floor.
    const sunk = r.frames.find((f) => f.motif && f.p.y - f.ground < -0.02);
    ok(!sunk, `${L}: under the floor at ${sunk && sunk.time.toFixed(2)} s`);
    const first = r.frames[0], last = lastFrame(r);
    ok(Math.abs(first.p.y - first.ground) <= 0.02, `${L}: on the floor at the start (${(first.p.y - first.ground).toFixed(3)} m)`);
    ok(Math.abs(last.p.y - last.ground) <= 0.02, `${L}: on the floor after (${(last.p.y - last.ground).toFixed(3)} m)`);
  }
});

test('fugue: Extend during the ending does nothing and costs no Rage', () => {
  for (const weapon of WEAPONS) {
    const w = scene({ weapon, n: 5 });
    run(w, DT, { pressed: { abuse: true } });
    run(w, 0.3);
    ok(w.motif && w.motif.ending, `${weapon}: still in the ending`);
    const rage = w.player.rage, endingDuration = w.motif.endingDuration;
    const events = run(w, DT, { pressed: { extend: true } });
    eq(count(events, 'motifExtend'), 0, `${weapon}: no extend`);
    eq(w.player.rage, rage, `${weapon}: no Rage spent`);
    eq(w.motif.endingDuration, endingDuration, `${weapon}: the film is not longer`);
  }
});

test('fugue: abortMotif in the middle of the ending restores all of the afterwards list and leaves no enemy abused', () => {
  for (const weapon of WEAPONS) {
    const w = scene({ weapon, n: 5 });
    run(w, DT, { pressed: { abuse: true } });
    run(w, w.motif.data.finish.dur / 2);
    ok(w.motif && w.motif.ending, `${weapon}: in the middle of the ending`);
    abortMotif(w);
    eq(w.motif, null, `${weapon}: motif gone`);
    const p = w.player;
    eq(w.timeScale, 1, `${weapon}: time back`);
    eq(p.staged, false, `${weapon}: not staged`);
    eq(p.tetherId, null, `${weapon}: no tether`);
    eq(p.tetherAt, null, `${weapon}: no tether point`);
    eq(p.state, 'free', `${weapon}: free`);
    eq(p.motifHold, null, `${weapon}: no hold`);
    eq(p.weapon, weapon, `${weapon}: her weapon`);
    ok(!w.axe, `${weapon}: world.axe null`);
    // Let her settle: if she was in the air when it stopped, she comes down under her own physics.
    run(w, 1);
    ok(!w.enemies.some((e) => e.state === 'abused'), `${weapon}: no enemy left abused`);
    near(p.pos.y, groundAt(w, p.pos.x, p.pos.z), 0.02, `${weapon}: feet on the ground a second later`);
  }
});

test('fugue: when it kills the last enemy of the last wave, waveClear and gameWon come only after motifEnd', () => {
  const last = WAVES.length;
  for (const weapon of WEAPONS) {
    // Broken heavies, so that the slash-free ending kills everything: a rook at half health would stay the last one alive.
    const r = play({ weapon, n: 3, where: 'flat', scenario: `wave-${last}`, clear: true, broken: true });
    const end = r.events.findIndex((e) => e.type === 'motifEnd');
    const clear = r.events.findIndex((e) => e.type === 'waveClear' && e.n === last);
    const won = r.events.findIndex((e) => e.type === 'gameWon');
    ok(end >= 0 && clear >= 0 && won >= 0, `${weapon}: motifEnd, waveClear and gameWon all happen`);
    ok(end < clear, `${weapon}: waveClear only after motifEnd`);
    ok(clear < won, `${weapon}: gameWon after waveClear`);
    eq(r.events[end].success, true, `${weapon}: the ending succeeds`);
  }
});

test('fugue: same seed and input give the same positions, step by step, for every weapon', () => {
  const trail = (r) => JSON.stringify(r.frames.map((f) => [f.time, f.p, f.enemies.map((e) => [e.id, e.state, e.x, e.y, e.z, e.hp])]));
  for (const weapon of WEAPONS) {
    const c = { weapon, n: 12, where: 'flat', seed: 9 };
    eq(trail(play(c)), trail(play(c)), `${weapon}: same positions`);
  }
});

// ---------- what each weapon promises ----------

test('fugue whip: the tether is on the nearest enemy after the grab; the heap is within 2.5 m, goes over 5 m up together, and nobody dies before the burst', () => {
  for (const c of CASES.filter((x) => x.weapon === 'whip')) {
    const r = played(c), L = label(c);
    const first = r.frames[0];
    const flat = (e) => Math.hypot(e.x - first.p.x, e.z - first.p.z);
    const nearest = first.enemies.filter((e) => r.held0.includes(e.id)).sort((a, b) => flat(a) - flat(b))[0];
    const at = (name) => r.frames.find((f) => f.ft != null && f.ft >= r.marks[name]);
    const grab = at('grab'), rip = at('rip'), hush = at('hush');
    ok(grab && grab.tetherId === nearest.id, `${L}: tether on ${grab && grab.tetherId}, the nearest is ${nearest.id}`);
    ok(rip && rip.pile && hush, `${L}: a heap, and a hush`);
    for (const id of r.held0) {
      const low = rip.enemies.find((e) => e.id === id), high = hush.enemies.find((e) => e.id === id);
      ok(dist3(low, rip.pile) <= 2.5, `${L}: ${low.type} ${id} is ${dist3(low, rip.pile).toFixed(2)} m from the heap`);
      eq(high.state, 'abused', `${L}: ${high.type} ${id} still held in the air`);
      ok(high.y - rip.pile.y > 5, `${L}: ${high.type} ${id} is ${(high.y - rip.pile.y).toFixed(2)} m up`);
    }
    for (const d of r.events.filter((e) => e.type === 'enemyDied' && e.abused)) ok(d.time - r.base >= r.marks.burst - DT, `${L}: ${d.enemyId} dies before the burst`);
    // Off the floor in one movement: nobody jumps to another one's place in the heap.
    const up = r.frames.filter((f) => f.ft != null && f.ft > r.marks.down + 0.1 && f.ft < r.marks.storm);
    for (let i = 1; i < up.length; i++) for (const id of r.held0) {
      const was = up[i - 1].enemies.find((e) => e.id === id), is = up[i].enemies.find((e) => e.id === id);
      ok(dist3(was, is) < 0.75, `${L}: ${is.type} ${id} jumps ${dist3(was, is).toFixed(2)} m at ${up[i].ft.toFixed(2)} s`);
    }
    for (const type of ['fugueRip', 'fugueHush', 'fugueCrack', 'fugueBurst']) eq(count(r.events, type), 1, `${L}: one ${type}`);
    ok(count(r.events, 'fugueLash') >= 10, `${L}: ${count(r.events, 'fugueLash')} lashes`);
  }
});

test('fugue polearm: she rises over 1 m, and comes down onto the floor', () => {
  for (const c of CASES.filter((x) => x.weapon === 'polearm')) {
    const r = played(c), L = label(c);
    const top = Math.max(...r.frames.map((f) => f.p.y - f.ground));
    ok(top > 1, `${L}: rises ${top.toFixed(2)} m`);
    const last = lastFrame(r);
    near(last.p.y, last.ground, 0.02, `${L}: down on the floor`);
  }
});

test('fugue polearm: the whole ending is one clip, polearm_fugueWhirl, as long as the film', () => {
  for (const c of CASES.filter((x) => x.weapon === 'polearm')) {
    const r = played(c), L = label(c);
    const clips = r.events.filter((e) => e.type === 'fugueClip');
    eq(clips.length, 1, `${L}: one clip`);
    eq(clips[0].clip, 'polearm_fugueWhirl', `${L}: the whirl`);
    near(CLIPS.polearm_fugueWhirl.duration, r.dur, 1e-9, `${L}: the clip is as long as the film`);
  }
});

test('fugue polearm: the pole never stops turning, over 700 degrees a second, always the same way round, from 0.4 s to 0.6 s before the end', () => {
  const C = CLIPS.polearm_fugueWhirl, D = C.duration, DT_S = 1 / 120;
  // The direction of the pole on the floor: from a point 0.2 m down the weapon of her right hand to one 2.8 m down it.
  const heading = (s) => {
    const a = pointAt(C, { hand: 'R', along: 0.2 }, s / D), b = pointAt(C, { hand: 'R', along: 2.8 }, s / D);
    return Math.atan2(b[2] - a[2], b[0] - a[0]);
  };
  const rates = [];
  let prev = heading(0);
  for (let s = DT_S; s <= D - 0.6 + 1e-9; s += DT_S) {
    const h = heading(s);
    if (s >= 0.4) {
      let d = h - prev;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      rates.push((d / DT_S) * (180 / Math.PI));
    }
    prev = h;
  }
  ok(rates.length > 100, `${rates.length} stretches sampled`);
  const sign = Math.sign(rates[0]);
  const slow = rates.filter((r) => Math.abs(r) <= 700 || Math.sign(r) !== sign);
  eq(slow.length, 0, `stretches not turning 700 deg/s the same way: first ${slow.slice(0, 3).map((r) => r.toFixed(0)).join(', ')}`);
});

test('fugue dualKnife: at least 3 hops, nobody dies before the fall, and every pawn dies on the same step', () => {
  for (const c of CASES.filter((x) => x.weapon === 'dualKnife')) {
    const r = played(c), L = label(c);
    ok(count(r.events, 'fugueHit') >= 3, `${L}: ${count(r.events, 'fugueHit')} hops, at least 3`);
    const deaths = r.events.filter((e) => e.type === 'enemyDied' && e.abused);
    for (const d of deaths) {
      ok(d.time - r.base >= r.marks.fall - DT - 1e-9, `${L}: ${d.enemyId} dies at ${(d.time - r.base).toFixed(3)} s, before the fall at ${r.marks.fall} s`);
    }
    const pawnDeaths = deaths.filter((d) => PAWNS.has(typeOf(r, d.enemyId)));
    eq(pawnDeaths.length, r.held0.filter((id) => PAWNS.has(typeOf(r, id))).length, `${L}: every pawn dies`);
    eq(new Set(pawnDeaths.map((d) => d.time)).size, 1, `${L}: the pawns die on one step`);
  }
});

test('fugue ballAndChain: every enemy but the last is dead or hurt before the smash, and the smash is for the last', () => {
  for (const c of CASES.filter((x) => x.weapon === 'ballAndChain')) {
    const r = played(c), L = label(c);
    const smash = r.frames.find((f) => f.ft != null && f.ft >= r.marks.smash);
    ok(smash, `${L}: a frame at the smash`);
    const whole = (f, id) => { const e = f.enemies.find((o) => o.id === id); return !!e && e.state !== 'dead' && e.hp >= e.maxHp; };
    const left = r.held0.filter((id) => whole(smash, id));
    ok(left.length <= 1, `${L}: enemies ${left} are neither dead nor hurt at the smash`);
    const after = r.frames.find((f) => f.ft != null && f.ft > r.marks.down + DT);
    ok(after, `${L}: a frame after the smash`);
    for (const id of r.held0) ok(!whole(after, id), `${L}: enemy ${id} is neither dead nor hurt after the smash`);
  }
});

test('fugue axe: the flying axe is there from the throw to the hand and gone after it, and world.axe stays null', () => {
  for (const c of CASES.filter((x) => x.weapon === 'axe')) {
    const r = played(c), L = label(c), m = r.marks;
    for (const type of ['axeThrow', 'axeTaken', 'fugueCatch']) ok(count(r.events, type) >= 1, `${L}: ${type} event`);
    const flying = r.frames.filter((f) => f.ft != null && f.ft > m.throw + DT && f.ft < m.back - DT);
    ok(flying.length > 0, `${L}: frames while the axe flies`);
    for (const f of flying) ok(f.fly, `${L}: no axe in the air at ${f.ft.toFixed(2)} s`);
    for (const f of r.frames) {
      ok(!f.axe, `${L}: world.axe is null at ${f.time.toFixed(2)} s`);
      if (f.ft != null && f.ft > m.back + DT) ok(f.fly === null, `${L}: an axe in the air after the hand at ${f.ft.toFixed(2)} s`);
    }
  }
});

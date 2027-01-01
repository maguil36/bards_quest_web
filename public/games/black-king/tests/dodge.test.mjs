// The dodge (sim/avenge.js): which attacks it counts, when she can, and what it covers.
import { test, eq, ok, near, run, inStance } from './kit.mjs';
import { foe, tonicWorld, once, input, dodgeStarts } from './dodgeKit.mjs';
import { createWorld, step, DT } from '../sim/world.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { ENEMIES } from '../data/enemies.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif } from '../sim/motifs/index.js';

// ---------- which attacks a dodge counts (sim/avenge.js: threats, settleDodges, judgeHit) ----------

// Steps `seconds` and returns every event with the clock as it was after its step: { ...event, at }.
function timed(w, seconds, first = {}) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    step(w, input(i === 0 ? first : {}));
    for (const e of w.events) out.push({ ...e, at: w.time });
  }
  return out;
}
const PRESS = { pressed: { avenge: true }, held: { avenge: true } };
// An enemy whose blow glints now and lands s s from now.
const told = (w, s, o = {}) => foe(w, { state: 'windup', ai: { lastHp: 100, told: true, hitDone: false, blowAt: w.time + s }, ...o });
const dodgesOf = (events) => events.filter((x) => x.type === 'dodge');

test('a dodge away from a told blow counts one dodge after the blow, though nothing touched her', () => {
  const w = tonicWorld();
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  const landsAt = w.time + 0.3;
  const dodges = dodgesOf(timed(w, 1, PRESS));
  eq(dodges.length, 1, 'one dodge');
  eq(dodges[0].sourceId, e.id, 'from the told enemy');
  ok(dodges[0].at >= landsAt, `counted after its moment (${dodges[0].at} >= ${landsAt})`);
  eq(w.player.hp, w.player.maxHp, 'nothing touched her');
  ok(Math.hypot(w.player.pos.x - e.pos.x, w.player.pos.z - e.pos.z) > 3, 'she got away from it');
});

test('a told blow broken off before it lands (its enemy in flinch after the dodge began) does not count', () => {
  const w = tonicWorld();
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging');
  e.state = 'flinch';
  e.stateTime = 0;
  eq(dodgesOf(timed(w, 1)).length, 0, 'no dodge counted');
});

test('two told enemies in reach count two dodges, one for each', () => {
  const w = tonicWorld();
  const a = told(w, 0.3, { pos: v(-1, 0, -3) });
  const b = told(w, 0.3, { pos: v(1, 0, -3) });
  const dodges = dodgesOf(timed(w, 1, PRESS));
  eq(dodges.length, 2, 'two dodges');
  ok(dodges.some((d) => d.sourceId === a.id), 'one for the first');
  ok(dodges.some((d) => d.sourceId === b.id), 'one for the second');
});

test('a told blow that hits her during the dodge is counted once, not again when its moment passes', () => {
  const w = tonicWorld();
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'the hit is dodged');
  eq(dodgesOf(timed(w, 1)).length, 0, 'no second count later');
});

test('a dodge costs exactly TUNING.dodge.cost Rage', () => {
  const w = tonicWorld();
  w.player.rage = 50;
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging');
  near(w.player.rage, 50 - TUNING.dodge.cost, 1e-9, 'rage after the dodge');
});

test('with less Rage than a dodge costs: no dodge, one noRage with why dodge, Rage unchanged, and the press is used up', () => {
  const w = tonicWorld();
  w.player.rage = TUNING.dodge.cost / 2;
  const events = run(w, DT, PRESS);
  ok(w.player.state !== 'dodge', 'no dodge');
  eq(noRages(events).length, 1, 'one noRage');
  eq(noRages(events)[0].why, 'dodge', 'why dodge');
  eq(dodgeStarts(events), 0, 'no dodgeStart');
  near(w.player.rage, TUNING.dodge.cost / 2, 1e-9, 'rage kept');
  w.player.rage = TUNING.rage.max;
  eq(dodgeStarts(run(w, 0.3)), 0, 'the press is not kept for later');
});

test('a dodged attack resets her idle time', () => {
  const w = tonicWorld();
  w.player.idleTime = 5;
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'the hit is dodged');
  eq(w.player.idleTime, 0, 'idle time reset');
});

test('a dodge that nothing touched also resets her idle time, at the step it counts', () => {
  const w = tonicWorld();
  w.player.idleTime = 5;
  told(w, 0.3, { pos: v(0, 0, -3) });
  let counted = null;
  for (let i = 0; i < 90 && counted === null; i++) {
    step(w, input(i === 0 ? PRESS : {}));
    if (w.events.some((x) => x.type === 'dodge')) counted = w.player.idleTime;
  }
  ok(counted !== null, 'the dodge counted');
  eq(counted, 0, 'idle time at that step');
});

test('a shot about to reach her counts a dodge when she dodged out of its way', () => {
  const w = tonicWorld();
  const shooter = foe(w, { pos: v(0, 0, -6) });
  spawnProjectile(w, { owner: shooter.id, pos: v(0, 1, -2), vel: v(0, 0, 10), radius: 0.3, damage: 8, life: 2 });
  const landsAt = w.time + 0.2;
  // She dodges sideways, off the line of the shot, so that it goes past her.
  const side = { pressed: { avenge: true }, held: { avenge: true }, move: { x: 1, y: 0 }, look: v(0, 0, -1) };
  const dodges = dodgesOf(timed(w, 1, side));
  eq(dodges.length, 1, 'one dodge');
  eq(dodges[0].sourceId, shooter.id, 'the shooter');
  ok(dodges[0].at >= landsAt, `counted when the shot was due (${dodges[0].at} >= ${landsAt})`);
  eq(w.player.hp, w.player.maxHp, 'not hit');
});

test('a shot she hopped straight back from counts once and does not hit her afterwards', () => {
  const w = tonicWorld();
  const shooter = foe(w, { pos: v(0, 0, -6) });
  w.player.facing = v(0, 0, -1);
  spawnProjectile(w, { owner: shooter.id, pos: v(0, 1, -2), vel: v(0, 0, 10), radius: 0.3, damage: 8, life: 3 });
  const events = timed(w, 2, { ...PRESS, look: v(0, 0, -1) });
  ok(w.player.pos.z > 3, 'she went back along its line');
  eq(dodgesOf(events).length, 1, 'one dodge');
  eq(w.player.hp, w.player.maxHp, 'not hit');
});

test('a rook charge she dodges counts once, whether it runs past her or runs out short of her', () => {
  // [name, how far off the charge begins, the way she dodges]
  for (const [name, dist, move] of [['past her', 6, { x: 1, y: 0 }], ['short of her', 9.5, { x: 0, y: -1 }]]) {
    const w = tonicWorld();
    const rook = spawnEnemy(w, 'rook', v(0, 0, -dist));
    run(w, DT);
    w.debug.freezeAI = false;
    Object.assign(rook, { state: 'charge', stateTime: 0, hasToken: true });
    Object.assign(rook.ai, { attack: 'charge', chargeDir: v(0, 0, 1), told: false, hitDone: false });
    let pressed = false, told = false;
    const events = [];
    for (let i = 0; i < 1.5 / DT; i++) {
      const press = told && !pressed;
      step(w, input({ look: v(0, 0, -1), ...(press ? { ...PRESS, move } : {}) }));
      pressed = pressed || press;
      told = told || w.events.some((x) => x.type === 'tell');
      events.push(...w.events);
    }
    ok(pressed, `${name}: the charge glinted`);
    eq(events.filter((x) => x.type === 'playerHurt').length, 0, `${name}: it missed her`);
    eq(dodgesOf(events).length, 1, `${name}: one dodge`);
  }
});

test('the blow of an attack she dodged touches her after the dodge: dodged, no damage, and it counts once', () => {
  const w = tonicWorld();
  const e = told(w, 0.4, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  run(w, TUNING.dodge.time + 0.02);
  eq(w.player.state, 'free', 'the dodge is over');
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'it is dodged after all');
  eq(w.player.hp, w.player.maxHp, 'no damage');
  eq(w.events.filter((x) => x.type === 'dodge').length, 1, 'counted at that blow');
  eq(dodgesOf(timed(w, 1)).length, 0, 'and not again later');
});

// ---------- the dodge in Tempest Tonic (sim/avenge.js: tryDodge, dodgeFree, updateAvenge) ----------

const tonicAt = (rage = 50) => { const w = tonicWorld(); w.player.rage = rage; return w; };
const airWorld = (rage = 50) => { const w = tonicAt(rage); w.player.grounded = false; w.player.pos.y = 5; return w; };
const noRages = (events) => events.filter((x) => x.type === 'noRage');

test('in Tempest Tonic with no enemy near: a dodge starts, moves her along the stick, and costs TUNING.dodge.cost', () => {
  const w = tonicAt(50);
  const z0 = w.player.pos.z;
  run(w, DT, { ...PRESS, move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  eq(w.player.state, 'dodge', 'dodging');
  near(w.player.rage, 50 - TUNING.dodge.cost, 1e-9, 'cost');
  run(w, 0.2, { move: { x: 0, y: 1 }, look: v(0, 0, -1) });
  ok(w.player.pos.z < z0 - 0.5, `moved along the stick (${z0} to ${w.player.pos.z})`);
});

test('a stance that was up when the motif starts ends, and a press dodges', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  inStance(w, 5);
  w.motif = { id: 'tempest-tonic' };
  run(w, DT);
  eq(w.player.stance, null, 'stance released');
  eq(w.player.state, 'free', 'no guard');
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging');
});

test('a dodge press while reeling from a blow dodges', () => {
  const w = tonicAt(50);
  w.player.state = 'hurt';
  w.player.stateTime = 0;
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging out of hurt');
});

test('in Tempest Tonic with too little Rage: no dodge, one noRage with why dodge, Rage unchanged, and she does not move', () => {
  const w = tonicAt(TUNING.dodge.cost / 2);
  const z0 = w.player.pos.z;
  const events = run(w, DT, PRESS);
  ok(w.player.state !== 'dodge', 'no dodge');
  eq(noRages(events).length, 1, 'one noRage');
  eq(noRages(events)[0].why, 'dodge', 'why dodge');
  near(w.player.rage, TUNING.dodge.cost / 2, 1e-9, 'rage unchanged');
  run(w, 0.6, {});
  ok(Math.abs(w.player.pos.z - z0) <= 0.05, `she did not move (${w.player.pos.z - z0})`);
  eq(dodgeStarts(run(w, 0.3)), 0, 'not kept for later');
});

test('in Tempest Tonic, in debug mode at 0 Rage at the very start of a fight a Shift press dodges at once, and takes no Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty', freeDodge: true });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = 0;
  const events = run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging');
  eq(dodgeStarts(events), 1, 'one dodgeStart');
  eq(noRages(events).length, 0, 'no noRage');
  eq(w.player.rage, 0, 'Rage still 0');
});

test('with freeDodge and 50 Rage a dodge takes none, and moves her exactly as far as a paid one', () => {
  const move = { x: 0, y: 1 }, look = v(0, 0, -1);
  const trip = (w) => {
    const z0 = w.player.pos.z;
    run(w, DT, { ...PRESS, move, look });
    run(w, 0.6, { move, look });
    return z0 - w.player.pos.z;
  };
  const free = tonicAt(50);
  free.debug.freeDodge = true;
  const paid = tonicAt(50);
  const a = trip(free), b = trip(paid);
  ok(a > 0, `the free dodge moved her (${a})`);
  near(a, b, 1e-9, 'as far as a paid one');
  eq(free.player.rage, 50, 'no Rage spent');
  near(paid.player.rage, 50 - TUNING.dodge.cost, 1e-9, 'a paid one spends the cost');
});

test('the free dodge (freeDodge) is as safe as a paid one: a hit during it is dodged', () => {
  const w = tonicAt(0);
  w.debug.freeDodge = true;
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging');
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'dodged');
  eq(w.player.hp, w.player.maxHp, 'no damage');
});

test('no press is lost: ten presses in an even rhythm are ten dodges, with Rage and without, on the floor and in the air', () => {
  for (const [rage, free] of [[50, false], [0, true]]) {
    for (const air of [false, true]) {
      const w = tonicAt(rage), p = w.player;
      w.debug.freeDodge = free;
      let n = 0;
      for (let i = 0; i < 10; i++) {
        if (air) { p.pos.y = 30; p.vel.y = 0; p.grounded = false; }
        n += dodgeStarts(run(w, DT, PRESS));
        n += dodgeStarts(run(w, 0.6 - DT));
      }
      n += dodgeStarts(run(w, 0.6));
      eq(n, 10, `${free ? 'free at 0 Rage' : `${rage} Rage`}, ${air ? 'in the air' : 'on the floor'}`);
    }
  }
});

test('a press in the middle of a dodge is one more dodge after it, and only one', () => {
  const w = tonicAt(50);
  run(w, DT, PRESS);
  run(w, 0.05);
  eq(dodgeStarts(run(w, DT, PRESS)), 0, 'not at once');
  eq(dodgeStarts(run(w, 2)), 1, 'one more');
});

test('in Tempest Tonic at 0 Rage a dodged blow counts in debug mode (free dodge)', () => {
  const w = tonicWorld();
  w.player.rage = 0;
  w.debug.freeDodge = true;
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'a free dodge');
  const dodges = dodgesOf(timed(w, 1));
  eq(dodges.length, 1, 'the dodge counts');
  eq(dodges[0].sourceId, e.id, 'for the blow');
});

test('in Tempest Tonic at 0 Rage without debug mode there is no dodge, a noRage, and nothing counts', () => {
  const w = tonicWorld();
  w.player.rage = 0;
  told(w, 0.3, { pos: v(0, 0, -3) });
  const events = run(w, DT, PRESS);
  ok(w.player.state !== 'dodge', 'no dodge');
  eq(noRages(events).length, 1, 'one noRage');
  eq(dodgesOf(timed(w, 1)).length, 0, 'nothing counts');
});

test('in Tempest Tonic a press dodges in flight, and holding Shift goes down', () => {
  const w = airWorld(50);
  w.player.canFly = true;
  w.player.flying = true;
  run(w, DT, PRESS);
  run(w, DT, {});
  eq(w.player.state, 'dodge', 'a press dodges in flight');
  const h = airWorld(50);
  h.player.canFly = true;
  h.player.flying = true;
  run(h, 0.3, { held: { avenge: true } });
  ok(h.player.state !== 'dodge', 'hold is no dodge');
  ok(h.player.vel.y < 0, `hold goes down (vel.y ${h.player.vel.y})`);
});

test('on a wall she dodges along it', () => {
  const w = tonicAt(50);
  w.player.up = v(1, 0, 0);
  w.player.grounded = true;
  run(w, DT, PRESS);
  eq(w.player.state, 'dodge', 'dodging on the wall');
});

test('no dodge while drifting, dead, or in an Abuse, and no Rage spent', () => {
  for (const [name, set] of [
    ['drifting', (p) => { p.drifting = true; }],
    ['dead', (p) => { p.state = 'dead'; }],
    ['in an Abuse', (p) => { p.state = 'abuse'; }],
  ]) {
    const w = tonicAt(50);
    set(w.player);
    run(w, DT, PRESS);
    ok(w.player.state !== 'dodge', `${name}: no dodge`);
    eq(w.player.rage, 50, `${name}: no Rage spent`);
  }
});

test('blade mode: a press is dropped with no Rage spent and no noRage', () => {
  const w = tonicAt(50);
  w.motif = { id: 'raucous-ritardando', data: { blade: { angle: 45, aim: null, look: v(0, 0, -1) } } };
  const events = run(w, DT, { ...PRESS, held: { avenge: true, abuse: true } });   // Abuse held: the blade stays out
  ok(w.motif.data.blade, 'the blade is out');
  ok(w.player.state !== 'dodge', 'no dodge in blade mode');
  near(w.player.rage, 50, 0.5, 'no dodge cost: only the blade drain, a fraction of a Rage a step');
  eq(noRages(events).length, 0, 'no noRage');
});

// ---------- outside Tempest Tonic a press does nothing (sim/avenge.js: updateAvenge; player.js: updateGlide) ----------

const OTHER_MOTIFS = ['fury-fugue', 'vengeful-vibrato', 'raucous-ritardando', 'discordant-crescendo'];
// Runs 0.6 s outside the motif, with a press on the first step when `press`. Returns the world, the events, and whether she dodged.
function outsideRun(setup, press) {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  setup(w);
  const events = [];
  let dodging = false;
  for (let i = 0; i < Math.round(0.6 / DT); i++) {
    step(w, input(i === 0 && press ? PRESS : {}));
    events.push(...w.events);
    if (w.player.state === 'dodge') dodging = true;
  }
  return { w, events, dodging };
}

test('outside Tempest Tonic a press does nothing: no dodge, no Rage, no word, nothing remembered, she stays where she is', () => {
  const motifs = [['no motif', () => {}]];
  for (const id of OTHER_MOTIFS) {
    motifs.push([id, (w) => {
      w.player.anthem = 100;
      w.player.rage = TUNING.rage.max;
      ok(startMotif(w, id), `${id} starts`);
      w.player.rage = 50;
    }]);
  }
  const places = [
    ['on the floor', () => {}],
    ['in the air', (w) => { w.player.grounded = false; w.player.pos.y = 5; }],
    ['with a blow told', (w) => { told(w, 0.3, { pos: v(0, 0, -3) }); }],
    ['in debug mode', (w) => { w.debug.freeDodge = true; }],
  ];
  for (const [mName, setM] of motifs) {
    for (const [pName, setP] of places) {
      const setup = (w) => { setM(w); setP(w); };
      const a = outsideRun(setup, true), b = outsideRun(setup, false), where = `${mName}, ${pName}`;
      eq(dodgeStarts(a.events), 0, `${where}: no dodgeStart`);
      eq(dodgesOf(a.events).length, 0, `${where}: no dodge`);
      eq(noRages(a.events).length, 0, `${where}: no noRage`);
      ok(!a.dodging, `${where}: she never dodges`);
      eq(a.w.player.dodgeUntil, -1, `${where}: nothing remembered`);
      near(a.w.player.rage, b.w.player.rage, 1e-9, `${where}: Rage as without the press`);
      near(a.w.player.pos.x, b.w.player.pos.x, 1e-9, `${where}: x as without the press`);
      near(a.w.player.pos.z, b.w.player.pos.z, 1e-9, `${where}: z as without the press`);
    }
  }
});

test('outside Tempest Tonic a told blow after a Shift press hits her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  run(w, 0.35);
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'hit', 'the blow hits');
  ok(w.player.hp < w.player.maxHp, 'she is hurt');
});

test('outside Tempest Tonic holding Shift in the air glides: no dodge, falls no faster than the glide, no Rage spent', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  w.player.grounded = false;
  w.player.pos.y = 5;
  run(w, 0.3, { held: { avenge: true } });
  ok(w.player.state !== 'dodge', 'no dodge');
  ok(w.player.gliding, 'gliding');
  // The glide clamps the fall to glideSpeed before this step's gravity (TUNING.player.gravity * DT) is added.
  const bound = TUNING.player.glideSpeed + TUNING.player.gravity * DT;
  ok(w.player.vel.y >= -bound - 1e-6, `falls no faster than the glide (vel.y ${w.player.vel.y})`);
  eq(w.player.rage, 50, 'no Rage spent');
});

test('a press made just before Tempest Tonic starts does not come out as a dodge when it starts', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  run(w, DT, PRESS);
  w.motif = { id: 'tempest-tonic' };
  const events = run(w, 0.5);
  eq(dodgeStarts(events), 0, 'no dodge when it starts');
  eq(w.player.rage, 50, 'no Rage spent');
});

test('when the motif ends in the middle of a dodge, the dodge goes on to its end, and then she is free', () => {
  const w = tonicWorld();
  const e = told(w, 0.9, { pos: v(0, 0, -3) });
  const ev = [...run(w, DT, PRESS), ...run(w, 0.1)];
  eq(w.player.state, 'dodge', 'dodging');
  w.motif = null;
  ev.push(...run(w, DT, PRESS));   // a press made during the dodge is dropped
  ev.push(...run(w, 0.2));
  eq(w.player.state, 'dodge', 'the dodge goes on after the motif ends');
  ev.push(...run(w, 0.25));
  eq(w.player.state, 'free', 'then she is free');
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'the attack she dodged still answers dodged');
  eq(dodgeStarts(ev), 1, 'only the first press dodged');
  ev.push(...run(w, DT, PRESS));   // a press after it does nothing
  ev.push(...run(w, 0.3));
  eq(dodgeStarts(ev), 1, 'no dodge from a press after it');
  eq(noRages(ev).length, 0, 'no noRage');
});

// ---------- what a dodge covers, from the start of an attack (sim/avenge.js: evade, settleDodges, judgeHit) ----------

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Steps until `e` is in `state`, for at most `limit` s. False when it never is.
function untilState(w, e, state, limit = 8) {
  for (let i = 0; i < limit / DT && e.state !== state; i++) step(w, input({}));
  return e.state === state;
}
// Steps (the first with `first`) until her dodge has counted and the attack of `e` is over, from its first wind-up, strike or
// charge to the first state after them. Returns the events (with their clock) and the shots `e` fired.
function fightTo(w, e, first = {}, limit = 6) {
  const ev = [], shots = new Set();
  let seen = false;
  for (let i = 0; i < limit / DT; i++) {
    step(w, input(i === 0 ? first : {}));
    for (const x of w.events) ev.push({ ...x, at: w.time });
    for (const s of w.projectiles) if (s.owner === e.id) shots.add(s);
    if (['windup', 'strike', 'charge'].includes(e.state)) seen = true;
    else if (seen) break;
  }
  for (let i = 0; i < 0.2 / DT; i++) { step(w, input({})); for (const x of w.events) ev.push({ ...x, at: w.time }); }
  return { ev, shots };
}
const hurtsOf = (events) => events.filter((x) => x.type === 'playerHurt');

for (const move of ['slash', 'thrust', 'combo', 'spin', 'leap', 'feint']) {
  test(`a dodge at the very start of a pawn's ${move} counts once, both cuts of it included, and hurts nothing`, () => {
    const w = createWorld({ seed: 2, scenario: `enemy-${move}` });
    w.motif = { id: 'tempest-tonic' };
    w.player.rage = 50;
    const e = w.enemies[0];
    ok(untilState(w, e, 'windup'), 'a wind-up');
    const { ev } = fightTo(w, e, PRESS);
    eq(dodgesOf(ev).length, 1, 'one dodge counted');
    eq(dodgesOf(ev)[0].sourceId, e.id, 'for the pawn');
    eq(hurtsOf(ev).length, 0, 'nothing hurt her');
    eq(w.player.hp, w.player.maxHp, 'no damage');
  });
}

test('a dodge at the very start of a shield pawn\'s bash counts once and hurts nothing', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-bash' });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = 50;
  const e = w.enemies[0];
  ok(untilState(w, e, 'windup'), 'a wind-up');
  const { ev } = fightTo(w, e, PRESS);
  eq(dodgesOf(ev).length, 1, 'one dodge counted');
  eq(hurtsOf(ev).length, 0, 'nothing hurt her');
});

for (const attack of ['sweep', 'slam']) {
  test(`a dodge at the very start of a rook's ${attack} counts once and hurts nothing`, () => {
    const w = createWorld({ seed: 2, scenario: 'empty' });
    w.motif = { id: 'tempest-tonic' };
    w.player.rage = 50;
    const r = spawnEnemy(w, 'rook', v(0, 0, -3));
    r.ai.onlyMove = attack;
    ok(untilState(w, r, 'windup'), 'a wind-up');
    const { ev } = fightTo(w, r, PRESS);
    eq(dodgesOf(ev).length, 1, 'one dodge counted');
    eq(hurtsOf(ev).length, 0, 'nothing hurt her');
    eq(w.player.hp, w.player.maxHp, 'no damage');
  });
}

test('a dodge at the very start of a rook\'s charge counts once, whether it runs past her or short of her', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = 50;
  const r = spawnEnemy(w, 'rook', v(0, 0, -9.5));
  r.ai.chargeCd = 0;
  ok(untilState(w, r, 'windup'), 'a wind-up, then a charge');
  const { ev } = fightTo(w, r, PRESS, 8);
  eq(dodgesOf(ev).length, 1, 'one dodge counted');
  eq(hurtsOf(ev).length, 0, 'the charge missed her');
});

test('a dodge at the very start of a gunner\'s burst counts once, and all three shots miss her', () => {
  const w = createWorld({ seed: 2, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = 50;
  const g = spawnEnemy(w, 'rangedPawn', v(0, 0, -6));
  ok(untilState(w, g, 'windup'), 'a wind-up');
  const { ev, shots } = fightTo(w, g, PRESS, 8);
  ok(shots.size >= ENEMIES.rangedPawn.shots, `all ${ENEMIES.rangedPawn.shots} shots fired (${shots.size})`);
  eq(dodgesOf(ev).length, 1, 'one dodge counted');
  eq(hurtsOf(ev).length, 0, 'no shot hit her');
  eq(w.player.hp, w.player.maxHp, 'no damage');
});

for (const [spell, idx] of [['hex', 0], ['bolt', 1]]) {
  test(`a dodge at the very start of a bishop's ${spell} counts once, and it does not slow her`, () => {
    const w = createWorld({ seed: 2, scenario: 'empty' });
    w.motif = { id: 'tempest-tonic' };
    w.player.rage = 50;
    const b = spawnEnemy(w, 'bishop', v(0, 0, -18));
    b.ai.castCd = 0;
    b.ai.spellIdx = idx;
    ok(untilState(w, b, 'windup', 8), 'a spell wind-up');
    eq(b.ai.spell, spell, 'the spell');
    const { ev } = fightTo(w, b, PRESS, 8);
    eq(dodgesOf(ev).length, 1, 'one dodge counted');
    eq(dodgesOf(ev)[0].sourceId, b.id, 'for the bishop');
    eq(hurtsOf(ev).length, 0, 'nothing hurt her');
    ok(!(w.player.status || []).some((s) => s.id === 'hex'), 'no hex status');
  });
}

test('a hex orb she dodged flies straight on for as long as it lives, and her next dodge works against the next spell', () => {
  const w = createWorld({ seed: 2, scenario: 'empty', freeDodge: true });
  w.motif = { id: 'tempest-tonic' };
  const b = spawnEnemy(w, 'bishop', v(0, 0, -18));
  b.ai.castCd = 0;
  b.ai.spellIdx = 0;
  ok(untilState(w, b, 'windup', 8), 'a hex');
  run(w, DT, PRESS);
  let orb = null;
  for (let i = 0; i < 8 / DT && !(orb && orb.passed); i++) { run(w, DT); orb = orb || w.projectiles.find((s) => s.owner === b.id) || null; }
  ok(orb && orb.passed, 'the orb goes past her');
  eq(w.player.evading.length, 0, 'the list is free for the next spell');
  const way = { ...orb.vel };
  run(w, 0.5);
  near(orb.vel.x, way.x, 1e-9, 'straight on, x');
  near(orb.vel.z, way.z, 1e-9, 'straight on, z');
});

// Every wind-up is answered with a dodge 0.08 s later, whatever else is still in the air.
for (const type of ['pawn', 'leadPawn', 'shieldPawn', 'rangedPawn', 'rook', 'bishop']) {
  test(`every attack of a ${type} dodged for 40 s: nothing hurts her, and no attack counts twice`, () => {
    let attacks = 0, counted = 0, hurt = 0;
    for (const seed of [1, 2, 3]) {
      const w = createWorld({ seed, scenario: 'empty', freeDodge: true }), e = spawnEnemy(w, type, v(0, 0, -4));
      w.motif = { id: 'tempest-tonic' };
      let was = '', press = -1;
      for (let i = 0; i < 40 / DT; i++) {
        if (e.state === 'windup' && was !== 'windup') { press = i + 5; if (was !== 'strike') attacks++; }
        was = e.state;
        step(w, input(i === press ? PRESS : {}));
        for (const x of w.events) { if (x.type === 'dodge') counted++; if (x.type === 'playerHurt') hurt++; }
      }
    }
    ok(attacks >= 5, `${attacks} attacks`);
    eq(hurt, 0, 'hits on her');
    ok(counted <= attacks && counted >= attacks * 0.5, `${counted} counted of ${attacks}`);
  });
}

test('a dodge at the very start of a wind-up dodges it with her back turned and no direction held: she moves away', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-slash' });
  w.motif = { id: 'tempest-tonic' };
  w.player.rage = 50;
  const e = w.enemies[0];
  ok(untilState(w, e, 'windup'), 'a wind-up');
  w.player.facing = v(0, 0, 1);   // her back to the pawn, which is in front of her at -z
  const d0 = dist(w.player.pos, e.pos);
  step(w, input(PRESS));
  for (let i = 0; i < 0.3 / DT; i++) step(w, input({}));
  ok(dist(w.player.pos, e.pos) > d0 + 1.5, `she moved away (${d0.toFixed(2)} m to ${dist(w.player.pos, e.pos).toFixed(2)} m)`);
  const { ev } = fightTo(w, e);
  eq(dodgesOf(ev).length, 1, 'one dodge counted');
  eq(hurtsOf(ev).length, 0, 'not hit');
});

test('an attack that begins during the dodge is dodged, and counts', () => {
  const w = tonicAt(50);
  run(w, DT, PRESS);
  run(w, 0.1);
  eq(w.player.state, 'dodge', 'still dodging');
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  const ev = timed(w, 1);
  eq(dodgesOf(ev).length, 1, 'one dodge');
  eq(dodgesOf(ev)[0].sourceId, e.id, 'for the attack that began in it');
  eq(hurtsOf(ev).length, 0, 'not hurt');
});

test('an attack that begins after the dodge and its wait hurts her', () => {
  const w = tonicAt(50);
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  run(w, 0.6);
  eq(w.player.state, 'free', 'the dodge and its wait are over');
  eq(w.player.dodgeRecover, 0, 'no wait left');
  Object.assign(e, { state: 'windup', ai: { lastHp: 100, told: true, hitDone: false, blowAt: w.time + 0.3 } });
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'hit', 'the new attack hits');
  ok(w.player.hp < w.player.maxHp, 'she is hurt');
});

test('two dodges within one attack count it once', () => {
  const w = tonicAt(50);
  const e = told(w, 0.9, { pos: v(0, 0, -3) });
  const ev = [];
  for (let i = 0; i < Math.round(1.6 / DT); i++) {
    // a press at the start, and another once the first dodge and its wait are over, before the blow is due
    step(w, input(i === 0 || i === Math.round(0.55 / DT) ? PRESS : {}));
    for (const x of w.events) ev.push({ ...x, at: w.time });
  }
  eq(ev.filter((x) => x.type === 'dodgeStart').length, 2, 'two dodges began');
  eq(dodgesOf(ev).filter((x) => x.sourceId === e.id).length, 1, 'the attack counts once');
  eq(hurtsOf(ev).length, 0, 'not hurt');
});

test('an attack that is broken off does not count, however long she waits', () => {
  const w = tonicWorld();
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  e.state = 'dazed';
  e.stateTime = 0;
  eq(dodgesOf(timed(w, 2)).length, 0, 'no dodge counted');
});

test('an attack with no attack behind it counts nothing', () => {
  const w = tonicAt(50);
  foe(w, { pos: v(0, 0, -3) });
  const ev = [...run(w, DT, PRESS), ...run(w, 1)];
  eq(dodgeStarts(ev), 1, 'she dodged');
  eq(dodgesOf(ev).length, 0, 'but no attack, so no dodge counted');
});

test('a second attack by the same enemy, after the first is over, hurts her', () => {
  const w = tonicAt(50);
  const e = told(w, 0.3, { pos: v(0, 0, -3) });
  const ev = [...run(w, DT, PRESS), ...run(w, 0.05), ...run(w, 0.1)];
  e.state = 'strike';
  ev.push(...run(w, 0.1));
  e.state = 'recover';
  ev.push(...run(w, 0.4));
  eq(dodgesOf(ev).length, 1, 'the first attack counted once');
  eq(hurtsOf(ev).length, 0, 'and hurt nothing');
  Object.assign(e, { state: 'windup', ai: { lastHp: 100, told: true, hitDone: false, blowAt: w.time + 0.3 } });
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'hit', 'the second attack hits');
});

test('a dodged attack does not hurt her after the dodge, but a later attack of another enemy does', () => {
  const w = tonicAt(50);
  const a = told(w, 0.9, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  run(w, 0.6);
  const b = told(w, 0.3, { pos: v(2, 0, -3) });
  eq(hurtPlayer(w, { amount: 20, from: a.pos, sourceId: a.id }), 'dodged', 'a dodged attack does not hurt');
  eq(hurtPlayer(w, { amount: 20, from: b.pos, sourceId: b.id }), 'hit', 'a later attack does');
  ok(w.player.hp < w.player.maxHp, 'she is hurt once');
});

test('in the guard, facing the blow, a dodged attack is still blocked; with her back turned it is dodged', () => {
  const w = tonicAt(50);
  const e = told(w, 0.9, { pos: v(0, 0, -3) });
  run(w, DT, PRESS);
  run(w, 0.6);
  w.motif = null;   // the guard exists only outside the motif
  inStance(w, 5);
  w.player.blockTime = WEAPONS[w.player.weapon].guard.window;   // too late to parry
  w.player.facing = v(0, 0, 1);   // her back to the blow
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'dodged', 'behind the guard it is dodged');
  inStance(w, 5);
  w.player.blockTime = WEAPONS[w.player.weapon].guard.window;
  w.player.facing = v(0, 0, -1);  // facing it
  eq(hurtPlayer(w, { amount: 20, from: e.pos, sourceId: e.id }), 'blocked', 'facing it, the guard blocks it');
  eq(w.player.hp, w.player.maxHp, 'no damage');
});

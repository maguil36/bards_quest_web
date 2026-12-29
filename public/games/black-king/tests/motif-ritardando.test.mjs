// Raucous Ritardando: blade mode, the cut plane and its selection, the rate limit, the hold limit and cooldown,
// the countdown clock, the final slash, and the restore on every way of ending (sim/motifs/raucous-ritardando.js).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, damageEnemy } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif, abortMotif, MOTIFS } from '../sim/motifs/index.js';
import { endMotif, arm } from '../sim/motifs/flow.js';
import { planeFor, crossesPlane, inCutReach } from '../sim/motifs/raucous-ritardando.js';
import { RITARDANDO as R, FRAYMOTIFS } from '../data/fraymotifs.js';
import { TUNING } from '../data/tuning.js';

const count = (events, type) => events.filter((e) => e.type === type).length;
const cuts = (events) => events.filter((e) => e.type === 'cut');
const HELD = { abuse: true, heal: true };

// A world with Raucous Ritardando running from a full Anthem. Enemies do not move unless a test lets them.
function ritard(seed = 1, scenario = 'empty') {
  const w = createWorld({ seed, scenario });
  w.debug.freezeAI = true;
  w.player.anthem = 100;
  ok(startMotif(w, 'raucous-ritardando'), 'the motif starts');
  return w;
}

// An enemy in front of her, standing still.
function foe(world, pos, type = 'pawn') {
  world.debug.freezeAI = true;
  const e = spawnEnemy(world, type, v(pos.x, pos.y, pos.z));
  e.vel = v();
  return e;
}

// Presses Abuse: one step with the press and the hold.
const pressAbuse = (w, held = HELD) => run(w, DT, { pressed: { abuse: true }, held });
// Holds Abuse for `seconds` with extra input on every step.
const holdFor = (w, seconds, extra = {}) => run(w, seconds, { held: { abuse: true }, ...extra });
// One step with these buttons pressed, Abuse still held.
const pulse = (w, pressed, extra = {}) => run(w, DT, { pressed, held: { abuse: true }, ...extra });

// ---------- start and the blade ----------

test('the motif starts from the press of motif4 with a full Anthem', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.anthem = 100;
  run(w, DT, { pressed: { motif4: true } });
  eq(w.motif && w.motif.id, 'raucous-ritardando', 'motif running');
});

test('Abuse during the countdown enters blade mode without a broken enemy', () => {
  const w = ritard();
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  eq(w.player.weapon, 'axe', 'weapon is the axe');
  eq(w.player.state, 'attack', 'she is held still');
  eq(w.enemyTimeScale, R.enemySlow, 'enemies slow down');
});

test('the blade is entered on the press even when a normal Abuse would not start (no broken enemy)', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -2 });   // a healthy pawn in reach
  const events = pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  eq(count(events, 'abuseStart'), 0, 'no normal Abuse');
});

test('released on the same step the blade begins: the next step ends it and she is free', () => {
  const w = ritard();
  const first = run(w, DT, { pressed: { abuse: true }, held: {} });
  ok(w.motif.data.blade, 'blade began on the press step');
  const after = run(w, DT, { held: {} });
  eq(w.motif.data.blade, null, 'blade ended');
  eq(w.player.weapon, 'whip', 'weapon back to the whip');
  eq(w.player.state, 'free', 'she is free');
  eq(w.enemyTimeScale, 1, 'enemies back to normal');
  eq(count(cuts(after), 'cut'), 1, 'a tap makes one cut');
  eq(count(first, 'cut'), 0, 'no cut on the press step');
});

test('a tap makes one cut at the default diagonal angle and leaves', () => {
  const w = ritard();
  pressAbuse(w);
  const events = run(w, DT, { held: {} });
  const c = cuts(events);
  eq(c.length, 1, 'one cut');
  eq(c[0].final, false, 'not the final slash');
  const want = planeFor(w.player, { x: 0, y: 0, z: -1 }, R.defaultAngle).normal;
  near(c[0].normal.x, want.x, 1e-6, 'normal x at 45 degrees');
  near(c[0].normal.y, want.y, 1e-6, 'normal y at 45 degrees');
  near(c[0].normal.z, want.z, 1e-6, 'normal z at 45 degrees');
});

test('the plane default is diagonal: its normal is a 45 degree mix of the two side axes', () => {
  const p = { pos: v(), up: v(0, 1, 0), facing: v(0, 0, -1) };
  const plane = planeFor(p, v(0, 0, -1), 45);
  near(Math.abs(plane.normal.x), Math.SQRT1_2, 1e-6, '|nx|');
  near(Math.abs(plane.normal.y), Math.SQRT1_2, 1e-6, '|ny|');
  near(plane.normal.z, 0, 1e-6, 'nz');
  near(plane.origin.y, R.cutHeight, 1e-9, 'origin at her chest');
});

test('the blade holds her still and makes her immune, and she faces the look direction', () => {
  const w = ritard();
  pressAbuse(w);
  const start = { ...w.player.pos };
  holdFor(w, 0.5, { move: { x: 1, y: 1 }, look: v(1, 0, 0) });
  near(w.player.pos.x, start.x, 0.01, 'x kept');
  near(w.player.pos.z, start.z, 0.01, 'z kept');
  near(w.player.facing.x, 1, 1e-6, 'faces +x, the look');
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -2), sourceId: null }), 'immune', 'hit is immune');
  eq(w.player.hp, TUNING.player.hp, 'no damage');
});

test('blade mode slows the countdown clock to 0.35 while it runs', () => {
  const w = ritard();
  pressAbuse(w);
  const t0 = w.motif.time;
  holdFor(w, 1);
  near(w.motif.time - t0, R.clockSlow, 0.02, 'one second of blade is 0.35 s of countdown');
});

test('outside the blade the countdown runs at full speed', () => {
  const w = ritard();
  const t0 = w.motif.time;
  run(w, 1);
  near(w.motif.time - t0, 1, 0.02, 'one second of countdown');
});

test('movement input turns the plane at 180 degrees a second', () => {
  const w = ritard();
  pressAbuse(w);
  holdFor(w, 0.5, { move: { x: 1, y: 0 } });
  near(w.motif.data.blade.angle, R.defaultAngle + 90, 0.5, 'half a second is 90 degrees');
});

test('the angle wraps round the full circle', () => {
  const w = ritard();
  pressAbuse(w);
  holdFor(w, 2.0, { move: { x: 1, y: 0 } });   // 45 + 360 = 405
  near(w.motif.data.blade.angle, R.defaultAngle, 1, 'back to the default after a full turn');
});

// ---------- cut selection ----------

test('a pawn in front that the plane crosses is hit by a light cut', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const events = pulse(w, { light: true });
  const c = cuts(events);
  eq(c.length, 1, 'one cut');
  eq(c[0].enemyIds.length, 1, 'one enemy');
  eq(c[0].enemyIds[0], e.id, 'the pawn');
});

test('a pawn behind her is not hit, even when the plane would cross it', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: 3 });
  pressAbuse(w);
  const events = pulse(w, { light: true });
  eq(cuts(events)[0].enemyIds.length, 0, 'nothing hit behind');
});

test('a pawn beyond 5 m is not hit; one at 4.5 m is', () => {
  const far = ritard(1);
  foe(far, { x: 0, y: 0, z: -5.5 });
  pressAbuse(far);
  eq(cuts(pulse(far, { light: true }))[0].enemyIds.length, 0, 'at 5.5 m missed');
  const near5 = ritard(2);
  foe(near5, { x: 0, y: 0, z: -4.5 });
  pressAbuse(near5);
  eq(cuts(pulse(near5, { light: true }))[0].enemyIds.length, 1, 'at 4.5 m hit');
});

test('an enemy outside the 60 degree cone around the look is not hit', () => {
  const w = ritard();
  // About 73 degrees off the look direction (-z), at 3.3 m: outside the cone, inside the range.
  const e = foe(w, { x: -3.2, y: 0, z: -1 });
  const rel = { x: e.pos.x, y: e.pos.y + 0.8, z: e.pos.z };
  const angle = Math.acos((-rel.z) / Math.hypot(rel.x, rel.y, rel.z)) * 180 / Math.PI;
  ok(angle > R.cutCone, `the enemy is ${angle.toFixed(1)} degrees off, outside the cone`);
  pressAbuse(w);
  eq(cuts(pulse(w, { light: true }))[0].enemyIds.length, 0, 'not hit outside the cone');
});

test('a plane that misses the body does not hit it: the tilt decides', () => {
  const w = ritard();
  foe(w, { x: 1.0, y: 0, z: -3 });
  pressAbuse(w);
  // Turn the plane from 45 to 0 degrees: a vertical plane through her, which misses a body 1 m to her side.
  holdFor(w, 0.25, { move: { x: -1, y: 0 } });
  near(w.motif.data.blade.angle, 0, 0.5, 'tilt at 0');
  eq(cuts(pulse(w, { light: true }))[0].enemyIds.length, 0, 'the plane misses');
});

test('heavy cuts across the plane (angle + 90): it hits the body the light plane misses', () => {
  const w = ritard();
  foe(w, { x: -1.0, y: 0, z: -3 });
  pressAbuse(w);
  eq(cuts(pulse(w, { light: true }))[0].enemyIds.length, 0, 'light plane misses');
  holdFor(w, R.cutInterval);   // the rate limit: wait out the interval
  const h = cuts(pulse(w, { heavy: true }));
  eq(h.length, 1, 'heavy cut emitted');
  eq(h[0].enemyIds.length, 1, 'heavy plane crosses the body');
  eq(h[0].heavy, true, 'flagged heavy');
});

test('a cut deals 40 times the rage factor (1 at no Rage) and emits origin, normal, ids and kills', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const events = pulse(w, { light: true });
  near(e.hp, 100 - R.cutDamage, 1e-9, 'hp after one cut at no Rage');
  const c = cuts(events)[0];
  ok(c.origin && c.normal, 'origin and normal present');
  eq(c.killed.length, 0, 'not killed');
  eq(c.final, false, 'not final');
});

test('at full Rage a cut deals its damage times the full rage factor', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  w.player.rage = TUNING.rage.max;
  pressAbuse(w);
  pulse(w, { light: true });
  near(e.hp, 100 - R.cutDamage * TUNING.rage.damageMax, 1e-9, 'hp after one cut at full Rage');
});

test('a cut that kills an enemy lists it in killed', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  e.hp = R.cutDamage / 2;   // one cut kills it
  pressAbuse(w);
  const c = cuts(pulse(w, { light: true }))[0];
  eq(c.killed.length, 1, 'killed');
  eq(c.killed[0], e.id, 'the pawn');
  eq(e.state, 'dead', 'dead');
});

test('cuts are rate limited: at most one every 0.12 s', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const first = cuts(pulse(w, { light: true }));
  eq(first.length, 1, 'first cut');
  // Two presses 0.05 s apart: the second is dropped.
  const second = cuts(pulse(w, { light: true }));
  eq(second.length, 0, 'too soon');
  holdFor(w, 0.1);
  eq(cuts(pulse(w, { light: true })).length, 1, 'after the interval');
});

test('the rate limit is about the time between cuts, not the number of presses', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  let n = 0;
  for (let i = 0; i < 60; i++) {
    n += cuts(run(w, DT, { pressed: { light: i % 3 === 0 }, held: { abuse: true } })).length;
  }
  // One second, presses every 3 steps: at most one cut per 0.12 s, so no more than 9.
  ok(n <= Math.ceil(1 / R.cutInterval), `cuts in one second: ${n}`);
  ok(n >= 1, 'some cuts landed');
});

// ---------- hold limit and cooldown ----------

test('holding Abuse ends the blade at 3 s; then a 1.5 s cooldown', () => {
  const w = ritard();
  pressAbuse(w);
  holdFor(w, R.bladeMax + 0.1);
  eq(w.motif.data.blade, null, 'blade ended at the limit');
  near(w.motif.data.cooldown, R.cooldown - 0.1, 0.05, 'cooldown started');
  eq(w.player.weapon, 'whip', 'weapon back');
  eq(w.enemyTimeScale, 1, 'enemies back to normal');
});

test('a press during the cooldown does nothing and is not a normal Abuse', () => {
  const w = ritard();
  pressAbuse(w);
  holdFor(w, R.bladeMax + 0.1);
  eq(w.motif.data.blade, null, 'blade off');
  const events = run(w, DT, { pressed: { abuse: true }, held: HELD });
  eq(w.motif.data.blade, null, 'still no blade');
  eq(count(events, 'abuseStart'), 0, 'no normal Abuse');
  eq(w.player.weapon, 'whip', 'weapon unchanged');
});

test('after the cooldown a new press starts a new blade session', () => {
  const w = ritard();
  pressAbuse(w);
  run(w, DT, { held: {} });
  holdFor(w, R.cooldown + 0.1);
  eq(w.motif.data.cooldown, 0, 'cooldown over');
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade again');
});

test('the blade resets its tilt each session', () => {
  const w = ritard();
  pressAbuse(w);
  holdFor(w, 0.5, { move: { x: 1, y: 0 } });
  run(w, DT, { held: {} });
  holdFor(w, R.cooldown + 0.1);
  pressAbuse(w);
  near(w.motif.data.blade.angle, R.defaultAngle, 1e-9, 'default tilt again');
});

// ---------- progress and arming ----------

test('damage dealt while the motif runs counts to progress; reaching 600 arms once', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  e.hp = 1e6;   // long enough to take every cut
  e.maxHp = 1e6;
  // Half a bar of Rage, so one blade session is enough (on an empty bar it takes two). Each cut waits out the 0.12 s rate limit.
  w.player.rage = TUNING.rage.max / 2;
  const cut = R.cutDamage * (1 + (TUNING.rage.damageMax - 1) / 2);
  pressAbuse(w);
  let armed = 0;
  let cutsMade = 0;
  while (!w.motif.armed && cutsMade < 40) {
    armed += count(pulse(w, { light: true }), 'motifArmed');
    cutsMade++;
    run(w, R.cutInterval, { held: { abuse: true } });
  }
  ok(w.motif.armed, 'armed once damage reached the goal');
  eq(cutsMade, Math.ceil(FRAYMOTIFS['raucous-ritardando'].goal / cut), `cuts at ${cut} damage to reach the goal`);
  ok(w.motif.progress >= FRAYMOTIFS['raucous-ritardando'].goal, `progress ${w.motif.progress}`);
  // Still in the blade, so keep holding; a second arm does not fire again.
  armed += count(run(w, 0.5, { held: { abuse: true } }), 'motifArmed');
  eq(armed, 1, 'motifArmed fired once');
});

test('below 600 damage the motif is not armed', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  pulse(w, { light: true });
  eq(w.motif.armed, false, 'not armed after one cut');
});

test('progress comes from all damage, not only cuts', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  damageEnemy(w, e, { amount: 50, kind: 'light', hitstop: 0 });
  near(w.motif.progress, 50, 1e-9, 'progress from a normal hit');
});

// ---------- final slash ----------

function armedWorld(seed = 1) {
  const w = ritard(seed);
  w.motif.progress = FRAYMOTIFS['raucous-ritardando'].goal;
  arm(w);
  return w;
}

test('armed: the next Annihilate press is one slash that kills pawns and hits rook and bishop for 250', () => {
  const w = armedWorld();
  const pawn = foe(w, { x: 0, y: 0, z: -3 });
  const shield = foe(w, { x: 2, y: 0, z: -4 }, 'shieldPawn');
  const rook = foe(w, { x: -3, y: 0, z: -5 }, 'rook');
  const bishop = foe(w, { x: 0, y: 0, z: -8 }, 'bishop');
  const hp = rook.hp;
  const events = pressAbuse(w);
  const c = cuts(events)[0];
  ok(c && c.final, 'a final cut');
  eq(c.freeze, R.slashFreeze, 'the freeze time');
  eq(pawn.state, 'dead', 'pawn dead');
  eq(shield.state, 'dead', 'shield pawn dead (its shield does not stop it)');
  near(rook.hp, hp - R.slashBossDamage, 1e-9, 'rook takes 250');
  near(bishop.hp, Math.max(0, 120 - R.slashBossDamage), 1e-9, 'bishop takes 250');
  eq(bishop.state, 'dead', 'bishop dies to 250 with 120 health');
  ok(c.killed.includes(pawn.id) && c.killed.includes(shield.id) && c.killed.includes(bishop.id), 'killed ids');
  eq(count(events, 'motifEnding'), 1, 'the ending begins');
});

test('the final slash reaches 40 m on any side and not beyond', () => {
  const w = armedWorld();
  const near40 = foe(w, { x: 0, y: 0, z: -38 });
  const behind = foe(w, { x: 0, y: 0, z: 30 });
  pressAbuse(w);
  eq(near40.state, 'dead', 'in reach, in front');
  eq(behind.state, 'dead', 'in reach, behind');
});

test('an enemy beyond 40 m is not reached by the final slash', () => {
  const w = armedWorld();
  const far = foe(w, { x: 0, y: 0, z: -41 });   // just out of reach
  const hp = far.hp;
  pressAbuse(w);
  eq(far.hp, hp, 'untouched');
  ok(far.state !== 'dead', 'alive');
});

test('the final slash ends the motif with success after 1.2 s', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const before = run(w, R.slashEnding - 0.1, {});
  eq(count(before, 'motifEnd'), 0, 'not yet');
  const after = run(w, 0.2, {});
  const end = after.find((e) => e.type === 'motifEnd');
  ok(end, 'motifEnd');
  eq(end.success, true, 'success');
  eq(w.motif, null, 'no motif left');
});

test('during the ending Abuse presses do nothing: no blade, no normal Abuse', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const events = run(w, DT * 3, { pressed: { abuse: true }, held: HELD });
  eq(w.motif.data.blade, null, 'no blade in the ending');
  eq(count(events, 'abuseStart'), 0, 'no normal Abuse');
});

// ---------- restore on every way of ending ----------

function bladeOn() {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  eq(w.player.weapon, 'axe', 'axe in hand');
  eq(w.enemyTimeScale, R.enemySlow, 'slow');
  return w;
}
function restored(w, what) {
  eq(w.enemyTimeScale, 1, `${what}: enemyTimeScale back to 1`);
  eq(w.player.weapon, 'whip', `${what}: weapon back to whip`);
  ok(w.player.state !== 'attack' || !!w.player.attack, `${what}: no stuck attack state`);
}

test('ending with the motif aborted (restart) restores the weapon, time scale and her state', () => {
  const w = bladeOn();
  abortMotif(w);
  eq(w.motif, null, 'motif gone');
  restored(w, 'abort');
  eq(w.player.state, 'free', 'free');
});

test('ending from a win (endMotif false, as waves.js calls it) restores the same way', () => {
  const w = bladeOn();
  const events = [];
  endMotif(w, false);
  events.push(...w.events);
  restored(w, 'win');
});

test('ending by the safety net when she is dead restores the world and leaves her dead', () => {
  const w = bladeOn();
  w.player.state = 'dead';
  run(w, DT, {});
  eq(w.motif, null, 'motif ended');
  eq(w.enemyTimeScale, 1, 'time scale back');
  eq(w.player.weapon, 'whip', 'weapon back');
  eq(w.player.state, 'dead', 'still dead');
});

test('a motif end with the blade on emits motifEnd success false', () => {
  const w = bladeOn();
  endMotif(w, false);
  const ev = w.events.find((e) => e.type === 'motifEnd');
  ok(ev, 'motifEnd');
  eq(ev.success, false, 'not a success');
});

test('the countdown running out in blade mode ends with success false and restores', () => {
  const w = bladeOn();
  w.motif.time = w.motif.duration - 0.001;   // the slowed clock crosses the end on this step
  run(w, DT, { held: { abuse: true } });
  eq(w.motif, null, 'motif ended by the clock');
  restored(w, 'time out');
});

test('finish runs once, and the module is registered', () => {
  ok(MOTIFS['raucous-ritardando'], 'registered');
  const w = bladeOn();
  endMotif(w, false);
  eq(endMotif(w, false), false, 'second end does nothing');
  restored(w, 'once');
});

// ---------- events, determinism, judge hook ----------

test('the same seed and the same inputs give the same events', () => {
  const script = (w) => {
    foe(w, { x: 0, y: 0, z: -3 });
    const out = [];
    out.push(...pressAbuse(w));
    out.push(...holdFor(w, 0.4, { move: { x: 1, y: 0 } }));
    out.push(...pulse(w, { light: true }));
    out.push(...run(w, 0.5, {}));
    out.push(...pulse(w, { heavy: true }));
    out.push(...run(w, 0.5, {}));
    return JSON.stringify(out);
  };
  const a = script(ritard(7));
  const b = script(ritard(7));
  eq(a, b, 'identical events');
});

test('the judge hook is immune during the blade and not otherwise', () => {
  const w = ritard();
  const mod = MOTIFS['raucous-ritardando'];
  eq(mod.hook(w, w.motif, 'judge', {}), undefined, 'no verdict before the blade');
  pressAbuse(w);
  eq(mod.hook(w, w.motif, 'judge', {}), 'immune', 'immune in the blade');
});

test('a lethal hit during the blade does nothing: she is immune', () => {
  const w = ritard();
  pressAbuse(w);
  const verdict = hurtPlayer(w, { amount: 999, from: v(0, 0, -1), sourceId: 1 });
  eq(verdict, 'immune', 'verdict');
  ok(w.player.hp > 0, 'alive');
});

test('crossesPlane and inCutReach are plain geometry', () => {
  const plane = { origin: v(0, 1.2, 0), normal: v(0, 1, 0), look: v(0, 0, -1) };
  const e = { pos: v(0, 0, -3), up: v(0, 1, 0), type: 'pawn' };
  eq(crossesPlane(e, plane), true, 'horizontal plane at 1.2 crosses a 1.6 m body');
  const low = { pos: v(0, 0, -3), up: v(0, 1, 0), type: 'pawn' };
  eq(crossesPlane(low, { origin: v(0, 3, 0), normal: v(0, 1, 0), look: v(0, 0, -1) }), false, 'plane above the body');
  const p = { pos: v(0, 0, 0), up: v(0, 1, 0) };
  eq(inCutReach(p, { pos: v(0, 0, -4), up: v(0, 1, 0), type: 'pawn' }, v(0, 0, -1)), true, 'in reach');
  eq(inCutReach(p, { pos: v(0, 0, 4), up: v(0, 1, 0), type: 'pawn' }, v(0, 0, -1)), false, 'behind');
});

// ---------- scenarios, clips, the slicer on a rig-like capsule ----------

test('scenario motif-raucous-ritardando starts the motif at once with six pawns close', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-raucous-ritardando' });
  eq(w.motif && w.motif.id, 'raucous-ritardando', 'running');
  eq(w.enemies.length, 6, 'six pawns');
});

test('scenario motif-ritardando-armed is armed at 600 with ten enemies, one rook and one bishop', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-ritardando-armed' });
  eq(w.motif.id, 'raucous-ritardando', 'running');
  ok(w.motif.armed, 'armed');
  eq(w.motif.progress, FRAYMOTIFS['raucous-ritardando'].goal, 'progress at the goal');
  eq(w.enemies.length, 10, 'ten enemies');
  eq(w.enemies.filter((e) => e.type === 'rook').length, 1, 'one rook');
  eq(w.enemies.filter((e) => e.type === 'bishop').length, 1, 'one bishop');
});

test('the annihilate clips are well formed: ascending times from 0 to 1, with poses', async () => {
  const { ANNIHILATE_CLIPS } = await import('../anims/annihilate.js');
  for (const [name, c] of Object.entries(ANNIHILATE_CLIPS)) {
    ok(c.duration > 0, `${name} has a duration`);
    eq(c.keys[0].t, 0, `${name} starts at 0`);
    eq(c.keys[c.keys.length - 1].t, 1, `${name} ends at 1`);
    for (let i = 1; i < c.keys.length; i++) ok(c.keys[i].t > c.keys[i - 1].t, `${name} keys ascend`);
    ok(c.keys.every((k) => k.pose && k.pose['chest']), `${name} keys carry a chest pose`);
  }
});

test('slicePose cuts a capsule (a rig body) into two closed halves; a plane that misses returns null', async () => {
  const THREE = await import('../vendor/three.module.js');
  const { slicePose } = await import('../render/slicer.js');
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2, 4, 8));
  cap.position.set(0, 0.8, -3);
  cap.updateMatrixWorld(true);
  const r = slicePose(cap, { point: { x: 0, y: 1.2, z: -3 }, normal: { x: 0.7071, y: 0.7071, z: 0 } });
  ok(r, 'the diagonal plane cuts the capsule');
  eq(r.closed, true, 'both halves are closed');
  eq(slicePose(cap, { point: { x: 0, y: 9, z: 0 }, normal: { x: 0, y: 1, z: 0 } }), null, 'a plane that misses');
});

test('cutMesh: every cut of a closed shape gives two closed halves with the whole volume, also through corners', async () => {
  const THREE = await import('../vendor/three.module.js');
  const { cutMesh, isClosed, meshVolume } = await import('../render/slicer.js');
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const g of [new THREE.BoxGeometry(1, 2, 0.5), new THREE.CapsuleGeometry(0.3, 1, 4, 8), new THREE.TorusGeometry(0.5, 0.2, 6, 10)]) {
    const pos = [...g.attributes.position.array], idx = [...g.index.array];
    const whole = meshVolume(pos, idx);
    let bad = 0;
    for (let i = 0; i < 300; i++) {
      const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const n = i % 4 ? [v.x, v.y, v.z] : axes[(i / 4) % 3];
      const r = cutMesh(pos, idx, { n, d: i % 4 ? (rnd() - 0.5) * 0.8 : [0, 0.25, 0.1][i % 3] });
      if (!r) continue;
      const vol = meshVolume(r.front.positions, r.front.indices) + meshVolume(r.back.positions, r.back.indices);
      if (!isClosed(r.front.indices) || !isClosed(r.back.indices) || Math.abs(vol - whole) > whole * 1e-3) bad++;
    }
    eq(bad, 0, `${g.type}: bad cuts`);
  }
});

test('slicePose flags an open mesh as not closed, so the caller can fall back to the normal death', async () => {
  const THREE = await import('../vendor/three.module.js');
  const { slicePose } = await import('../render/slicer.js');
  const plane = new THREE.PlaneGeometry(1, 1);      // one sheet: no volume, so not closed
  const sheet = new THREE.Mesh(plane);
  sheet.updateMatrixWorld(true);
  const r = slicePose(sheet, { point: { x: 0, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } });
  ok(r, 'the plane cuts the sheet');
  eq(r.closed, false, 'open sheet is not closed');
});

test('slicePose bakes a skinned box per vertex: rigidly skinned at rest it cuts closed where it is', async () => {
  const THREE = await import('../vendor/three.module.js');
  const { slicePose, bakePositions } = await import('../render/slicer.js');
  const geo = new THREE.BoxGeometry(0.2, 0.6, 0.2);
  const n = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  const w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) w[i * 4] = 1;
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  const bone = new THREE.Bone();
  const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
  sm.add(bone);
  sm.bind(new THREE.Skeleton([bone]));
  sm.updateMatrixWorld(true);
  const baked = bakePositions(sm).positions;
  // Each baked vertex is its raw vertex: a per-vertex bug would smear them.
  let maxErr = 0;
  for (let i = 0; i < n; i++) {
    maxErr = Math.max(maxErr, Math.abs(baked[i * 3] - geo.attributes.position.getX(i)), Math.abs(baked[i * 3 + 1] - geo.attributes.position.getY(i)), Math.abs(baked[i * 3 + 2] - geo.attributes.position.getZ(i)));
  }
  ok(maxErr < 1e-5, `baked positions match the raw ones (error ${maxErr})`);
  const r = slicePose(sm, { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } });
  ok(r, 'the plane cuts the box');
  eq(r.closed, true, 'both halves closed');
});

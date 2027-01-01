// Raucous Ritardando: blade mode, the blade stick and the cut line, the cuts on pawns and on rooks and bishops, the Rage
// cost, the countdown clock, the final slash, and the restore on every way of ending (sim/motifs/raucous-ritardando.js).
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, damageEnemy } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif, abortMotif, MOTIFS } from '../sim/motifs/index.js';
import { endMotif } from '../sim/motifs/flow.js';
import { planeFor, crossesPlane, inCutReach, lineAngle, swing, blastReach, blastTime } from '../sim/motifs/raucous-ritardando.js';
import { RITARDANDO as R, FRAYMOTIFS, FINALE } from '../data/fraymotifs.js';
import { WAVES } from '../data/waves.js';
import { TUNING } from '../data/tuning.js';

const count = (events, type) => events.filter((e) => e.type === type).length;
const cuts = (events) => events.filter((e) => e.type === 'cut');
const HELD = { abuse: true, heal: true };

// A world with Raucous Ritardando running from a full Anthem and full Rage. Enemies do not move unless a test lets them.
function ritard(seed = 1, scenario = 'empty') {
  const w = createWorld({ seed, scenario });
  w.debug.freezeAI = true;
  w.player.anthem = 100;
  w.player.rage = TUNING.rage.max;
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

test('the motif starts from the press of motif4 with a full Anthem and the Rage it needs', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.anthem = 100;
  w.player.rage = FRAYMOTIFS['raucous-ritardando'].rage;
  run(w, DT, { pressed: { motif4: true } });
  eq(w.motif && w.motif.id, 'raucous-ritardando', 'motif running');
});

test('Abuse during the countdown enters blade mode without a broken enemy, and costs bladeCost', () => {
  const w = ritard();
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  eq(w.player.weapon, 'axe', 'weapon is the axe');
  eq(w.player.state, 'attack', 'she is held still');
  eq(w.enemyTimeScale, R.enemySlow, 'enemies slow down');
  near(w.player.rage, TUNING.rage.max - R.bladeCost, 1e-6, 'the press took bladeCost of Rage');
});

test('the blade is entered on the press even when a normal Abuse would not start (no broken enemy)', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -2 });   // a healthy pawn in reach
  const events = pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  eq(count(events, 'abuseStart'), 0, 'no normal Abuse');
});

test('less than bladeCost and nobody broken: no blade, noRage is emitted, Rage is unchanged', () => {
  const w = ritard();
  w.player.rage = R.bladeCost / 2;
  const events = pressAbuse(w);
  eq(w.motif.data.blade, null, 'no blade');
  eq(count(events, 'noRage'), 1, 'noRage');
  eq(w.player.weapon, 'whip', 'weapon unchanged');
  eq(w.player.rage, R.bladeCost / 2, 'Rage unchanged');
});

test('a press at exactly bladeCost is enough for a blade, and leaves none', () => {
  const w = ritard();
  w.player.rage = R.bladeCost;
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade on');
  near(w.player.rage, 0, 1e-9, 'no Rage left');
});

test('no Rage and a broken pawn in reach: an ordinary Abuse starts, and the press does not make a blade', () => {
  const w = ritard();
  w.player.rage = 0;
  const e = foe(w, { x: 0, y: 0, z: -1.2 });
  e.broken = true;
  const events = pressAbuse(w);
  eq(count(events, 'abuseStart'), 1, 'an ordinary Abuse');
  eq(w.motif.data.blade, null, 'no blade');
  eq(e.state, 'abused', 'the broken pawn is taken');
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

test('a tap makes one level cut and leaves', () => {
  const w = ritard();
  pressAbuse(w);
  const events = run(w, DT, { held: {} });
  const c = cuts(events);
  eq(c.length, 1, 'one cut');
  eq(c[0].final, false, 'not the final slash');
  const want = planeFor(w.player, w.player.facing, R.levelAngle).normal;
  near(c[0].normal.x, want.x, 1e-6, 'normal x: level');
  near(c[0].normal.y, want.y, 1e-6, 'normal y: level');
  near(c[0].normal.z, want.z, 1e-6, 'normal z: level');
  near(Math.abs(c[0].normal.y), 1, 1e-6, 'the plane is flat, level with her chest');
});

test('the plane default is level: its normal is straight up, and the origin is her chest', () => {
  const p = { pos: v(), up: v(0, 1, 0), facing: v(0, 0, -1) };
  const plane = planeFor(p, v(0, 0, -1), R.levelAngle);
  near(Math.abs(plane.normal.y), 1, 1e-6, '|ny|');
  near(plane.normal.x, 0, 1e-6, 'nx');
  near(plane.normal.z, 0, 1e-6, 'nz');
  near(plane.origin.y, R.cutHeight, 1e-9, 'origin at her chest');
});

test('lineAngle: upright is 0, left is 90, right is 270, down is 180', () => {
  near(lineAngle(0, 1), 0, 1e-9, 'up');
  near(lineAngle(-1, 0), 90, 1e-9, 'left');
  near(lineAngle(1, 0), 270, 1e-9, 'right');
  near(lineAngle(0, -1), 180, 1e-9, 'down');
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

test('the move stick does not turn the line or move her', () => {
  const w = ritard();
  pressAbuse(w);
  const start = { ...w.player.pos };
  holdFor(w, 0.5, { move: { x: 1, y: 0 } });
  near(w.motif.data.blade.angle, R.levelAngle, 1e-9, 'the line stays level');
  near(w.player.pos.x, start.x, 0.01, 'she does not move');
});

test('the blade stick pushed out turns the line to that way, and it is not cut yet', () => {
  const w = ritard();
  pressAbuse(w);
  const events = run(w, DT, { blade: { x: 1, y: 0 }, held: { abuse: true } });
  near(w.motif.data.blade.angle, 270, 1e-9, 'pushed right: the line tilts to 270');
  eq(count(events, 'cut'), 0, 'no cut while the stick is out');
});

// ---------- the blade stick (swing) ----------

test('swing: out then released cuts once along that direction', () => {
  const b = { aim: null, angle: 90, rest: 0 };
  eq(swing(b, { x: 1, y: 0 }, DT), null, 'pushed out: no cut');
  near(b.angle, 270, 1e-9, 'the line follows the stick');
  near(swing(b, { x: 0, y: 0 }, DT), 270, 1e-9, 'released: cut along the way it went');
  eq(swing(b, { x: 0, y: 0 }, DT), null, 'one cut only');
});

test('swing: right rim to left rim in one step cuts once, level', () => {
  const b = { aim: null, angle: 90, rest: 0 };
  swing(b, { x: 1, y: 0 }, DT);
  const cut = swing(b, { x: -1, y: 0 }, DT);
  ok(cut !== null, 'a cut across the middle');
  near(cut % 180, 90, 1e-9, 'a level line');
  eq(swing(b, { x: -1, y: 0 }, DT), null, 'one cut');
});

test('swing: going round the rim never cuts', () => {
  const b = { aim: null, angle: 90, rest: 0 };
  let cuts2 = 0;
  for (let i = 0; i < 72 * 2; i++) {
    const t = (i * 5) * Math.PI / 180;
    if (swing(b, { x: Math.cos(t), y: Math.sin(t) }, DT) !== null) cuts2++;
  }
  eq(cuts2, 0, 'no cut on the way round');
});

test('swing: the line is level again after levelAfter with the stick let go', () => {
  const b = { aim: { x: 1, y: 0 }, angle: 270, rest: 0 };
  for (let t = 0; t < 0.2; t += DT) swing(b, { x: 0, y: 0 }, DT);
  near(b.angle, 270, 1e-9, 'not yet level');
  for (let t = 0; t < 0.2; t += DT) swing(b, { x: 0, y: 0 }, DT);
  near(b.angle, R.levelAngle, 1e-9, 'level after levelAfter');
});

test('light cuts along the aimed line, heavy straight down', () => {
  const w = ritard();
  pressAbuse(w);
  run(w, DT, { blade: { x: 1, y: 0 }, held: { abuse: true } });
  const look = w.motif.data.blade.look;
  const l = cuts(pulse(w, { light: true }, { blade: { x: 1, y: 0 } }))[0];
  ok(l, 'a light cut');
  near(l.normal.x, planeFor(w.player, look, 270).normal.x, 1e-6, 'light: along the line (x)');
  near(l.normal.y, planeFor(w.player, look, 270).normal.y, 1e-6, 'light: along the line (y)');
  run(w, R.cutInterval, { held: { abuse: true }, blade: { x: 1, y: 0 } });
  const h = cuts(pulse(w, { heavy: true }, { blade: { x: 1, y: 0 } }))[0];
  ok(h, 'a heavy cut');
  eq(h.heavy, true, 'flagged heavy');
  near(h.normal.x, planeFor(w.player, look, 0).normal.x, 1e-6, 'heavy: straight down (x)');
  near(h.normal.y, planeFor(w.player, look, 0).normal.y, 1e-6, 'heavy: straight down (y)');
});

test('a press during the stick cut is the cut the stick made (one cut a step)', () => {
  const w = ritard();
  pressAbuse(w);
  run(w, DT, { blade: { x: 1, y: 0 }, held: { abuse: true } });
  const c = cuts(run(w, DT, { blade: { x: -1, y: 0 }, held: { abuse: true } }));
  eq(c.length, 1, 'one cut from the swing');
});

// ---------- cut selection and reach ----------

test('a pawn in front that the plane crosses is hit by a light cut and dies', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
  pressAbuse(w);
  const events = pulse(w, { light: true });
  const c = cuts(events);
  eq(c.length, 1, 'one cut');
  eq(c[0].enemyIds.length, 1, 'one enemy');
  eq(c[0].enemyIds[0], e.id, 'the pawn');
  eq(e.state, 'dead', 'a pawn is cut down whole');
});

test('a pawn behind her is not hit, even when the plane would cross it', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: 3 });
  pressAbuse(w);
  const events = pulse(w, { light: true });
  eq(cuts(events)[0].enemyIds.length, 0, 'nothing hit behind');
});

test('a pawn beyond 6 m is not hit; one at 5.5 m is', () => {
  const far = ritard(1);
  foe(far, { x: 0, y: 0, z: -6.5 });
  pressAbuse(far);
  eq(cuts(pulse(far, { light: true }))[0].enemyIds.length, 0, 'at 6.5 m missed');
  const near6 = ritard(2);
  foe(near6, { x: 0, y: 0, z: -5.5 });
  pressAbuse(near6);
  eq(cuts(pulse(near6, { light: true }))[0].enemyIds.length, 1, 'at 5.5 m hit');
});

test('an enemy outside the cone around the look is not hit', () => {
  const w = ritard();
  // A little behind her at her side, at 3.3 m: outside the cone, inside the range.
  const e = foe(w, { x: -3.2, y: 0, z: 0.8 });
  const rel = { x: e.pos.x, y: e.pos.y + 0.8, z: e.pos.z };
  const angle = Math.acos((-rel.z) / Math.hypot(rel.x, rel.y, rel.z)) * 180 / Math.PI;
  ok(angle > R.cutCone, `the enemy is ${angle.toFixed(1)} degrees off, outside the cone`);
  pressAbuse(w);
  eq(cuts(pulse(w, { light: true }))[0].enemyIds.length, 0, 'not hit outside the cone');
});

test('the stick decides the tilt: a line that misses the body does not hit it', () => {
  const w = ritard();
  foe(w, { x: 1.0, y: 0, z: -3 });
  pressAbuse(w);
  // Pushed straight up the blade draws an upright line: the plane x = 0 misses a body 1 m to her side.
  run(w, DT, { blade: { x: 0, y: 1 }, held: { abuse: true } });
  near(w.motif.data.blade.angle, 0, 1e-9, 'upright');
  eq(cuts(pulse(w, { light: true }, { blade: { x: 0, y: 1 } }))[0].enemyIds.length, 0, 'the plane misses');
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

test('one cut kills pawn, shieldPawn, rangedPawn and leadPawn from full health', () => {
  const w = ritard();
  const types = ['pawn', 'shieldPawn', 'rangedPawn', 'leadPawn'];
  const made = types.map((t, i) => foe(w, { x: -1.5 + i, y: 0, z: -2 }, t));
  made[1].facing = v(0, 0, 1);   // the shield pawn faces her
  pressAbuse(w);
  const c = cuts(pulse(w, { light: true }))[0];
  for (const e of made) eq(e.state, 'dead', `${e.type} is dead`);
  eq(c.killed.length, types.length, 'all four listed in killed');
});

test('a healthy rook takes cutDamage at no Rage and does not die from one cut', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  w.player.rage = R.bladeCost;   // the press leaves none, so the cut is at no Rage
  pressAbuse(w);
  pulse(w, { light: true });
  near(e.hp, e.maxHp - R.cutDamage, 1e-9, 'hp after one cut at no Rage');
  ok(e.state !== 'dead' && e.hp > 0, 'alive');
});

test('a rook takes cutDamage times the Rage factor, and one cut takes it no further than the spare', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  pressAbuse(w);   // full Rage, less bladeCost
  const before = w.player.rage;
  const hp = e.hp;
  pulse(w, { light: true });
  const want = R.cutDamage * (1 + (TUNING.rage.damageMax - 1) * before / TUNING.rage.max);
  near(hp - e.hp, want, 0.5, 'damage at the Rage then');
  ok(e.hp > 0, 'alive');
});

test('a rook just above 20% health is not killed by one cut', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  e.hp = e.maxHp * 0.21;
  pressAbuse(w);
  pulse(w, { light: true });
  ok(e.state !== 'dead' && e.hp > 0, 'alive after one cut');
});

test('a rook and a bishop at 20% health die in one cut and are listed in killed', () => {
  const w = ritard();
  const rook = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  rook.hp = rook.maxHp * 0.2;
  const bishop = foe(w, { x: 0.5, y: 0, z: -4 }, 'bishop');
  bishop.hp = bishop.maxHp * 0.2;
  pressAbuse(w);
  const c = cuts(pulse(w, { light: true }))[0];
  eq(rook.state, 'dead', 'rook dead');
  eq(bishop.state, 'dead', 'bishop dead');
  ok(c.killed.includes(rook.id) && c.killed.includes(bishop.id), 'both listed in killed');
});

test('a cut that kills an enemy lists it in killed', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 });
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

test('the press works on the first step of a swing start-up: the blade comes out and the swing is dropped', () => {
  const w = ritard();
  run(w, DT, { pressed: { light: true }, held: { light: true } });
  ok(w.player.attack && w.player.attack.phase === 'startup', 'in the start-up of a swing');
  pressAbuse(w);
  ok(w.motif.data.blade, 'blade out at once');
  eq(w.player.attack, null, 'the swing is dropped');
});

// ---------- Rage ----------

test('holding the blade one second costs bladeDrain Rage on top of the press', () => {
  const w = ritard();
  pressAbuse(w);
  const r0 = w.player.rage;
  holdFor(w, 1);
  near(r0 - w.player.rage, R.bladeDrain, 0.01, 'one second costs bladeDrain');
});

test('Rage running out puts the blade away, restores everything, and a press that made no cut still makes one', () => {
  const w = ritard();
  w.player.rage = R.bladeCost;   // the press leaves none
  const press = pressAbuse(w);
  ok(w.motif.data.blade, 'blade out on the press');
  eq(count(press, 'cut'), 0, 'no cut on the press step');
  const after = run(w, DT, { held: HELD });
  eq(count(after, 'noRage'), 1, 'noRage when Rage runs out');
  eq(w.motif.data.blade, null, 'blade put away');
  eq(w.player.weapon, 'whip', 'weapon back');
  eq(w.enemyTimeScale, 1, 'time back');
  eq(count(after, 'cut'), 1, 'the press made one cut');
});

// ---------- progress and arming ----------

test('damage dealt while the motif runs counts to progress; the goal met early does not arm it', () => {
  const w = ritard();
  const e = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  e.hp = 1e6;   // long enough to take every cut, and never broken
  e.maxHp = 1e6;
  pressAbuse(w);
  let armed = 0;
  for (let i = 0; i < 60 && w.motif.progress < FRAYMOTIFS['raucous-ritardando'].goal; i++) {
    armed += count(pulse(w, { light: true }), 'motifArmed');
    run(w, R.cutInterval, { held: { abuse: true } });
  }
  ok(w.motif.progress >= FRAYMOTIFS['raucous-ritardando'].goal, `progress ${w.motif.progress}`);
  eq(w.motif.armed, false, 'not armed: the goal came well before the finale');
  eq(armed, 0, 'no motifArmed yet');
});

test('the goal met, then the finale opens while she is still in the blade: armed at once, once', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 }, 'rook').hp = 1e6;
  w.motif.progress = FRAYMOTIFS['raucous-ritardando'].goal;
  pressAbuse(w);
  w.motif.time = w.motif.duration - FINALE;
  let armed = count(run(w, DT, { held: { abuse: true } }), 'motifArmed');
  ok(w.motif.armed, 'armed in the finale');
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

// Armed the way the finale arms it: the goal met, and the countdown in its last FINALE seconds. A step arms it.
function armedWorld(seed = 1) {
  const w = ritard(seed);
  w.motif.progress = FRAYMOTIFS['raucous-ritardando'].goal;
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT, {});
  ok(w.motif.armed, 'armed');
  return w;
}

// Presses Abuse, then lets go: the blade's one cut is a tap, which is the last deed when it kills. Returns all the events.
const tapCut = (w) => pressAbuse(w).concat(run(w, DT, { held: {} }));

test('armed: the tap that kills begins one slash that kills pawns and hits rook and bishop for 250', () => {
  const w = armedWorld();
  const pawn = foe(w, { x: 0, y: 0, z: -3 });
  const shield = foe(w, { x: 2, y: 0, z: -9 }, 'shieldPawn');
  const rook = foe(w, { x: -3, y: 0, z: -5 }, 'rook');
  const bishop = foe(w, { x: 0, y: 0, z: -8 }, 'bishop');
  // The tap itself reaches the rook (it is in the cut's range), so the health is read after the tap, before the slash.
  const tap = tapCut(w);
  const hp = rook.hp, bishopHp = bishop.hp;
  // The blast reaches the last of them slashDraw + slashFly s after the kill at the latest: run past all of it. Each final
  // cut is one body, so the killed list is the sum of them.
  const events = tap.concat(run(w, R.slashDraw + R.slashFly + 0.05, {}));
  const finals = cuts(events).filter((x) => x.final);
  ok(finals.length > 0, 'final cuts');
  const c = { killed: finals.flatMap((x) => x.killed) };
  eq(pawn.state, 'dead', 'pawn dead');
  eq(shield.state, 'dead', 'shield pawn dead (its shield does not stop it)');
  near(rook.hp, hp - R.slashBossDamage, 1e-9, 'rook takes slashBossDamage');
  near(bishop.hp, Math.max(0, bishopHp - R.slashBossDamage), 1e-9, 'bishop takes slashBossDamage');
  ok(bishopHp <= R.slashBossDamage, 'the bishop has less health than the slash');
  eq(bishop.state, 'dead', 'bishop dies to the slash');
  // The pawn was killed by the tap that began the slash, so the slash's own list is the shield pawn and the bishop.
  ok(c.killed.includes(shield.id) && c.killed.includes(bishop.id) && !c.killed.includes(pawn.id), 'killed ids');
  eq(count(events, 'motifEnding'), 1, 'the ending begins');
});

test('the final slash ends the motif with success after the draw, the blast and the fall', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  const start = tapCut(w).find((e) => e.type === 'slashDraw').time;
  const total = R.slashDraw + R.slashFly + R.slashFall;
  const seen = untilMotifEnd(w);
  const end = seen.find((e) => e.type === 'motifEnd');
  ok(end, 'motifEnd');
  eq(end.success, true, 'success');
  eq(w.motif, null, 'no motif left');
  // Measured in world time, which the slowed fall stretches in steps.
  near(end.time - start, total, DT + 1e-6, 'draw + freeze + fall of world time');
});

test('the final slash costs bladeCost of Rage too', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  w.player.rage = R.bladeCost - 1;
  const events = pressAbuse(w);
  eq(count(events, 'cut'), 0, 'no slash with too little Rage');
  eq(count(events, 'noRage'), 1, 'noRage');
  ok(!w.motif.ending, 'not ending');
});

test('during the ending Abuse presses do nothing: no blade, no normal Abuse', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  tapCut(w);
  ok(w.motif.ending, 'the ending is on');
  const events = run(w, DT * 3, { pressed: { abuse: true }, held: HELD });
  eq(w.motif.data.blade, null, 'no blade in the ending');
  eq(count(events, 'abuseStart'), 0, 'no normal Abuse');
});

// ---------- the final slash as a film: draw, cut, freeze, fall ----------

// Steps until motifEnd shows, up to `cap` s. The slowed fall runs on world time, so the number of steps varies.
function untilMotifEnd(w, cap = 20) {
  const out = [];
  for (let i = 0; i < cap / DT && !out.some((e) => e.type === 'motifEnd'); i++) out.push(...run(w, DT, {}));
  return out;
}

test('the slash draws first: she holds the axe and is immune, nobody is hurt before the cut, and the cut comes slashDraw s later', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  const rook = foe(w, { x: 2, y: 0, z: -6 }, 'rook');
  const hp = rook.hp;
  const draw = tapCut(w).find((e) => e.type === 'slashDraw');
  ok(draw, 'slashDraw on the release');
  near(draw.duration, R.slashDraw, 1e-9, 'the draw lasts slashDraw s');
  eq(w.player.weapon, 'axe', 'holds the axe');
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -2), sourceId: null }), 'immune', 'immune while she draws');
  const early = run(w, R.slashDraw - 0.1, {});
  eq(count(early, 'cut'), 0, 'no cut while she draws');
  eq(count(early, 'hit') + count(early, 'enemyDied') + count(early, 'abuseHit'), 0, 'nobody hurt before the cut');
  eq(rook.hp, hp, 'rook untouched');
  // The rook is the only one on the line: the blast reaches it blastTime(d) s after the draw is over.
  const d = Math.hypot(rook.pos.x - w.player.pos.x, rook.pos.z - w.player.pos.z);
  const rest = run(w, R.slashFly + 0.2, {});
  const cut = cuts(rest).find((c) => c.final);
  ok(cut, 'the final cut');
  near(cut.time - draw.time, R.slashDraw + blastTime(d), DT + 1e-6, 'the cut comes when the blast reaches it');
});

test('enemies do not move while she draws, nor while the cut bodies hold still: their AI is on, but time is stopped for them', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  foe(w, { x: 2, y: 0, z: -6 }, 'rook');
  foe(w, { x: 0, y: 0, z: -30 });
  w.debug.freezeAI = false;   // they would walk if their time ran
  const snap = () => w.enemies.map((e) => `${e.pos.x},${e.pos.y},${e.pos.z}`).join('|');
  tapCut(w);
  const still = snap();
  let moved = 0;
  // Up to the blast's first reach: the nearest of them is 5 m off, and the blast gets to it after blastTime(5) s.
  const steps = Math.floor((R.slashDraw + blastTime(5)) / DT);
  for (let i = 0; i < steps; i++) {
    run(w, DT, {});
    if (snap() !== still) moved++;
  }
  eq(moved, 0, 'no step moved anybody');
});

test('Extend during the slash does nothing and costs no Rage', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  tapCut(w);
  run(w, 0.3, {});
  const rage = w.player.rage, dur = w.motif.endingDuration;
  const events = run(w, DT, { pressed: { extend: true } });
  eq(count(events, 'motifExtend'), 0, 'no extend event');
  eq(w.player.rage, rage, 'no Rage spent');
  eq(w.motif.endingDuration, dur, 'the ending is not longer');
});

test('the last wave: waveClear and gameWon come only after motifEnd, when the slash clears the field', () => {
  const last = WAVES.length;
  const w = createWorld({ seed: 3, scenario: `wave-${last}` });
  // Only the one pawn is left on the field, with the wave's queue empty, so the slash is what clears it.
  w.wave.queue.length = 0;
  w.enemies.length = 0;
  w.player.anthem = 100;
  w.player.rage = TUNING.rage.max;
  ok(startMotif(w, 'raucous-ritardando'), 'the motif starts');
  w.motif.progress = FRAYMOTIFS['raucous-ritardando'].goal;
  w.motif.time = w.motif.duration - FINALE;
  foe(w, { x: 0, y: 0, z: -3 });
  run(w, DT, {});
  ok(w.motif.armed, 'armed');
  // A little past motifEnd, so the wave's own step (which waits for the film to end) has run.
  const events = tapCut(w);
  events.push(...untilMotifEnd(w), ...run(w, 0.3, {}));
  const end = events.findIndex((e) => e.type === 'motifEnd');
  const clear = events.findIndex((e) => e.type === 'waveClear' && e.n === last);
  const won = events.findIndex((e) => e.type === 'gameWon');
  ok(end >= 0 && clear >= 0 && won >= 0, 'motifEnd, waveClear and gameWon all happen');
  ok(end < clear, 'waveClear only after motifEnd');
  ok(clear < won, 'gameWon after waveClear');
  eq(events[end].success, true, 'the motif ends with success');
});

test('abort in the middle of the slash, while she draws or after the cut, restores everything and the cut never lands late', () => {
  for (const t of [0.3, R.slashDraw + 0.5]) {
    const w = armedWorld();
    w.player.weapon = 'polearm';
    const pawn = foe(w, { x: 0, y: 0, z: -3 });
    const far = foe(w, { x: 0, y: 0, z: -12 });
    pressAbuse(w);
    run(w, t, {});   // the first step lets go: the tap kills the pawn and the slash begins
    abortMotif(w);
    eq(w.motif, null, `${t}: motif gone`);
    eq(w.timeScale, 1, `${t}: time scale back`);
    eq(w.enemyTimeScale, 1, `${t}: enemy time back`);
    eq(w.player.staged, false, `${t}: not staged`);
    eq(w.player.motifHold, null, `${t}: hold cleared`);
    eq(w.player.weapon, 'polearm', `${t}: her own weapon back`);
    eq(w.player.state, 'free', `${t}: free`);
    const after = run(w, 3, {});
    eq(count(after, 'cut'), 0, `${t}: no cut after the abort`);
    eq(pawn.state, 'dead', `${t}: the pawn the tap killed stays dead`);
    if (t < R.slashDraw) ok(far.state !== 'dead' && far.hp > 0, `${t}: the slash never came`);
  }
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
  endMotif(w, false);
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
    out.push(...holdFor(w, 0.4, { blade: { x: 1, y: 0 } }));
    out.push(...pulse(w, { light: true }, { blade: { x: 1, y: 0 } }));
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

// ---------- scenarios, clips, the slicer on a rig-like capsule ----------

test('scenario motif-raucous-ritardando starts the motif at once with six pawns close', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-raucous-ritardando' });
  eq(w.motif && w.motif.id, 'raucous-ritardando', 'running');
  eq(w.enemies.length, 6, 'six pawns');
});

test('scenario motif-ritardando-armed is armed at 600 with ten enemies, one rook and one bishop', () => {
  const w = createWorld({ seed: 1, scenario: 'motif-ritardando-armed' });
  eq(w.motif.id, 'raucous-ritardando', 'running');
  // The scenario sets the goal and the finale; the arming comes with the first step of the finale.
  run(w, DT, {});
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

test('blade mode: she stands low on spread legs with the axe at the end of the drawn line, and a cut goes to the other end', async () => {
  const { ANNIHILATE_CLIPS } = await import('../anims/annihilate.js');
  const { createPoser, bladeEnd, BLADE_REST } = await import('../render/poser.js');
  const { fkKey } = await import('../anims/fk.js');
  eq(bladeEnd(270, 90), 270, 'level: the axe stays on her right');
  eq(bladeEnd(270, 45), 225, 'the nearer end');
  eq(bladeEnd(0, 350), -10, 'the short way over the top');
  const at = ANNIHILATE_CLIPS.annihilate_stance, key = (t) => at.keys.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  for (let k = 0; k < 8; k++) {
    const P = fkKey(key(k / 8)).P, a = k * Math.PI / 4;
    ok(P['foot.L'][0] - P['foot.R'][0] > 0.6, `legs apart at ${k}: ${P['foot.L'][0] - P['foot.R'][0]}`);
    ok(P.hips[1] < 0.8, `low at ${k}: ${P.hips[1]}`);
    // Her hands are on the side of the line's end: up at 0, her left (+x) at a quarter.
    const h = [(P['hand.L'][0] + P['hand.R'][0]) / 2 - P.chest[0], (P['hand.L'][1] + P['hand.R'][1]) / 2 - P.chest[1]];
    ok(h[0] * Math.sin(a) + h[1] * Math.cos(a) > 0.05, `the hands at the end of the line at ${k}: ${h}`);
    // A cut starts at its own end and ends where the stance goes on.
    const cut = ANNIHILATE_CLIPS[`annihilate_cut_${k}`], far = (A, B) => Math.hypot(...A.map((x, i) => x - B[i]));
    ok(far(fkKey(cut.keys[0]).P['hand.R'], P['hand.R']) < 0.08, `cut ${k} starts in the stance`);
    ok(far(fkKey(cut.keys[cut.keys.length - 1]).P['hand.R'], fkKey(key(((k + 4) % 8) / 8)).P['hand.R']) < 0.08, `cut ${k} ends in the stance`);
  }
  // The poser turns the stance to the line, from her right.
  let sought = 0;
  const animator = { play() {}, seek(t) { sought = t; }, stopOver() {}, legYaw: 0, speed: 1 }, vis = { animator, clip: '' };
  const ent = { weapon: 'axe', state: 'attack', attack: null, grounded: true, rage: 50, vel: v(0, 0, 0), up: v(0, 1, 0), facing: v(0, 0, 1) };
  const poser = createPoser(ANNIHILATE_CLIPS);
  poser.pose(vis, ent, 1 / 60, 90);
  near(vis.bladeAt, BLADE_REST, 1e-6, 'level: on her right');
  for (let i = 0; i < 60; i++) poser.pose(vis, ent, 1 / 60, 45);
  near(vis.bladeAt, 225, 0.5, 'turned to the line');
  ok(Math.abs(sought / at.duration - 225 / 360) < 0.02, `the stance is there: ${sought}`);
  eq(animator.speed, 0, 'its time does not run');
});

test('blade mode: the axe and her arms never flip, in the stance, in a cut, or from a cut to the stance', async () => {
  const { ANNIHILATE_CLIPS } = await import('../anims/annihilate.js');
  const { fkKey } = await import('../anims/fk.js');
  const turned = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((n, x, i) => n + x * b[i], 0)))) * 180 / Math.PI;
  const BONES = ['hand.R', 'hand.L', 'upperArm.R', 'upperArm.L'], at = ANNIHILATE_CLIPS.annihilate_stance.keys;
  const near8 = (k) => at.reduce((a, b) => (Math.abs(b.t - k / 8) < Math.abs(a.t - k / 8) ? b : a));
  const same = (a, b, say) => { const A = fkKey(a).Q, B = fkKey(b).Q; for (const n of BONES) ok(turned(A[n], B[n]) < (n.startsWith('hand') ? 5 : 50), `${say}: ${n} ${turned(A[n], B[n]).toFixed(0)} degrees off`); };
  for (const [name, c] of Object.entries(ANNIHILATE_CLIPS)) {
    for (let i = 1; i < c.keys.length; i++) {
      const A = fkKey(c.keys[i - 1]).Q, B = fkKey(c.keys[i]).Q;
      for (const n of BONES) ok(turned(A[n], B[n]) < 50, `${name}: ${n} turns ${turned(A[n], B[n]).toFixed(0)} degrees in one sample at ${c.keys[i].t.toFixed(2)}`);
    }
    const k = Number(/cut_(\d)/.exec(name)?.[1] ?? NaN);
    if (k >= 0) { same(c.keys[0], near8(k), `${name} starts`); same(c.keys[c.keys.length - 1], near8((k + 4) % 8), `${name} ends`); }
  }
});

test('a dodge has its own dash for each way she goes, as seen from her facing', async () => {
  const { createPoser } = await import('../render/poser.js');
  const { CLIPS } = await import('../anims/index.js');
  const poser = createPoser(CLIPS), ent = { up: v(0, 1, 0), facing: v(0, 0, 1) };
  for (const [x, z, name] of [[0, 16, 'dodgeAhead'], [0, -16, 'dodgeBack'], [16, 0, 'dodge'], [-16, 0, 'dodgeRight']]) {
    eq(poser.dodgeClip({ ...ent, vel: v(x, 0, z) }), name, `going ${x}, ${z}`);
    ok(CLIPS[name], `${name} is a clip`);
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

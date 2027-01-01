// Raucous Ritardando: the last cut that begins the final slash, what the slash takes and where, its planes, and the
// Rage each blade press costs. The older blade and slash tests are in motif-ritardando.test.mjs.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif } from '../sim/motifs/index.js';
import { blastReach, blastTime } from '../sim/motifs/raucous-ritardando.js';
import { ENEMIES } from '../data/enemies.js';
import { RITARDANDO as R, FRAYMOTIFS, FINALE } from '../data/fraymotifs.js';
import { TUNING } from '../data/tuning.js';

const count = (events, type) => events.filter((e) => e.type === type).length;
const cuts = (events) => events.filter((e) => e.type === 'cut');
const HELD = { abuse: true, heal: true };
const GOAL = FRAYMOTIFS['raucous-ritardando'].goal;

// A world with Raucous Ritardando running from a full Anthem and full Rage. Enemies do not move unless a test lets them.
function ritard(seed = 1) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.debug.freezeAI = true;
  w.player.anthem = 100;
  w.player.rage = TUNING.rage.max;
  ok(startMotif(w, 'raucous-ritardando'), 'the motif starts');
  return w;
}

// An enemy at a point, standing still.
function foe(world, pos, type = 'pawn') {
  world.debug.freezeAI = true;
  const e = spawnEnemy(world, type, v(pos.x, pos.y, pos.z));
  e.vel = v();
  return e;
}

// Armed the way the finale arms it: the goal met, and the countdown in its last FINALE seconds. One step arms it.
function armedWorld(seed = 1) {
  const w = ritard(seed);
  w.motif.progress = GOAL;
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT, {});
  ok(w.motif.armed, 'armed');
  return w;
}

// Presses Abuse for the blade, then lets go: the one cut is a tap. Returns the events of both steps.
const pressAbuse = (w) => run(w, DT, { pressed: { abuse: true }, held: HELD });
const tapCut = (w) => pressAbuse(w).concat(run(w, DT, { held: {} }));
// Runs past the slash: its draw and the whole blast. Returns the events.
const untilSlashCut = (w) => run(w, R.slashDraw + R.slashFly + 0.05, {});
// The final cuts of a list of events: one for each body the blast reached.
const finals = (events) => cuts(events).filter((c) => c.final);
const finalCut = (events) => finals(events)[0];
// The final cut of one body, and its plane.
const finalOf = (events, e) => finals(events).find((c) => c.enemyIds.includes(e.id));

// ---------- what begins the ending ----------

test('armed: a cut that only hurts a rook begins nothing, and she may cut again', () => {
  const w = armedWorld();
  const rook = foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  const events = tapCut(w);
  eq(cuts(events).length, 1, 'one cut');
  eq(cuts(events)[0].hold, 0, 'the cut holds nothing: nobody died');
  eq(count(events, 'motifEnding'), 0, 'no ending');
  ok(!w.motif.film, 'no film');
  ok(rook.state !== 'dead' && rook.hp > 0, 'the rook lives');
  const again = tapCut(w);
  eq(cuts(again).length, 1, 'a second cut is allowed');
  ok(!w.motif.film, 'still no film');
});

test('armed: the first cut that kills begins the film, and its cut event has hold above 0', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  tapCut(w);
  foe(w, { x: 0, y: 0, z: -2.5 });
  const events = tapCut(w);
  const c = cuts(events)[0];
  eq(c.killed.length, 1, 'the pawn dies');
  ok(c.hold > 0, `the cut holds the bodies (${c.hold} s)`);
  eq(count(events, 'motifEnding'), 1, 'the ending begins');
  ok(w.motif.film, 'the film is on');
});

test('the blade is over when the film begins, and her weapon is noted for her to get back', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  tapCut(w);
  eq(w.motif.data.blade, null, 'blade mode over');
  eq(w.motif.data.prevWeapon, 'whip', 'her weapon, noted');
  eq(w.player.weapon, 'axe', 'the axe in hand for the slash');
});

test('the film record is a slash, with the draw and the fall marks from data/fraymotifs.js', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -3 });
  tapCut(w);
  const f = w.motif.data.finish;
  ok(f, 'a finish record');
  eq(f.kind, 'slash', 'kind');
  eq(f.marks.cut, R.slashDraw, 'the cut mark');
  eq(f.marks.fall, R.slashDraw + R.slashFly, 'the fall mark');
  ok(f.plane && f.plane.normal && f.plane.origin, 'the plane');
});

// ---------- what the slash takes, and where ----------

for (const d of [12, 30, 60]) {
  test(`the slash takes a pawn ${d} m straight ahead`, () => {
    const w = armedWorld();
    foe(w, { x: 0, y: 0, z: -2 });   // the pawn the tap kills, which begins the slash
    const far = foe(w, { x: 0, y: 0, z: -d });
    tapCut(w);
    untilSlashCut(w);
    eq(far.state, 'dead', `the pawn ${d} m ahead`);
  });
}

test('the slash leaves pawns beside her and behind her alone, at 12, 30 and 60 m', () => {
  for (const d of [12, 30, 60]) {
    for (const deg of [90, 180]) {
      const w = armedWorld();
      foe(w, { x: 0, y: 0, z: -2 });
      const a = deg * Math.PI / 180;
      const e = foe(w, { x: d * Math.sin(a), y: 0, z: -d * Math.cos(a) });
      tapCut(w);
      untilSlashCut(w);
      ok(e.state !== 'dead' && e.hp > 0, `a pawn ${deg} degrees off at ${d} m is alive`);
    }
  }
});

test('an upright last cut takes only what is straight ahead: a pawn 20 degrees aside at 30 m lives, the one at 60 m dies', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -2 });   // the heavy cut (straight down) kills it, and that begins the slash
  const side = foe(w, { x: 30 * Math.sin(20 * Math.PI / 180), y: 0, z: -30 * Math.cos(20 * Math.PI / 180) });
  const ahead = foe(w, { x: 0, y: 0, z: -60 });
  pressAbuse(w);
  const events = run(w, DT, { pressed: { heavy: true }, held: HELD });
  eq(count(events, 'motifEnding'), 1, 'the heavy cut begins the ending');
  ok(finalCut(untilSlashCut(w)), 'the slash cut came');
  ok(side.state !== 'dead' && side.hp > 0, 'the pawn 20 degrees aside is alive');
  eq(ahead.state, 'dead', 'the pawn straight ahead at 60 m is dead');
});

test('a rook on the line loses slashBossDamage in the slash', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -2 });
  const rook = foe(w, { x: 0, y: 0, z: -12 }, 'rook');
  ok(rook.hp > R.slashBossDamage, 'the rook has more health than the slash');
  tapCut(w);
  const before = rook.hp;
  untilSlashCut(w);
  near(rook.hp, before - R.slashBossDamage, 1e-9, 'the rook takes slashBossDamage');
  ok(rook.state !== 'dead', 'and lives');
});

// ---------- the planes of the final cut ----------

// Pawns at 12, 30 and 40 m, a rook at 20 and a bishop at 45 m, all straight ahead; the tap kills the pawn in front.
function lineUp(w) {
  foe(w, { x: 0, y: 0, z: -2 });
  return [
    foe(w, { x: 0, y: 0, z: -12 }),
    foe(w, { x: 0, y: 0, z: -30 }),
    foe(w, { x: 0, y: 0, z: -20 }, 'rook'),
    foe(w, { x: 0, y: 0, z: -45 }, 'bishop')
  ];
}

test('every plane of the final cut has the same normal as the cut', () => {
  const w = armedWorld();
  const bodies = lineUp(w);
  tapCut(w);
  const events = untilSlashCut(w);
  for (const e of bodies) {
    const c = finalOf(events, e);
    ok(c, `a final cut for the ${e.type}`);
    const p = c.planes[e.id];
    ok(p, `a plane for the ${e.type}`);
    for (const k of ['x', 'y', 'z']) near(p.normal[k], c.normal[k], 1e-9, `${e.type} normal ${k}`);
  }
});

test('each plane origin lies between the feet and the top of its body', () => {
  const w = armedWorld();
  const bodies = lineUp(w);
  tapCut(w);
  const events = untilSlashCut(w);
  for (const e of bodies) {
    const p = finalOf(events, e).planes[e.id];
    const h = e.height ?? ENEMIES[e.type].height;
    ok(p.origin.y >= e.pos.y - 1e-9 && p.origin.y <= e.pos.y + h + 1e-9, `${e.type} origin ${p.origin.y.toFixed(2)} within 0..${h}`);
  }
});

test('the blast reaches the nearer one first: each is cut at slashDraw + blastTime(its distance), within one step', () => {
  const w = armedWorld();
  foe(w, { x: 0, y: 0, z: -2 });   // the pawn the tap kills, which begins the slash
  const near12 = foe(w, { x: 0, y: 0, z: -12 }), near6 = foe(w, { x: 0, y: 0, z: -6 });
  const d = (e) => Math.hypot(e.pos.x - w.player.pos.x, e.pos.z - w.player.pos.z);
  const draw = tapCut(w).find((e) => e.type === 'slashDraw').time;
  const events = untilSlashCut(w);
  const at = (e) => finalOf(events, e).time - draw;
  ok(at(near6) < at(near12), 'the nearer one is cut first');
  near(at(near6), R.slashDraw + blastTime(d(near6)), DT + 1e-6, 'nearer: draw + blastTime');
  near(at(near12), R.slashDraw + blastTime(d(near12)), DT + 1e-6, 'farther: draw + blastTime');
});

test('nobody is hurt before the blast reaches it', () => {
  const w = armedWorld();
  const far = foe(w, { x: 0, y: 0, z: -12 });
  const hp = far.hp;
  tapCut(w);   // the draw starts here
  const early = run(w, R.slashDraw + blastTime(12) - 0.1, {});
  ok(!early.some((e) => e.type === 'cut' && e.final), 'no final cut yet');
  eq(early.filter((e) => e.type === 'enemyDied' && e.enemyId === far.id).length, 0, 'not died early');
  eq(far.hp, hp, 'not hurt before the blast reaches it');
});

test('blastTime is the inverse of blastReach: the blast is at d metres after blastTime(d) s', () => {
  for (const t of [0.01, 0.2, 0.9, R.slashFly]) near(blastTime(blastReach(t)), t, 1e-9, `t ${t}`);
  for (const d of [1, 6, 30, 60]) near(blastReach(blastTime(d)), d, 1e-9, `d ${d}`);
  eq(blastReach(0), 0, 'nothing before the draw');
});

test('every body on the line is cut by the fall mark, at the latest', () => {
  const w = armedWorld();
  const pawns = [foe(w, { x: 0, y: 0, z: -40 }), foe(w, { x: 0, y: 0, z: -20 })];
  foe(w, { x: 0, y: 0, z: -2 });
  tapCut(w);
  const f = w.motif.data.finish;
  while (f.t < f.marks.fall) run(w, DT, {});
  for (const e of pawns) eq(e.state, 'dead', `the pawn ${-e.pos.z} m ahead is dead by the fall`);
});

// ---------- Rage per press ----------

test('a press costs exactly bladeCost of Rage', () => {
  const w = ritard();
  const r0 = w.player.rage;
  pressAbuse(w);
  near(r0 - w.player.rage, R.bladeCost, 1e-9, 'bladeCost');
});

test('holding the blade one second costs bladeDrain Rage more, on top of the press', () => {
  const w = ritard();
  pressAbuse(w);
  const r = w.player.rage;
  run(w, 1, { held: { abuse: true } });
  near(r - w.player.rage, R.bladeDrain, 0.01, 'bladeDrain for one second');
});

// ---------- the blade put away ----------

test('a tap that kills nobody puts the blade away and the whip back', () => {
  const w = ritard();
  foe(w, { x: 0, y: 0, z: -3 }, 'rook');
  tapCut(w);
  ok(!w.motif.data.blade, 'blade put away after the tap');
  eq(w.player.weapon, 'whip', 'whip back');
});

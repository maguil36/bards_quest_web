// Antagonize: a taunt is played first, and only a finished one makes its enemy angry.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { hurtPlayer } from '../sim/combat.js';
import { TAUNTS, TAUNT, tauntsOf } from '../data/taunts.js';
import { WEAPONS } from '../data/weapons.js';
import { CLIPS } from '../anims/index.js';
import { v } from '../sim/vec.js';

function stage(o = {}) {
  const w = createWorld({ seed: o.seed || 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  Object.assign(w.player, o);
  return { w, e: spawnEnemy(w, 'pawn', v(0, 0, -5)) };
}
const press = (w, s, more = {}) => run(w, s, (i) => (i === 0 ? { pressed: { antagonize: true }, ...more } : more));

test('the taunt plays first; the enemy is angry the moment it is over', () => {
  const { w, e } = stage();
  const start = press(w, 0.05).find((x) => x.type === 'taunt');
  ok(start && start.enemyId === e.id && CLIPS[start.clip], 'a taunt starts');
  run(w, start.duration - 0.1);
  eq(e.antagonized, false, 'not before it is over');
  const ev = run(w, 0.1);
  eq(e.antagonized, true);
  ok(ev.some((x) => x.type === 'tauntEnd' && x.done) && ev.some((x) => x.type === 'antagonized' && x.enemyId === e.id));
  eq(w.player.taunt, null);
});

test('she stands still for it, also with a direction held, and turns to the one she taunts', () => {
  const { w } = stage({ facing: v(1, 0, 0) });
  const at = { ...w.player.pos };
  press(w, 0.8, { move: { x: 1, y: 0 } });
  ok(w.player.taunt, 'still at it');
  near(Math.hypot(w.player.pos.x - at.x, w.player.pos.z - at.z), 0, 0.05, 'did not walk');
  ok(w.player.facing.z < -0.95, 'faces it');
});

test('an attack, a jump, the guard or a blow on her breaks it off, and nobody is angry', () => {
  for (const stop of ['light', 'jump', 'avenge', 'hurt']) {
    const { w, e } = stage();
    press(w, 0.5);
    ok(w.player.taunt, stop);
    let ev = [];
    if (stop === 'hurt') { eq(hurtPlayer(w, { amount: 5, from: e.pos, sourceId: e.id }), 'hit'); ev = run(w, 0.05); } else ev = run(w, 0.05, (i) => (i === 0 ? { pressed: { [stop]: true }, held: { [stop]: true } } : { held: { [stop]: true } }));
    ok(ev.some((x) => x.type === 'tauntEnd' && !x.done), `${stop}: broken off`);
    run(w, 2);
    eq(e.antagonized, false, stop);
  }
});

test('pressed during a swing it waits for her to be free, unless she goes on to do something else', () => {
  for (const goesOn of [false, true]) {
    const { w, e } = stage();
    run(w, 0.02, { pressed: { heavy: true } });
    ok(w.player.state === 'attack');
    const ev = press(w, 0.1).concat(run(w, 1.1, { pressed: { heavy: goesOn } }));
    eq(ev.some((x) => x.type === 'taunt' && x.enemyId === e.id), !goesOn);
  }
});

test('in zero gravity she taunts too, and drifts on meanwhile', () => {
  const { w, e } = stage();
  Object.assign(w.player, { pos: v(0, 8, 0), vel: v(2, 0, 0), grounded: false, drifting: true, jumpWas: true });
  const ev = run(w, TAUNTS.air.air + 0.1, (i) => ({ pressed: { antagonize: i === 0 }, held: { jump: true } }));
  ok(ev.some((x) => x.type === 'taunt') && w.player.drifting);
  near(w.player.vel.x, 2, 1e-6, 'her drift goes on');
  eq(e.antagonized, true);
});

test('with nobody in range she taunts all the same, and nobody is angry', () => {
  const { w, e } = stage();
  e.pos.z = -36;
  const ev = press(w, 2);
  eq(ev.find((x) => x.type === 'taunt').enemyId, null);
  ok(ev.some((x) => x.type === 'tauntEnd' && x.done));
  eq(e.antagonized, false);
});

test('no taunt comes back within four, every one of the weapon turns up, and over half Rage they are the fierce ones', () => {
  for (const [rage, set, not] of [[0, TAUNTS.proud, TAUNTS.fierce], [90, TAUNTS.fierce, TAUNTS.proud]]) {
    const { w } = stage({ rage, weapon: 'rpg' }), seen = [];
    for (let i = 0; i < 80; i++) { w.player.rage = rage; seen.push(press(w, 2).find((x) => x.type === 'taunt').key); }
    seen.forEach((k, i) => ok(!seen.slice(Math.max(0, i - TAUNT.noRepeat), i).includes(k), `${k} came back`));
    for (const k of Object.keys({ ...TAUNTS.any, ...set, ...TAUNTS.own.rpg })) ok(seen.includes(k), `${k} at Rage ${rage}`);
    for (const k of Object.keys(not)) ok(!seen.includes(k), `${k} at Rage ${rage}`);
  }
});

test('in mid-air she lies down on nothing and sinks slowly', () => {
  const { w, e } = stage();
  w.player.pos.y = 8; w.player.grounded = false;
  const ev = press(w, TAUNTS.air.air + 0.1);
  eq(ev.find((x) => x.type === 'taunt').key, 'air');
  ok(w.player.pos.y > 6, `at ${w.player.pos.y}`);
  eq(e.antagonized, true);
});

test('every taunt of every weapon has its clip, as long as the data says', () => {
  for (const w of Object.keys(WEAPONS)) for (const [k, s] of tauntsOf(w)) { ok(CLIPS[`${w}_taunt_${k}`], `${w} ${k}`); eq(CLIPS[`${w}_taunt_${k}`].duration, s, `${w} ${k}`); }
});

test('while she taunts, no calm pawn starts a new attack', () => {
  let taunts = 0, done = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const w = createWorld({ seed, scenario: 'empty' });
    for (const [x, z] of [[0, -3], [2.5, -2], [-2.5, -2], [0, 3]]) spawnEnemy(w, 'pawn', v(x, 0, z));
    let since = null;
    run(w, 14, (i, wd) => {
      wd.player.hp = wd.player.maxHp;
      for (const e of wd.events) {
        if (e.type === 'taunt') { taunts++; since = wd.time; }
        if (e.type === 'tauntEnd') { if (e.done) done++; since = null; }
        // One frame of grace: the pawn that was in reach as the taunt began.
        if (e.type === 'windup' && since !== null && wd.time - since > 0.05) ok(wd.enemies.find((x) => x.id === e.enemyId).antagonized, 'only an angry one attacks');
      }
      return i % 240 === 200 ? { pressed: { antagonize: true } } : {};
    });
  }
  ok(taunts >= 12 && done > taunts / 2, `${done} of ${taunts} taunts played to the end`);
});

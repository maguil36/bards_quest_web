// Ninja run: start rules, speed, the attack and Avenge ends, and shots from the front deflected for free.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';

const fresh = () => { const w = createWorld({ seed: 1, scenario: 'empty' }); w.player.rage = 100; return w; };
const find = (events, type) => events.find((e) => e.type === type);
const speedXZ = (p) => Math.hypot(p.vel.x, p.vel.z);
const run1 = { held: { ninja: true }, move: { x: 0, y: 1 } };

test('a ninja run starts on the ground with movement and says so', () => {
  const w = fresh();
  const ev = run(w, 0.1, run1);
  ok(w.player.ninja, 'ninja on');
  eq(find(ev, 'ninja').on, true, 'ninja {on: true}');
});

test('a sprint costs a little Rage, and runs out with it', () => {
  const w = fresh();
  w.player.rage = 5; w.player.idleTime = -100;
  run(w, 1, run1);
  near(w.player.rage, 2.5, 0.1, 'Rage after a second');
  run(w, 2, run1);
  eq(w.player.rage, 0, 'empty'); ok(!w.player.ninja, 'the run ends with it');
});

test('no Rage, no run: no ninja event, and she walks', () => {
  const w = fresh();
  w.player.rage = 0;
  const ev = run(w, 1, run1);
  ok(!w.player.ninja, 'stays off');
  ok(!find(ev, 'ninja'), 'no ninja event');
  near(speedXZ(w.player), 7.5, 0.3, 'walk speed');
});

test('running out of Rage ends the run once; Rage that comes back while the key is held does not restart it', () => {
  const w = fresh();
  w.player.rage = 1; w.player.idleTime = -100;
  const ev = run(w, 1, run1);
  eq(ev.filter((e) => e.type === 'ninja').length, 2, 'on, then off once');
  ok(!w.player.ninja, 'off');
  w.player.rage = 50;
  run(w, 0.3, run1);
  ok(!w.player.ninja, 'no flicker back while held');
  run(w, 0.1, { move: { x: 0, y: 1 } });
  run(w, 0.1, run1);
  ok(w.player.ninja, 'a fresh press starts it again');
});

test('no movement, no ninja run', () => {
  const w = fresh();
  run(w, 0.5, { held: { ninja: true } });
  ok(!w.player.ninja, 'stays off');
});

test('the ninja run is 1.9 times the walk speed', () => {
  const w = fresh();
  run(w, 1, run1);
  near(speedXZ(w.player), 7.5 * 1.9, 0.3, 'run speed');
});

test('a run started on the ground carries on through a jump', () => {
  const w = fresh();
  run(w, 0.3, run1);
  run(w, 0.05, { ...run1, pressed: { jump: true } });
  ok(!w.player.grounded, 'in the air');
  ok(w.player.ninja, 'still running');
});

test('a run cannot start in the air', () => {
  const w = fresh();
  w.player.pos = v(0, 6, 0); w.player.grounded = false;
  run(w, 0.1, run1);
  ok(!w.player.ninja, 'no start in the air');
});

test('an attack press ends the run, and it must be let go before it starts again', () => {
  const w = fresh();
  run(w, 0.3, run1);
  const ev = run(w, 0.02, { ...run1, pressed: { light: true } });
  ok(!w.player.ninja, 'off after the attack');
  eq(find(ev, 'ninja').on, false, 'ninja {on: false}');
  run(w, 1, run1);
  ok(!w.player.ninja, 'held on through the attack: no restart');
  run(w, 0.1, { move: { x: 0, y: 1 } });
  run(w, 0.1, run1);
  ok(w.player.ninja, 'a fresh press starts it again');
});

test('Shift does not end a run on the ground, but in the air it does', () => {
  const w = fresh();
  run(w, 0.3, run1);
  run(w, 0.05, { held: { ninja: true, avenge: true }, move: { x: 0, y: 1 } });
  ok(w.player.ninja, 'on the ground Shift does nothing to the run');
  run(w, 0.05, { ...run1, pressed: { jump: true } });
  ok(!w.player.grounded, 'in the air');
  run(w, 0.05, { held: { ninja: true, avenge: true }, move: { x: 0, y: 1 } });
  ok(!w.player.ninja, 'in the air it ends');
});

test('a shot from the front is deflected for free while running', () => {
  const w = fresh();
  run(w, 0.3, run1);
  const shot = { owner: 2, pos: v(0, 1, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot, sourceId: 2 }), 'immune');
  eq(w.player.hp, w.player.maxHp, 'no damage');
  const d = find(w.events, 'deflect');
  ok(d && d.mode === 'run' && d.pos, 'deflect {mode: run, pos}');
  eq(d.weapon, 'whip', 'her weapon');
});

test('a shot from behind is not deflected while running', () => {
  const w = fresh();
  run(w, 0.3, run1);
  const shot = { owner: 2, pos: v(0, 1, 6), vel: v(0, 0, -20), radius: 0.3, damage: 8, life: 2 };
  eq(hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot, sourceId: 2 }), 'hit');
  eq(w.player.hp, w.player.maxHp - 8);
});

test('the front arc is 240 degrees: 110 degrees off the facing is in, 130 is out', () => {
  const w = fresh();
  run(w, 0.3, run1);
  const f = w.player.facing;
  const at = (deg) => {
    const r = (deg * Math.PI) / 180, d = 5;
    // Direction at angle deg from her facing, in the plane: rotate the facing about +y.
    const c = Math.cos(r), s = Math.sin(r);
    return v(w.player.pos.x + (f.x * c + f.z * s) * d, 1, w.player.pos.z + (f.z * c - f.x * s) * d);
  };
  eq(hurtPlayer(w, { amount: 8, from: at(110), projectile: { owner: 2, pos: at(110), vel: v(0, 0, 1), radius: 0.3, damage: 8, life: 2 }, sourceId: 2 }), 'immune', '110 in');
  eq(hurtPlayer(w, { amount: 8, from: at(130), projectile: { owner: 2, pos: at(130), vel: v(0, 0, 1), radius: 0.3, damage: 8, life: 2 }, sourceId: 2 }), 'hit', '130 out');
});

test('melee is not blocked while running', () => {
  const w = fresh();
  run(w, 0.3, run1);
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3), sourceId: 5 }), 'hit');
  eq(w.player.hp, w.player.maxHp - 50);
});

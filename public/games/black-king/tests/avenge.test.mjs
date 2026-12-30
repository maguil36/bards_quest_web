// Avenge: the guard and what it does to blows and shots, the counter after a parry, and the Tempest Tonic dodge.
// The parry itself is in parry.test.mjs.
import { test, eq, ok, near, run, inStance, clickOnGlint, stickAt } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, startMove } from '../sim/combat.js';

function foe(world, o = {}) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -3), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 100, maxHp: 100, state: 'idle', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: false,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: o.hp ?? 100 }, ...o
  };
  world.enemies.push(e);
  return e;
}
const once = (w, o) => run(w, 1 / 60, o);   // one step
const input = (o) => ({ ...emptyInput(), ...o });
const PARRY = TUNING.avenge.parryTime + TUNING.avenge.parryStop + 0.05;

test('a blow on the stance that empties the meter breaks the guard: she reels, and the meter comes back before the guard does', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { pos: v(0, 0, -1) });
  inStance(w, 5);
  w.player.blockTime = WEAPONS[w.player.weapon].guard.window;   // too late to parry
  w.player.guard = TUNING.parry.block / 2;
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'blocked');
  ok(w.events.some((x) => x.type === 'guardBreak'), 'guard broke');
  eq(w.player.state, 'hurt', 'reeling');
  eq(w.player.hp, w.player.maxHp, 'no damage from the blow');
  run(w, 1);
  ok(w.player.guardDown, 'still down: the meter is not back yet');
  run(w, 3);
  eq(w.player.guardDown, false, 'back up once the meter is at guard.back');
  ok(w.player.guard >= TUNING.guard.back, 'with the meter back');
});

test('an empty guard takes no click: a click toward a glint is an attack until the meter is back', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-slash' });
  w.player.guard = 0;
  w.player.guardDown = true;
  const { atClick, w: after } = clickOnGlint(w, 0.2, { after: 0 });
  ok(after.player.guardDown, 'the meter is still empty at the click');
  ok(!atClick.stance, 'no stance');
  eq(atClick.state, 'attack', 'the click is an attack');
});

test('a parry fills the guard meter, and a counter gives guard.counter back', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { type: 'rook', hp: 400, maxHp: 400, pos: v(0, 0, -2) });
  inStance(w, 1);
  w.player.guard = 0.3;
  eq(hurtPlayer(w, { amount: 30, from: e.pos, sourceId: e.id }), 'parried');
  eq(w.player.guard, 1, 'a parry fills it');
  w.player.guard = 0.5;
  w.player.guardUsed = w.time;   // no regrowth in this step
  const ev = run(w, 0.1, { pressed: { light: true } });
  ok(ev.some((x) => x.type === 'counter'), 'the counter');
  near(w.player.guard, 0.5 + TUNING.guard.counter, 1e-9, 'the counter gives guard.counter back');
});

test('a blow that comes after an early block needs a click of its own: without one it is not parried', () => {
  const first = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-combo' }), 0.05);
  const w = first.w;
  ok(first.log.some((x) => x.type === 'blocked'), 'the early block');
  const log = run(w, 3);
  ok(!log.some((x) => x.type === 'parry'), 'no parry without a click');
  const next = clickOnGlint(w, 0.26);
  ok(next.log.some((x) => x.type === 'parry'), 'a click on the next glint parries it');
});

test('a small attacker blocked early is thrown back off her guard, and she is pushed back', () => {
  const { w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.05);
  const e = w.enemies.find((x) => x.ai && x.ai.bounced), p = w.player;
  ok(!!e, 'the attacker was blocked and bounced');
  const gap = () => Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
  const at = gap();
  const toward = { x: (e.pos.x - p.pos.x) / at, z: (e.pos.z - p.pos.z) / at };
  ok(p.vel.x * toward.x + p.vel.z * toward.z < -0.1, 'she is pushed back, away from it');
  let closest = at;
  run(w, 0.5, () => { closest = Math.min(closest, gap()); return {}; });
  ok(closest > at - 0.15, `the lunge did not carry it into her (${at.toFixed(2)} m, closest ${closest.toFixed(2)} m)`);
  ok(gap() > at + 0.1, `thrown back to ${gap().toFixed(2)} m from ${at.toFixed(2)} m`);
});

test('in Tempest Tonic a click toward a glinting attacker is an attack, not a stance', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-slash' });
  w.motif = { id: 'tempest-tonic' };
  const { atClick } = clickOnGlint(w, 0.2, { after: 0 });
  eq(atClick.state, 'attack', 'state');
  ok(!!atClick.attack, 'a swing');
  ok(!atClick.stance, 'no stance');
});

test('in Tempest Tonic a stance that was up when it began ends', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  inStance(w, 5);
  run(w, 0.05);
  ok(w.player.state !== 'block', 'released');
});

test('holding Shift on the ground changes nothing: no stance, a blow still hits, and a swing is not broken off', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  const m = WEAPONS[w.player.weapon].moves.L1;
  let stood = false;
  run(w, m.startup + m.active + m.recovery + 0.2, (i, world) => { if (world.player.state === 'block') stood = true; return { held: { avenge: true } }; });
  ok(!stood, 'never in the guard');
  const w2 = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w2, { pos: v(0, 0, -2) });
  run(w2, 0.3, { held: { avenge: true } });
  ok(w2.player.state !== 'block', 'no guard from Shift');
  eq(hurtPlayer(w2, { amount: 20, from: e.pos, sourceId: e.id }), 'hit');
});

test('a swing held with Shift plays out to its end', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  const m = WEAPONS[w.player.weapon].moves.L1;
  run(w, m.startup + m.active + m.recovery * 0.5, { held: { avenge: true } });
  eq(w.player.state, 'attack', 'still swinging');
});

test('a click on a glint in the recovery of an attack takes the guard and cancels the attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  for (let i = 0; i < 120 && w.player.attack.phase !== 'recovery'; i++) once(w, {});
  const e = foe(w, { pos: v(0, 0, -2), state: 'windup' });
  e.ai = { lastHp: 100, told: true, hitDone: false, blowAt: w.time + 0.3 };
  once(w, { ...stickAt(w.player, e.pos), pressed: { light: true }, held: { light: true } });
  eq(w.player.state, 'block');
  eq(w.player.attack, null);
});

test('a click on the glint turns her to the attacker', () => {
  const { w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.2, { after: 0 });
  const e = w.enemies[0], p = w.player;
  const to = { x: e.pos.x - p.pos.x, z: e.pos.z - p.pos.z }, n = Math.hypot(to.x, to.z);
  ok(p.facing.x * to.x / n + p.facing.z * to.z / n > 0.99, 'facing the attacker');
});

test('in the stance she strafes: moving sideways does not turn her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  inStance(w, 2);
  const before = { ...w.player.facing };
  run(w, 0.4, { move: { x: 1, y: 0 } });
  near(w.player.facing.x, before.x, 1e-9, 'facing x kept');
  near(w.player.facing.z, before.z, 1e-9, 'facing z kept');
});

test('a pawn parried in the window: the parry move plays, nothing else reaches her, then its Abuse starts', () => {
  const { w, log } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.26);
  const e = w.enemies[0], p = w.player;
  ok(log.some((x) => x.type === 'parry'), 'parried');
  eq(p.state, 'block', 'the parry move');
  eq(hurtPlayer(w, { amount: 12, from: e.pos, sourceId: e.id }), 'immune', 'a blow in the middle of it');
  for (let i = 0; i < 60 && p.state === 'block'; i++) step(w, input({}));
  eq(p.state, 'abuse');
  eq(e.state, 'abused');
  eq(p.hp, p.maxHp);
});

test('a parried pawn that dies before its Abuse starts leaves her free', () => {
  const { w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.26);
  const e = w.enemies[0];
  e.hp = 0; e.state = 'dead';
  run(w, PARRY);
  eq(w.player.state, 'free');
  eq(w.player.parrying, null);
});

test('the counter closes after counterTime: a click after that is a plain attack', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), e = foe(w, { type: 'rook', hp: 400, maxHp: 400, pos: v(0, 0, -2) });
  inStance(w, 2);
  eq(hurtPlayer(w, { amount: 30, from: e.pos, sourceId: e.id }), 'parried');
  run(w, TUNING.avenge.counterTime + 0.05);
  once(w, { pressed: { light: true }, held: { light: true } });
  eq(w.player.attack && w.player.attack.key, 'L1', 'not a counter');
});

for (const weapon of Object.keys(WEAPONS)) {
  test(`${weapon}: an attack right after a parry is its counter`, () => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = weapon;
    const e = foe(w, { type: 'rook', hp: 400, maxHp: 400, pos: v(0, 0, -2) });
    inStance(w, 2);
    eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'parried');
    const ev = run(w, 0.1, { pressed: { light: true } });
    ok(ev.some((x) => x.type === 'counter' && x.enemyId === e.id), 'counter');
    eq(w.player.hp, w.player.maxHp);
  });
}

test('a shot on the stance does no damage and is deflected', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  inStance(w, 2);
  w.player.blockTime = WEAPONS[w.player.weapon].guard.window;   // too late to parry
  const shot = { owner: 2, pos: v(0, 0, -6), vel: v(0, 0, 20), radius: 0.3, damage: 8, life: 2, weapon: 'bow' };
  const verdict = hurtPlayer(w, { amount: 8, from: shot.pos, projectile: shot });
  eq(verdict, 'blocked');
  eq(w.player.hp, w.player.maxHp, 'no damage');
  const d = w.events.find((x) => x.type === 'deflect');
  ok(d, 'deflect event');
  eq(d.mode, 'guard');
  eq(d.weapon, 'whip', 'her weapon, for the clip');
});

test('an early melee block pushes her back at 3 m/s and reports the blow', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  inStance(w, 2);
  w.player.blockTime = WEAPONS[w.player.weapon].guard.window;   // too late to parry
  w.player.vel = v(0, 0, 0);
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'blocked');
  near(w.player.vel.z, 3, 1e-6, 'pushed back');
  const b = w.events.find((x) => x.type === 'blocked');
  ok(b && b.enemyId === e.id && b.weapon === 'whip' && b.pos, 'blocked event fields');
});

test('the glint comes a fixed time before the blow, also from a pawn that waits for its turn', () => {
  let seen = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const w = createWorld({ seed, scenario: 'wave-3' }), told = {}, landed = new Set();
    w.player.hp = w.player.maxHp = 1e6;
    for (let i = 0; i < 60 * 25; i++) {
      step(w, input({}));
      for (const e of w.events) if (e.type === 'tell') told[e.enemyId] = w.time;
      for (const e of w.enemies) {
        if (!e.ai.hitDone || told[e.id] === undefined || landed.has(e.id)) continue;
        landed.add(e.id);
        seen++;
        const lead = w.time - told[e.id];
        ok(lead > 0.37 && lead < 0.48, `glint ${lead} s before its blow`);
      }
    }
  }
  ok(seen > 10, `${seen} blows`);
});

test('the Tempest Tonic dodge is not the guard: a dodge has no stance', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge');
});

test('in Tempest Tonic, avenge dodges on press and never blocks', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge');
  run(w, 0.1, { held: { avenge: true } });
  ok(w.player.state !== 'block', 'holding does not block');
});

test('a hit during the dodge is dodged, and a quick one counts as perfect', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true } });
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'dodged');
  eq(w.player.hp, w.player.maxHp);
  const dodge = w.events.find((x) => x.type === 'dodge');
  eq(dodge.perfect, true);
});

test('the dodge ends after its time and the late hit lands', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.motif = { id: 'tempest-tonic' };
  run(w, 0.02, { pressed: { avenge: true } });
  run(w, 0.5, {});
  eq(w.player.state, 'free');
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -3) }), 'hit');
});

test('the counter window runs down over time', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.counter = 1.2;
  run(w, 0.5, {});
  near(w.player.counter, 0.7, 0.02);
  run(w, 1.0, {});
  eq(w.player.counter, 0);
});

// ---------- the Tempest Tonic dodge answers the press (sim/avenge.js) ----------

const tonic = (weapon = 'whip') => {
  const w = createWorld({ seed: 1, scenario: 'empty', weapon });
  w.motif = { id: 'tempest-tonic' };
  return w;
};
const tap = (w, pressed) => run(w, 1 / 60, { pressed, held: pressed });
const dodgeStarts = (events) => events.filter((x) => x.type === 'dodgeStart').length;
// Steps until the attack is in the phase asked for (a swing), or fails the test.
function untilPhase(w, phase, presses = { light: true }) {
  run(w, 1 / 60, { pressed: presses, held: { light: true } });
  for (let i = 0; i < 120 && !(w.player.attack && w.player.attack.phase === phase); i++) run(w, 1 / 60, {});
  ok(w.player.attack && w.player.attack.phase === phase, `a swing in ${phase}`);
}

test('a dodge press in a swing start-up breaks the swing off and dodges, once', () => {
  const w = tonic();
  untilPhase(w, 'startup');
  const events = run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge', 'dodging');
  eq(w.player.attack, null, 'the swing is broken off');
  eq(dodgeStarts(events), 1, 'dodgeStart once');
});

test('a dodge press in the active part of a swing dodges', () => {
  const w = tonic();
  untilPhase(w, 'active');
  run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge', 'dodging');
});

test('a dodge press in the recovery of a swing dodges', () => {
  const w = tonic();
  untilPhase(w, 'recovery');
  run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge', 'dodging');
});

test('a dodge press while charging a ball charge dodges and drops the charge', () => {
  const w = tonic('ballAndChain');
  run(w, 1 / 60, { pressed: { light: true }, held: { light: true } });
  run(w, 0.4, { held: { light: true } });
  ok(w.player.attack && w.player.attack.charging, 'charging');
  const events = run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  eq(w.player.state, 'dodge', 'dodging out of the charge');
  ok(events.some((x) => x.type === 'chargeCancel'), 'the charge is reported as dropped');
});

test('a dodge press made up to 0.15 s before she can act still comes out', () => {
  const w = tonic();
  tap(w, { avenge: true });
  for (let i = 0; i < 200 && !(w.player.state === 'free' && w.player.dodgeRecover > 0); i++) run(w, 1 / 60, {});
  for (let i = 0; i < 200 && w.player.dodgeRecover > 0.1; i++) run(w, 1 / 60, {});
  ok(w.player.dodgeRecover > 0 && w.player.dodgeRecover <= 0.1, 'about 0.1 s of recovery left');
  tap(w, { avenge: true });
  let started = false;
  for (let i = 0; i < 30 && !started; i++) { run(w, 1 / 60, {}); started = w.player.state === 'dodge'; }
  ok(started, 'the press was remembered and the dodge starts when the recovery ends');
});

test('dodgeStart is emitted once per dodge', () => {
  const w = tonic();
  const events = run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  const rest = run(w, 0.6, {});
  eq(dodgeStarts(events) + dodgeStarts(rest), 1, 'one dodgeStart');
});

test('outside Tempest Tonic a press mid-swing does not dodge or break the swing off', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  untilPhase(w, 'startup');
  run(w, 1 / 60, { pressed: { avenge: true }, held: { avenge: true } });
  ok(w.player.state !== 'dodge', 'no dodge');
  ok(!!w.player.attack, 'the swing goes on');
});

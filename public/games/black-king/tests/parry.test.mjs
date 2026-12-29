// Parry: the guard. The stick toward an attacker and one light click once it glints: a parry inside the weapon's window (`guard` in data/weapons) of the
// blow, a block before it. Driven through the real enemy AI.
import { test, eq, ok, near, run, stickAt, clickOnGlint } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, playerDamageFactor } from '../sim/combat.js';

const input = (o) => ({ ...emptyInput(), ...o });

const MELEE = ['enemy-slash', 'enemy-thrust', 'enemy-combo', 'enemy-spin', 'enemy-leap', 'enemy-feint', 'enemy-bash', 'enemy-rook-stomp'];
test('with the axe a click toward the attacker 0.26, 0.32 and 0.38 s after the glint parries, unhurt, in each melee move', () => {
  for (const scene of MELEE) {
    for (const react of [0.26, 0.32, 0.38]) {
      const { log } = clickOnGlint(createWorld({ seed: 2, scenario: scene, weapon: 'axe' }), react);
      ok(log.some((e) => e.type === 'parry'), `${scene}, clicked ${react} s after the glint: parry`);
      ok(!log.some((e) => e.type === 'playerHurt'), `${scene}, clicked ${react} s after the glint: unhurt`);
    }
  }
});

test('a click 0.05 s after the glint only blocks: no parry, no damage, no counter, and the guard wears by the block', () => {
  const { log, w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash', weapon: 'axe' }), 0.05);
  ok(log.some((e) => e.type === 'blocked'), 'blocked');
  ok(!log.some((e) => e.type === 'parry'), 'no parry');
  ok(!log.some((e) => e.type === 'playerHurt'), 'no damage');
  ok(!w.player.riposte, 'no counter after an early block');
  near(1 - w.player.guard, WEAPONS.axe.guard.cost, 1e-6, 'guard wear');
});

test('the ball and her bare hands must be later than the axe, and a block costs them more', () => {
  const early = { axe: true, whip: true, ballAndChain: false, hand: false }, late = { axe: true, whip: true, ballAndChain: true, hand: true };
  for (const [react, wants] of [[0.27, early], [0.36, late]]) for (const id of Object.keys(wants)) {
    const { log, w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash', weapon: id }), react);
    eq(log.some((e) => e.type === 'parry'), wants[id], `${id}, ${react} s after the glint`);
    if (!wants[id]) near(1 - w.player.guard, WEAPONS[id].guard.cost, 1e-6, `${id}: the guard`);
  }
});

test('the same click with the stick pushed away from the attacker, or with no stick, is an attack, not a stance', () => {
  for (const mode of ['away', 'none']) {
    const { atClick } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.2, { mode, after: 0 });
    eq(atClick.state, 'attack', `${mode}: state`);
    ok(!!atClick.attack, `${mode}: a swing`);
    ok(!atClick.stance, `${mode}: no stance`);
  }
});

test('a click toward an enemy that has not glinted yet is an attack', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-slash' });
  const e = w.enemies[0];
  step(w, input({ ...stickAt(w.player, e.pos), pressed: { light: true }, held: { light: true } }));
  ok(!w.events.some((x) => x.type === 'tell'), 'no glint yet');
  eq(w.player.state, 'attack');
  ok(!w.player.stance, 'no stance');
});

test('a click toward an enemy that is winding up but has not glinted is an attack too', () => {
  for (const scene of ['enemy-slash', 'enemy-feint', 'enemy-leap', 'enemy-rook-stomp']) {
    const w = createWorld({ seed: 2, scenario: scene }), e = w.enemies[0];
    for (let i = 0; i < 20 * 60 && e.state !== 'windup'; i++) step(w, input({}));
    eq(e.state, 'windup', scene);
    ok(!e.ai.told, `${scene}: no glint yet`);
    step(w, input({ ...stickAt(w.player, e.pos), pressed: { light: true }, held: { light: true } }));
    eq(w.player.state, 'attack', scene);
  }
});

test('in Vengeful Vibrato the new parry counts as the block it asks for', () => {
  const { log, w } = clickOnGlint(createWorld({ seed: 2, scenario: 'motif-vengeful-vibrato' }), 0.26);
  ok(log.some((e) => e.type === 'parry'), 'parried');
  ok(w.motif && w.motif.progress > 0, 'and its damage counts');
});

test('in the stance, a blow from behind her still hits', () => {
  const { atClick, w } = clickOnGlint(createWorld({ seed: 2, scenario: 'enemy-slash' }), 0.2, { after: 0 });
  eq(atClick.state, 'block', 'in the stance');
  const f = w.player.facing, p = w.player.pos;
  const behind = v(p.x - 3 * f.x, p.y, p.z - 3 * f.z);
  const hp = w.player.hp;
  eq(hurtPlayer(w, { amount: 20, from: behind }), 'hit');
  ok(w.player.hp < hp, 'she loses health');
});

test('after parrying a rook stomp, the shock ring does no damage in the next 0.6 s, and a light click plays CO at double damage', () => {
  const w = createWorld({ seed: 2, scenario: 'enemy-rook-stomp' });
  const { log } = clickOnGlint(w, 0.26);
  ok(log.some((e) => e.type === 'parry'), 'stomp parried');
  const ev = run(w, 0.6);
  ok(!ev.some((e) => e.type === 'playerHurt'), 'no shock ring damage');
  ok(w.player.counter > 0, 'counter window open');
  const f = playerDamageFactor(w), c = w.player.counter;
  w.player.counter = 0;
  const g = playerDamageFactor(w);
  w.player.counter = c;
  near(f, g * TUNING.avenge.counterFactor, 1e-9, 'x2 while the counter window is open');
  step(w, input({ pressed: { light: true }, held: { light: true } }));
  eq(w.player.attack && w.player.attack.key, 'CO', 'the counter');
});

test('a shot from a ranged pawn, clicked toward 0.1 s before it arrives, goes back (its owner becomes player)', () => {
  const w = createWorld({ seed: 2, scenario: 'spawn-rangedPawn' });
  const p = () => w.player;
  let shot = null, clickedAt = null;
  for (let i = 0; i < 20 * 60 && !clickedAt; i++) {
    let inp = input({});
    for (const s of w.projectiles) {
      if (s.owner === 'player') continue;
      const to = { x: p().pos.x - s.pos.x, y: 0, z: p().pos.z - s.pos.z };
      const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z), d = Math.hypot(to.x, to.z);
      if (speed < 1e-6 || s.vel.x * to.x + s.vel.z * to.z <= 0) continue;
      const lead = d / speed;
      if (lead <= 0.1) { shot = s; clickedAt = w.time; inp = input({ ...stickAt(p(), s.pos), pressed: { light: true }, held: { light: true } }); }
      else inp = input({ ...stickAt(p(), s.pos) });
      break;
    }
    step(w, inp);
  }
  ok(!!shot, 'a shot came');
  const log = run(w, 0.5);
  ok(log.some((e) => e.type === 'parry' && e.projectile), 'parried as a shot');
  eq(shot.owner, 'player', 'the shot goes back at the shooter');
});

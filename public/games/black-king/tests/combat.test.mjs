// Combat: moves, buffering, the lock, swaps, damage in both directions.
import { test, eq, ok, near, run } from './kit.mjs';
import { WEAPONS, WEAPON_ORDER } from '../data/weapons.js';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { MOVES } from '../data/ranged.js';
import { TUNING } from '../data/tuning.js';
import { startMove, swapWeapon, damageEnemy, hurtPlayer, playerDamageFactor, attackSpeed } from '../sim/combat.js';

// A hand-made enemy with the contract's shape. Defaults: a pawn 3 m in front of her, facing her.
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
const swings = (ev) => ev.filter((e) => e.type === 'swing');
// A weapon's damage factor before its move's number and Rage: TUNING.weapon.base times its power.
const pw = (id) => TUNING.weapon.base * (WEAPONS[id].power ?? 1);

test('a light press on the ground starts the whip light string', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const s = swings(run(w, 0.02, { pressed: { light: true } }))[0];
  ok(s, 'swing expected');
  eq(s.move, 'L1');
  eq(s.clip, 'whip_L1');
  eq(w.player.state, 'attack');
});

test('a heavy press starts H1, and back plus heavy starts the launcher', () => {
  const plain = createWorld({ seed: 1, scenario: 'empty' });
  eq(swings(run(plain, 0.02, { pressed: { heavy: true } }))[0].move, 'H1');
  const back = createWorld({ seed: 1, scenario: 'empty' });
  eq(swings(run(back, 0.02, { pressed: { heavy: true }, move: { x: 0, y: -1 } }))[0].move, 'LA');
});

test('in the air, light and heavy start the air strings', () => {
  const light = createWorld({ seed: 1, scenario: 'empty' });
  light.player.grounded = false;
  eq(swings(run(light, 0.02, { pressed: { light: true } }))[0].move, 'A1');
  const heavy = createWorld({ seed: 1, scenario: 'empty' });
  heavy.player.grounded = false;
  eq(swings(run(heavy, 0.02, { pressed: { heavy: true } }))[0].move, 'AS');
});

test('a press before the blow lands still chains, but late and weak: mashing', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const t0 = w.time;
  const ev = run(w, 0.6, (i) => ({ pressed: i === 0 || i === 5 ? { light: true } : {} }));
  const s = swings(ev);
  eq(s.length, 2, 'two swings');
  eq(s[1].move, 'L2');
  const L1 = WEAPONS.whip.moves.L1;
  near(s[1].time - s[0].time, L1.startup + L1.active + WEAPONS.whip.cancel + TUNING.flow.wait, 0.03, 'L2 start time');
  eq(w.player.flow, 0, 'no flow');
  near(w.player.attack ? w.player.attack.chargeMult : TUNING.flow.sloppy, TUNING.flow.sloppy, 1e-9, 'weak');
  ok(s[0].time >= t0);
});

test('a press on a move with no next waits for the end, then starts fresh', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L4'), 'L4 starts');
  const s = swings(run(w, 1.0, (i) => ({ pressed: i === 10 ? { light: true } : {} })));
  eq(s.length, 1, 'one fresh swing after L4');
  eq(s[0].move, 'L1');
});

test('rage speeds up attacks: startup is divided by the attack speed factor', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 100;
  near(attackSpeed(w), TUNING.rage.attackSpeedMax, 1e-9, 'attack speed at full rage');
  ok(startMove(w, 'L1'));
  near(w.player.attack.startup, WEAPONS.whip.moves.L1.startup / TUNING.rage.attackSpeedMax, 1e-9, 'scaled startup');
});

test('an enemy in front inside reach takes the light damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  const ev = run(w, 0.4, { pressed: { light: true } });
  near(e.hp, 100 - 8 * pw('whip'), 1e-9, 'L1 deals 8 times the whip base and power');
  ok(ev.some((x) => x.type === 'hit' && x.enemyId === e.id), 'hit event');
});

test('one press as the blow lands is clean: the next move comes sooner, and each one in a row hits harder', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' }), L1 = WEAPONS.whip.moves.L1;
  const at = Math.ceil((L1.startup + 0.02) * 60);
  const ev = run(w, 0.5, (i) => ({ pressed: i === 0 || i === at ? { light: true } : {} })), s = swings(ev);
  ok(s[1].time - s[0].time < L1.startup + L1.active + WEAPONS.whip.cancel, 'sooner');
  eq(w.player.flow, 1); near(w.player.attack.chargeMult, 1 + TUNING.flow.damage, 1e-9, 'harder');
  ok(ev.some((e) => e.type === 'flow' && e.clean), 'the event');
  // A second press for the same blow undoes it.
  const w2 = createWorld({ seed: 1, scenario: 'empty' });
  run(w2, 0.35, (i) => ({ pressed: i === 0 || i === at || i === at + 3 ? { light: true } : {} }));
  eq(w2.player.flow, 0, 'twice is mashing');
});

test('she turns to an enemy behind her when nobody is in front, and to the one the stick points at', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, 3) });
  run(w, 0.4, { pressed: { light: true } });
  ok(e.hp < 100, 'hit behind her');
  const w2 = createWorld({ seed: 1, scenario: 'empty' });
  foe(w2, { pos: v(0, 0, -1.5) });
  const side = foe(w2, { pos: v(4, 0, 0) });
  run(w2, 0.1, (i) => ({ move: { x: 1, y: 0 }, pressed: { light: i === 0 } }));
  eq(w2.player.attack.target, side.id, 'the one the stick points at, though another is nearer');
});

test('an enemy beyond reach is not hit', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -8) });
  run(w, 0.4, { pressed: { light: true } });
  eq(e.hp, 100);
});

test('a move hits each enemy once across its whole active phase', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, 1.0, { pressed: { light: true } });
  near(e.hp, 100 - 8 * pw('whip'), 1e-9, 'one hit only');
});

test('a hit applies its hit-stop to the world', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -3) });
  const hit = run(w, 0.4, { pressed: { light: true } }).find((x) => x.type === 'hit');
  eq(hit.hitstop, 0.03);
});

test('a lunge stops short of an enemy it would pass through', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -1) });
  run(w, 0.2, { pressed: { light: true } });
  near(w.player.pos.z, 0, 0.001, 'no room to lunge');
});

test('a lunge covers its distance toward the target', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -4) });
  run(w, 0.2, { pressed: { light: true } });
  near(w.player.pos.z, -0.4 * TUNING.aim.lunge, 0.02, 'L1 lunges');
});

test('a move turns her to face the locked enemy', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(3, 0, 0) });
  w.player.lockId = e.id;
  ok(startMove(w, 'L1'));
  near(w.player.facing.x, 1, 0.001);
  near(w.player.facing.z, 0, 0.001);
});

test('lock toggles onto the enemy nearest the centre of the view, and off again', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(3, 0, -4) });
  const centre = foe(w, { pos: v(0, 0, -4) });
  const look = v(0, 0, -1);
  run(w, 0.02, { pressed: { lock: true }, look });
  eq(w.player.lockId, centre.id, 'locks the enemy at the centre');
  run(w, 0.02, { pressed: { lock: true }, look });
  eq(w.player.lockId, null, 'second press clears the lock');
});

test('the lock clears when its enemy dies', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -4) });
  w.player.lockId = e.id;
  damageEnemy(w, e, { amount: 500 });
  run(w, 0.02, {});
  eq(w.player.lockId, null);
});

test('weapon7 swaps to the axe and emits weaponSwap', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const ev = run(w, 0.02, { pressed: { weapon7: true } });
  eq(w.player.weapon, 'axe');
  const s = ev.find((x) => x.type === 'weaponSwap');
  eq(s.from, 'whip');
  eq(s.to, 'axe');
});

test('weaponNext and weaponPrev cycle through every weapon in slot order', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const order = WEAPON_ORDER.filter((id) => WEAPONS[id]);
  for (let i = 1; i <= order.length; i++) {
    run(w, 0.02, { pressed: { weaponNext: true } });
    eq(w.player.weapon, order[i % order.length]);
  }
  run(w, 0.02, { pressed: { weaponPrev: true } });
  eq(w.player.weapon, order[order.length - 1], 'previous wraps too');
});

test('a swap pressed during startup: the swing lands, then the string goes on with the new weapon', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  const t0 = w.time;
  ok(swapWeapon(w, 'axe'));
  eq(w.player.weapon, 'whip', 'still whip during startup');
  const ev = run(w, 0.6, {});
  const swap = ev.find((x) => x.type === 'weaponSwap');
  ok(swap, 'swap happens');
  ok(swap.time - t0 >= 0.22, 'not before recovery');
  eq(swings(ev).length, 0, 'no move of its own');
  const w2 = createWorld({ seed: 1, scenario: 'empty' });
  startMove(w2, 'L1');
  swapWeapon(w2, 'axe');
  const at = run(w2, 0.24, {}).some((x) => x.type === 'weaponSwap') ? 0 : 0.1;
  run(w2, at, {});
  eq(w2.player.weapon, 'axe', 'swapped');
  eq(w2.player.state, 'free', 'free at once');
  const next = swings(run(w2, 0.1, { held: { light: true }, pressed: { light: true } }));
  eq(next[0].move, 'L2', 'the second hit of the string');
  eq(next[0].weapon, 'axe');
});

test('a swap during recovery cancels it, and the next hit starts faster than usual', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(startMove(w, 'L1'));
  run(w, 0.3, {});
  eq(w.player.attack.phase, 'recovery');
  ok(swapWeapon(w, 'axe'));
  eq(w.player.attack, null, 'no recovery left');
  eq(w.player.weapon, 'axe');
  run(w, 0.02, { held: { light: true }, pressed: { light: true } });
  eq(w.player.attack.def.clip, 'axe_L2');
  near(w.player.attack.startup, WEAPONS.axe.moves.L2.startup * MOVES.carryStartup, 1e-6, 'start-up');
});

test('a swap while free only changes the weapon', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(swapWeapon(w, 'axe'));
  eq(w.player.weapon, 'axe');
  eq(w.player.state, 'free');
  ok(!w.events.some((x) => x.type === 'swing'), 'no swap move');
});

test('damage pushes the enemy away from its source and launches it when lift is high', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  damageEnemy(w, e, { amount: 10, knock: 5, lift: 6, from: v(0, 0, 0) });
  near(e.vel.z, -5, 0.001, 'knock away from her');
  near(e.vel.y, 6, 0.001, 'lift');
  eq(e.state, 'launched');
});

test('damage without lift flinches the enemy', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w);
  damageEnemy(w, e, { amount: 10, from: v(0, 0, 0) });
  eq(e.state, 'flinch');
  eq(e.hp, 90);
});

test('lethal damage kills the enemy, emits enemyDied, and counts a kill', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w);
  const ev = [];
  damageEnemy(w, e, { amount: 150 });
  ev.push(...w.events);
  eq(e.state, 'dead');
  eq(e.hp, 0);
  eq(w.stats.kills, 1);
  const d = ev.find((x) => x.type === 'enemyDied');
  eq(d.abused, false);
});

test('an enemy at 20 percent health breaks: it reels confused for abuse.reel, and a normal hit still kills it without rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w);
  damageEnemy(w, e, { amount: 80 });
  eq(e.broken, true);
  eq(e.state, 'flinch', 'the hit flinches it; no broken state any more');
  near(e.confusedUntil, w.time + TUNING.abuse.reel, 1e-9, 'confused for the reel');
  eq(w.events.filter((x) => x.type === 'enemyBroken').length, 1, 'enemyBroken event, once');
  damageEnemy(w, e, { amount: 20 });
  eq(e.state, 'dead');
  eq(w.player.rage, 0, 'a normal kill gives no rage');
});

test('a second hit on a broken enemy does not restart its reel or break it again', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { hp: 5000, maxHp: 5000 });
  damageEnemy(w, e, { amount: 4500 });
  const first = e.confusedUntil;
  w.time += 2;
  damageEnemy(w, e, { amount: 100 });
  eq(e.confusedUntil, first, 'the 5 s is not restarted');
  eq(w.events.filter((x) => x.type === 'enemyBroken').length, 1, 'one break');
});

test('damage at no Rage and at full Rage is the move x base x power, and four times that', () => {
  const dealt = (rage) => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.rage = rage;
    const e = foe(w, { pos: v(0, 0, -3), hp: 5000, maxHp: 5000 });
    run(w, 0.4, { pressed: { light: true } });
    return 5000 - e.hp;
  };
  const table = WEAPONS.whip.moves.L1.damage * pw('whip');
  near(dealt(0), table, 1e-9, 'no Rage: table x base x power');
  near(dealt(100), table * TUNING.rage.damageMax, 1e-9, 'full Rage: four times that');
});

test('a shield takes frontal hits instead of health, and a heavy costs two shield hits', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { shield: 6 });
  const dealt = damageEnemy(w, e, { amount: 8, from: v(0, 0, 0) });
  eq(dealt, 0);
  eq(e.shield, 5);
  eq(e.hp, 100);
  damageEnemy(w, e, { amount: 8, from: v(0, 0, 0), kind: 'heavy', heavy: true });
  eq(e.shield, 3);
  eq(e.hp, 100);
});

test('a shield does not stop hits from behind, nor counter hits', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { shield: 6 });
  damageEnemy(w, e, { amount: 8, from: v(0, 0, -6) });
  eq(e.hp, 92, 'from behind');
  damageEnemy(w, e, { amount: 8, from: v(0, 0, 0), kind: 'counter' });
  eq(e.hp, 84, 'counter ignores the shield');
  eq(e.shield, 6);
});

test('a hit on her takes health and starts the hurt state with a short invulnerability', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const hp = w.player.hp;
  eq(hurtPlayer(w, { amount: 10, from: v(0, 0, -3) }), 'hit');
  eq(w.player.hp, hp - 10);
  eq(w.player.state, 'hurt');
  ok(w.player.invuln > 0, 'invulnerable for a moment');
  eq(hurtPlayer(w, { amount: 10, from: v(0, 0, -3) }), 'immune');
  eq(w.player.hp, hp - 10);
});

test('god mode, invincibility and the abuse state all make her immune', () => {
  const god = createWorld({ seed: 1, scenario: 'empty' });
  god.debug.god = true;
  eq(hurtPlayer(god, { amount: 10, from: v(0, 0, -3) }), 'immune');
  const inv = createWorld({ seed: 1, scenario: 'empty' });
  inv.player.invincible = true;
  eq(hurtPlayer(inv, { amount: 10, from: v(0, 0, -3) }), 'immune');
  eq(inv.player.hp, inv.player.maxHp);
  const abuse = createWorld({ seed: 1, scenario: 'empty' });
  abuse.player.state = 'abuse';
  eq(hurtPlayer(abuse, { amount: 10, from: v(0, 0, -3) }), 'immune');
  eq(abuse.player.hp, abuse.player.maxHp);
});

test('lethal damage on her sets the dead state and emits playerDied', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 5;
  const verdict = hurtPlayer(w, { amount: 10, from: v(0, 0, -3) });
  eq(verdict, 'hit');
  eq(w.player.state, 'dead');
  ok(w.events.some((x) => x.type === 'playerDied'), 'playerDied event');
  eq(hurtPlayer(w, { amount: 10, from: v(0, 0, -3) }), 'immune', 'dead takes nothing more');
});

test('damage she deals is scaled by Rage, and doubled inside a counter window', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const P = pw(w.player.weapon);
  near(playerDamageFactor(w), P, 1e-9, 'the weapon base and power alone');
  w.player.rage = 100;
  near(playerDamageFactor(w), P * TUNING.rage.damageMax, 1e-9, 'full Rage');
  w.player.rage = 0;
  w.player.counter = 1;
  near(playerDamageFactor(w), P * TUNING.avenge.counterFactor, 1e-9, 'counter window');
});

test('dealing damage charges anthem, and anthemFull fires once when it reaches 100', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { hp: 5000, maxHp: 5000 });
  damageEnemy(w, e, { amount: 750 });
  near(w.player.anthem, 50, 0.001, 'half of 1500');
  damageEnemy(w, e, { amount: 750 });
  near(w.player.anthem, 100, 0.001, 'full');
  w.events.length = 0;
  damageEnemy(w, e, { amount: 10 });
  eq(w.events.filter((x) => x.type === 'anthemFull').length, 0, 'fires once only');
  eq(w.player.anthem, 100, 'anthem stays at 100');
});

test('the whip pull drops the enemy 1.5 m in front of her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -6) });
  ok(startMove(w, 'H1'));
  run(w, 0.6, {});
  near(e.pos.z, -1.5, 0.01, 'pulled in');
  near(e.pos.x, 0, 0.01);
});

test('a thrown enemy knocks down the enemy it flies into, once, with no damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  // No move throws any more. A thrown enemy is set up by hand: a launched enemy with the throw flags.
  const e = foe(w, { pos: v(0, 0, -3) });
  const other = foe(w, { pos: v(0, 0, -3.6) });
  e.state = 'launched'; e.thrownUntil = w.time + 1; e.thrownHits = []; e.throwKnock = 6;
  e.vel = v(0, 0, -4);
  const knocks = (ev) => ev.filter((x) => x.type === 'hit' && x.enemyId === other.id).length;
  const first = knocks(run(w, 0.1, {}));
  eq(other.hp, 100, 'no damage from a throw');
  eq(other.state, 'launched', 'knocked down');
  eq(first, 1, 'counted once');
  other.state = 'idle';
  eq(knocks(run(w, 0.3, {})), 0, 'and never again');
  eq(other.state === 'launched' ? 1 : 0, 0, 'not knocked again');
  eq(other.hp, 100, 'and no damage');
});

test('a heavy press starts H1 and one enemy in front takes its damage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, 0.02, { pressed: { heavy: true } });
  ok(w.player.attack, 'attack running');
  eq(w.player.attack.key, 'H1');
  run(w, 0.6, {});
  near(e.hp, 100 - 10 * pw('whip'), 1e-9, 'H1 deals 10 times the whip base and power');
});

test('the attack damage scales with the Rage factor', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 100;
  const e = foe(w, { pos: v(0, 0, -3) });
  run(w, 0.4, { pressed: { light: true } });
  near(e.hp, 100 - 8 * pw('whip') * TUNING.rage.damageMax, 1e-9, 'L1 at full Rage');
});

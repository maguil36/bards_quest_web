// Rage: scaling, idle drain, invincibility, antagonize, heal and the encounter rule.
import { test, eq, ok, near, run, withKit } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { rageFactor, rageSpeed, addRage, spendRage, inEncounter } from '../sim/rage.js';
import { attackSpeed, swapSpeed, playerDamageFactor, damageEnemy, hurtPlayer, startMove } from '../sim/combat.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS, WEAPON_ORDER } from '../data/weapons.js';
import { startMotif } from '../sim/motifs/index.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';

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

test('rage scales damage, attack speed and swap speed linearly', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  near(rageFactor(w.player, TUNING.rage.damageMax), 1 + (TUNING.rage.damageMax - 1) / 2, 1e-9, 'damage at half Rage');
  near(attackSpeed(w), 1 + (TUNING.rage.attackSpeedMax - 1) / 2, 1e-9, 'attack speed at half Rage');
  w.player.rage = 100;
  near(swapSpeed(w), 2, 1e-9, 'swap speed at full Rage');
  w.player.rage = 0;
  near(attackSpeed(w), 1, 1e-9, 'no Rage, no scaling');
});

test('at full Rage the RPG gets no damage or attack speed from it; every other weapon rises by damageMax and attackSpeedMax', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  for (const id of WEAPON_ORDER.filter((x) => WEAPONS[x])) {
    w.player.weapon = id;
    w.player.rage = 0;
    const d0 = playerDamageFactor(w), s0 = attackSpeed(w);
    w.player.rage = TUNING.rage.max;
    const d1 = playerDamageFactor(w), s1 = attackSpeed(w);
    if (id === 'rpg') {
      eq(d1, d0, 'rpg damage unchanged by Rage');
      eq(s1, s0, 'rpg attack speed unchanged by Rage');
    } else {
      near(d1 / d0, TUNING.rage.damageMax, 1e-9, `${id} damage ratio`);
      near(s1 / s0, TUNING.rage.attackSpeedMax, 1e-9, `${id} attack speed ratio`);
    }
  }
});

test('idle drain starts after rage.idleBefore seconds without hitting an enemy, at idleDrain a second', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  run(w, TUNING.rage.idleBefore - 0.5, {});
  near(w.player.rage, 50, 0.05, 'nothing drained yet');
  run(w, TUNING.rage.idleBefore - w.player.idleTime + 0.5, {});   // up to the start, then a little
  const at = w.player.rage;
  run(w, 2, {});
  near(w.player.rage, at - 2 * TUNING.rage.idleDrain, 0.1, 'two seconds of drain');
  eq(w.player.rageFading, true, 'the HUD is told the bar is fading');
});

test('addRage clamps at 100 and emits rageFull once', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 90;
  addRage(w, 20);
  eq(w.player.rage, 100);
  eq(w.events.filter((x) => x.type === 'rageFull').length, 1);
  addRage(w, 12);
  eq(w.player.rage, 100);
  eq(w.events.filter((x) => x.type === 'rageFull').length, 1, 'not again');
});

test('spendRage refuses when there is not enough, and takes it when there is', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 10;
  eq(spendRage(w, 20), false);
  eq(w.player.rage, 10);
  eq(spendRage(w, 5), true);
  eq(w.player.rage, 5);
});

test('invincibility turns on, drains TUNING.rage.invincibleDrain a second, and turns off at zero', () => withKit('invincible', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 30;
  const ev = run(w, 1, { pressed: { invincible: true } });
  eq(w.player.invincible, true, 'on after a second');
  near(30 - w.player.rage, TUNING.rage.invincibleDrain, 0.5, 'drain in one second');
  const rest = run(w, 10, {});
  const off = [...ev, ...rest].find((x) => x.type === 'invincible' && x.on === false);
  ok(off, 'turned off');
  eq(w.player.rage, 0);
  eq(w.player.invincible, false);
}));

test('invincibility cannot turn on with no Rage', () => withKit('invincible', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, false);
}));

test('pressing invincibility again turns it off', () => withKit('invincible', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 60;
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, true);
  run(w, 0.02, { pressed: { invincible: true } });
  eq(w.player.invincible, false);
}));

const taunt = (w, s = 2) => run(w, s, (i) => (i === 0 ? { pressed: { antagonize: true } } : {}));

test('antagonize targets the locked enemy over the nearest one', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const near1 = foe(w, { pos: v(0, 0, -2) });
  const locked = foe(w, { pos: v(0, 0, -5) });
  w.player.lockId = locked.id;
  taunt(w);
  eq(locked.antagonized, true);
  eq(near1.antagonized, false);
});

test('antagonize takes the nearest enemy in range and ignores ones out of range', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const far = foe(w, { pos: v(0, 0, -30) });
  taunt(w);
  eq(far.antagonized, false, 'beyond 25 m');
  const close = foe(w, { pos: v(0, 0, -10) });
  taunt(w);
  eq(close.antagonized, true);
});

test('heal between waves turns Rage into health: 100 Rage restores half of max over 2 seconds', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 1;
  w.player.rage = 100;
  run(w, 1, { held: { heal: true } });
  near(w.player.hp, 1 + w.player.maxHp / 4, 0.2, 'hp after 1 s (half of the 2 s heal)');
  near(w.player.rage, 50, 0.2, 'rage after 1 s');
  run(w, 1, { held: { heal: true } });
  near(w.player.hp, 1 + w.player.maxHp / 2, 0.5, 'half of max healed after 2 s');
});

test('heal stops at full health and never wastes Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = w.player.maxHp - 1;
  w.player.rage = 100;
  run(w, 2, { held: { heal: true } });
  eq(w.player.hp, w.player.maxHp);
  const perRage = TUNING.rage.healPerRage / 100 * w.player.maxHp;   // health a point of Rage gives
  near(w.player.rage, 100 - 1 / perRage, 0.05, 'only the Rage needed was spent');
});

test('heal does nothing with no Rage, or at full health', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
  const full = createWorld({ seed: 1, scenario: 'empty' });
  full.player.rage = 100;
  run(full, 1, { held: { heal: true } });
  eq(full.player.rage, 100);
});

test('heal is blocked while an enemy is alive', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  w.player.rage = 100;
  foe(w, { pos: v(0, 0, -20) });
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
  eq(w.player.rage, 100);
});

test('heal is blocked while a wave is active', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  w.player.rage = 100;
  w.wave = { n: 1, active: true, queue: ['pawn'], breakTime: 0, restartIn: 0, spawnTimer: 99, won: false };
  run(w, 1, { held: { heal: true } });
  eq(w.player.hp, 50);
});

test('an encounter is any living enemy or an active wave', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  eq(inEncounter(w), false, 'empty arena');
  const e = foe(w);
  eq(inEncounter(w), true, 'living enemy');
  e.state = 'dead';
  eq(inEncounter(w), false, 'only the dead');
  w.wave = { n: 1, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  eq(inEncounter(w), true, 'wave on');
});

// ---------- calm enemies and the fade ----------

test('a calm enemy gives calm of any Rage gain, an enraged one all of it, and no enemy means all of it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  addRage(w, 8, foe(w));
  near(w.player.rage, 8 * TUNING.rage.calm, 1e-9, 'calm');
  w.player.rage = 0;
  addRage(w, 8, foe(w, { antagonized: true }));
  near(w.player.rage, 8, 1e-9, 'enraged');
  w.player.rage = 0;
  addRage(w, 8);
  near(w.player.rage, 8, 1e-9, 'no enemy');
});

// She swings at the air once a second, and hits nothing.
const swingAir = (j) => (j % 60 === 0 ? { pressed: { light: true } } : {});

test('Rage fades only after rage.idleBefore s without hitting an enemy: a swing at air and a hit on her do not reset it', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  const script = (j) => { if (j === 120 || j === 300) hurtPlayer(w, { amount: 1, from: v(0, 0, -3) }); return swingAir(j); };
  run(w, TUNING.rage.idleBefore - 0.5, script);
  eq(w.player.rageFading, false, 'not fading yet');
  near(w.player.rage, 50, 1e-9, 'nothing taken yet');
  run(w, 1, script);
  eq(w.player.rageFading, true, 'fading now');
  ok(w.player.rage < 50, `Rage taken: ${w.player.rage}`);
});

test('a blow a shield takes keeps the bar up; a confused swing does not', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  run(w, TUNING.rage.idleBefore - 1, {});
  const shielded = foe(w, { shield: 6, pos: v(0, 0, -3) });
  damageEnemy(w, shielded, { amount: 8, from: v(0, 0, 0) });
  eq(w.player.idleTime, 0, 'a shield takes the blow, and the bar stays up');
  run(w, 5, {});
  const neighbour = foe(w, { pos: v(0, 0, -3) });
  damageEnemy(w, neighbour, { amount: 5, kind: 'confused', canKill: false, from: v(0, 0, 0) });
  ok(w.player.idleTime > 4.9, `a confused swing does not reset it: ${w.player.idleTime}`);
});

test('a confused swing does not charge Anthem, count as damage, or count towards a running motif', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.anthem = 100;
  w.player.rage = FRAYMOTIFS['raucous-ritardando'].rage;   // what it needs to start
  ok(startMotif(w, 'raucous-ritardando'), 'a motif runs');
  const e = foe(w, { hp: 1000, maxHp: 1000, pos: v(0, 0, -3) });
  const progress = w.motif.progress, damage = w.stats.damage, anthem = w.player.anthem;
  damageEnemy(w, e, { amount: 20, kind: 'confused', canKill: false, from: v(0, 0, 0) });
  ok(e.hp < 1000, 'the neighbour still takes the hit');
  eq(w.motif.progress, progress, 'no motif progress');
  eq(w.stats.damage, damage, 'not in the stats');
  eq(w.player.anthem, anthem, 'no Anthem');
});

test('rageFading is true exactly while the idle drain takes Rage away', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  run(w, TUNING.rage.idleBefore - 0.5, {});
  eq(w.player.rageFading, false, 'before the fade');
  run(w, 1, {});
  eq(w.player.rageFading, true, 'during the fade');
  damageEnemy(w, foe(w, { hp: 1000, maxHp: 1000, pos: v(0, 0, -3) }), { amount: 1, from: v(0, 0, 0) });
  run(w, 1 / 60, {});
  eq(w.player.rageFading, false, 'a hit ends it');
  w.player.rage = 0;
  run(w, TUNING.rage.idleBefore, {});
  eq(w.player.rageFading, false, 'and with no Rage there is nothing to take');
});

test('a real axe L1 swing is 1.25 times as fast at 50 Rage and 1.5 times at 100', () => {
  const startup = (rage) => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = 'axe'; w.player.rage = rage;
    startMove(w, 'L1', 'axe');
    return w.player.attack.startup;
  };
  const base = startup(0);
  near(base / startup(50), 1.25, 0.01, 'half Rage');
  near(base / startup(100), 1.5, 0.01, 'full Rage');
});

// ---------- Rage Mode (Discordant Crescendo's ending: sim/rage.js, data/fraymotifs.js) ----------

const RAGE_MODE = FRAYMOTIFS['discordant-crescendo'];
// Rage Mode on, with the Rage given.
function rageMode(rage = TUNING.rage.max) {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = rage;
  w.player.rageMode = true;
  return w;
}

test('in Rage Mode spending Rage costs nothing', () => {
  const w = rageMode(10);
  eq(spendRage(w, 30), true, 'spend allowed');
  eq(w.player.rage, 10, 'no Rage taken');
});

test('in Rage Mode the idle drain does not run, so Rage stays full and is not fading', () => {
  const w = rageMode();
  run(w, TUNING.rage.idleBefore + 2, {});
  eq(w.player.rage, TUNING.rage.max, 'still full');
  eq(w.player.rageFading, false, 'not fading');
});

test('in Rage Mode invincibility costs no Rage', () => withKit('invincible', () => {
  const w = rageMode();
  const ev = run(w, 2, { pressed: { invincible: true } });
  eq(w.player.invincible, true, 'invincible on');
  ok(ev.some((x) => x.type === 'invincible' && x.on === true), 'turned on');
  eq(w.player.rage, TUNING.rage.max, 'no drain');
}));

test('in Rage Mode the speed Rage adds is doubled', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  const normal = rageSpeed(w.player, TUNING.rage.attackSpeedMax);
  w.player.rageMode = true;
  const doubled = rageSpeed(w.player, TUNING.rage.attackSpeedMax);
  near(doubled - 1, (normal - 1) * RAGE_MODE.rageSpeed, 1e-9, 'the added speed');
});

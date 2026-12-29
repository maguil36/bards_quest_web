// Checks across modules that one module's own suite cannot see.
import { test, heldTest, eq, ok, near, run } from './kit.mjs';
import { TUNING } from '../data/tuning.js';
import { createWorld } from '../sim/world.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { hurtPlayer } from '../sim/combat.js';
import { WEAPONS } from '../data/weapons.js';

heldTest('a parried shot flies back and hurts the shooter', () => {
  const w = createWorld({ scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'pawn', { x: 0, y: 0, z: -8 });
  run(w, 0.05, { held: { avenge: true } });
  spawnProjectile(w, { owner: e.id, pos: { x: 0, y: 0.9, z: -2 }, vel: { x: 0, y: 0, z: -(-20) }, damage: 8 });
  const ev = run(w, 1, { held: { avenge: true } });
  ok(ev.some((x) => x.type === 'parry'), 'no parry');
  eq(w.player.hp, w.player.maxHp);
  ok(e.hp < 100, 'the shooter took no damage');
});
test('the first waveStart reaches the listeners', () => ok(run(createWorld({ scenario: 'demo' }), 0.1).some((e) => e.type === 'waveStart')));
test('a wave-n scene does not run on into the next wave', () => {
  const w = createWorld({ scenario: 'wave-1' });
  run(w, 12, () => { for (const e of w.enemies) e.hp = 0; return {}; });
  eq(w.wave.n, 1);
});
test('hurt protection lasts as long as the tuning says', () => {
  const w = createWorld({ scenario: 'empty' });
  hurtPlayer(w, { amount: 1, from: { x: 0, y: 0, z: -1 } });
  run(w, 0.45);
  ok(w.player.invuln > 0.02, `invuln ${w.player.invuln}`);
});
test('healing sends a few events, not one per step', () => {
  const w = createWorld({ scenario: 'empty' });
  w.player.hp = 10; w.player.rage = 100;
  const n = run(w, 3, { held: { heal: true } }).filter((e) => e.type === 'heal').length;
  // 100 Rage heals healPerRage (a percent of max health) a point: half of max, as the rule in data/tuning.js.
  const healed = w.player.hp - 10;
  near(w.player.hp, 10 + TUNING.rage.healPerRage / 100 * w.player.maxHp * TUNING.rage.max, 1);
  ok(n >= 2 && n <= healed / 10 + 1, `${n} heal events for ${healed} health: one per 10`);
});
test('the whip drags an enemy in over several steps', () => {
  const w = createWorld({ scenario: 'empty' });
  w.debug.freezeAI = true;
  const e = spawnEnemy(w, 'pawn', { x: 0, y: 0, z: -6 });
  let last = 6, biggest = 0;
  run(w, 1.2, (i) => { const d = Math.abs(e.pos.z); biggest = Math.max(biggest, Math.abs(d - last)); last = d; return { pressed: i === 0 ? { heavy: true } : {} }; });
  ok(Math.abs(e.pos.z) < 2.2, `ended at ${e.pos.z}`); ok(biggest < 1.5, `jumped ${biggest} m`);
});
test('an air combo keeps a launched pawn up', () => {
  const w = createWorld({ scenario: 'empty' });
  w.debug.freezeAI = true;
  w.player.weapon = 'axe';
  const e = spawnEnemy(w, 'pawn', { x: 0, y: 0, z: -2 }); e.hp = e.maxHp = 1000;
  let airborne = 0;
  run(w, 2.6, (i) => { if (e.pos.y > 0.3) airborne++; return i === 0 ? { move: { x: 0, y: -1 }, pressed: { heavy: true } } : i === 30 ? { pressed: { jump: true } } : i > 34 && i % 14 === 0 ? { pressed: { light: true } } : {}; });
  ok(airborne > 60, `airborne for ${airborne} steps`);   // without the follow-up cuts it is about 45
});
test('every scene survives ten seconds of button mashing', () => {
  const buttons = ['light', 'heavy', 'jump', 'ninja', 'avenge', 'abuse', 'antagonize', 'weapon1', 'weapon7', 'weaponNext', 'invincible', 'lock', 'heal'];
  for (const name of Object.keys(SCENARIOS)) {
    const w = createWorld({ scenario: name, seed: 3 });
    if (!WEAPONS[w.player.weapon]) continue; // that weapon is not built yet
    run(w, 10, (i) => { const b = buttons[(i * 7 + (i >> 3)) % buttons.length]; return { move: { x: Math.sin(i / 30), y: Math.cos(i / 47) }, pressed: { [b]: true }, held: { [b]: true } }; });
    for (const a of [w.player, ...w.enemies]) for (const k of ['pos', 'vel', 'facing', 'up']) for (const c of 'xyz') ok(Number.isFinite(a[k][c]), `${name}: ${a.kind}.${k}.${c}`);
  }
});
test('an Abuse press works in the middle of a combo', () => {
  const w = createWorld({ scenario: 'abuse-axe-1' });
  w.debug.freezeAI = true;
  w.enemies[0].hp = w.enemies[0].maxHp = 5000; w.enemies[0].hp = 900;
  const ev = run(w, 1.2, (i) => ({ pressed: i === 0 ? { light: true } : i === 22 ? { abuse: true } : {} }));
  ok(ev.some((e) => e.type === 'abuseStart'));
});
test('a wave of pawns panics when she starts killing', () => {
  let scared = 0, rallied = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const w = createWorld({ scenario: 'wave-3', seed });
    w.debug.god = true; w.player.weapon = 'axe';
    const ev = run(w, 40, (i) => { const t = w.enemies.find((e) => e.state !== 'dead'); const d = t ? { x: t.pos.x - w.player.pos.x, y: 0, z: t.pos.z - w.player.pos.z } : { x: 0, y: 0, z: -1 }; const near = Math.hypot(d.x, d.z) < 3; return { look: d, move: { x: 0, y: near ? 0 : 1 }, pressed: near && i % 20 === 0 ? { light: true } : near && i % 20 === 10 ? { abuse: true } : {} }; });
    scared += ev.filter((e) => e.type === 'scared').length; rallied += ev.filter((e) => e.type === 'rally').length;
  }
  console.log(`     panics ${scared}, rallies ${rallied} over 5 fights`);
  ok(scared >= 10, `only ${scared} panics`); ok(rallied >= 3, `only ${rallied} rallies`);
});

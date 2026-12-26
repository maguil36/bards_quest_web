// Fraymotifs: the shared flow (start, Extend, countdown, ending, finish) and Tempest Tonic.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, damageEnemy } from '../sim/combat.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { MOTIFS, startMotif, updateMotifs, abortMotif, endMotif } from '../sim/motifs/index.js';
import { WAVES } from '../data/waves.js';
import { motifView } from '../ui/hud.js';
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
// One step with these buttons pressed.
const tap = (w, pressed) => run(w, DT, { pressed });
const count = (events, type) => events.filter((e) => e.type === type).length;
const motifWorld = (seed = 1, scenario = 'empty') => createWorld({ seed, scenario });
// A world with Tempest Tonic running from a full Anthem.
function tempest(seed = 1, scenario = 'empty') {
  const w = motifWorld(seed, scenario);
  w.player.anthem = 100;
  const started = startMotif(w, 'tempest-tonic');
  ok(started, 'tempest starts');
  return w;
}

// ---------- start rules ----------

test('motif2 starts Tempest Tonic from a full Anthem, spends the Anthem and emits motifStart', () => {
  const w = motifWorld();
  w.player.anthem = 100;
  const events = tap(w, { motif2: true });
  eq(w.motif.id, 'tempest-tonic');
  eq(w.player.anthem, 0, 'anthem spent');
  eq(count(events, 'motifStart'), 1);
  eq(events.find((e) => e.type === 'motifStart').id, 'tempest-tonic');
});

test('a motif does not start below a full Anthem', () => {
  const w = motifWorld();
  w.player.anthem = 99.9;
  tap(w, { motif2: true });
  eq(w.motif, null);
  near(w.player.anthem, 99.9, 1e-9, 'anthem kept');
});

test('an unbuilt motif does nothing and keeps the Anthem', () => {
  // Every motif is built now, so take one out of the registry for this test and put it back after.
  const ids = Object.keys(FRAYMOTIFS);
  const i = 0;
  const unbuilt = ids[i];
  const saved = MOTIFS[unbuilt];
  delete MOTIFS[unbuilt];
  try {
    const w = motifWorld();
    w.player.anthem = 100;
    const events = tap(w, { [`motif${i + 1}`]: true });
    eq(w.motif, null, `${unbuilt} is not built`);
    eq(w.player.anthem, 100, 'anthem kept');
    eq(count(events, 'motifStart'), 0);
    eq(startMotif(w, unbuilt), false, 'direct start refused too');
    eq(startMotif(w, 'no-such-motif'), false, 'unknown id refused');
    eq(w.player.anthem, 100);
  } finally {
    MOTIFS[unbuilt] = saved;
  }
});

test('a second motif cannot start while one runs', () => {
  const w = tempest();
  eq(startMotif(w, 'tempest-tonic'), false);
  w.player.anthem = 100;
  eq(startMotif(w, 'tempest-tonic'), false, 'still refused with a full Anthem');
  eq(w.player.anthem, 100, 'anthem kept');
});

test('a dead player cannot start a motif', () => {
  const w = motifWorld();
  w.player.anthem = 100;
  w.player.state = 'dead';
  eq(startMotif(w, 'tempest-tonic'), false);
  eq(w.motif, null);
});

test('Anthem does not charge while the motif runs, but charges again after it ends', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -2) });
  damageEnemy(w, e, { amount: 60, from: w.player.pos });
  eq(w.player.anthem, 0, 'no charge during the motif');
  run(w, 31);
  eq(w.motif, null, 'expired');
  damageEnemy(w, foe(w, { pos: v(0, 0, -2) }), { amount: 60, from: w.player.pos });
  ok(w.player.anthem > 0, 'charges once the motif is over');
});

test('the track length sets the countdown; without one it is 30 s', () => {
  const plain = motifWorld();
  plain.player.anthem = 100;
  startMotif(plain, 'tempest-tonic');
  eq(plain.motif.duration, 30, 'default');
  const track = createWorld({ seed: 1, scenario: 'empty', motifDurations: { 'tempest-tonic': 45 } });
  track.player.anthem = 100;
  startMotif(track, 'tempest-tonic');
  eq(track.motif.duration, 45, 'track length');
});

// ---------- countdown and Extend ----------

test('the countdown runs out with no ending: motifEnd with success false', () => {
  const w = tempest();
  const events = run(w, 30.1);
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
  const end = events.find((e) => e.type === 'motifEnd');
  eq(end.success, false, 'success');
  eq(end.id, 'tempest-tonic');
});

test('Extend costs 25 Rage and adds 5 s to the countdown', () => {
  const w = tempest();
  w.player.rage = 100;
  const events = tap(w, { extend: true });
  near(w.player.rage, 75, 1e-9, 'rage spent');
  near(w.motif.duration, 35, 1e-9, 'countdown +5');
  eq(events.find((e) => e.type === 'motifExtend').seconds, 5);
});

test('Extend with too little Rage does nothing', () => {
  const w = tempest();
  w.player.rage = 10;
  const events = tap(w, { extend: true });
  eq(w.player.rage, 10, 'rage kept');
  eq(w.motif.duration, 30, 'countdown kept');
  eq(count(events, 'motifExtend'), 0);
});

test('Extend with no motif running does nothing and spends nothing', () => {
  const w = motifWorld();
  w.player.rage = 100;
  tap(w, { extend: true });
  eq(w.player.rage, 100);
  eq(w.motif, null);
});

// ---------- arming and the last window ----------

test('the motif arms only in the last 5 s, and motifArmed fires once', () => {
  const w = tempest();
  const early = run(w, 24);
  eq(w.motif.armed, false, 'not armed with 6 s left');
  eq(count(early, 'motifArmed'), 0);
  const late = run(w, 2);
  eq(w.motif.armed, true, 'armed with 4 s left');
  eq(count(late, 'motifArmed'), 1);
  eq(count(run(w, 0.5), 'motifArmed'), 0, 'no second event while armed');
});

test('Extend pushes the window back: arming is taken away, and comes back at the new last 5 s', () => {
  const w = tempest();
  run(w, 26);
  ok(w.motif.armed, 'armed at 4 s left');
  w.player.rage = 100;
  tap(w, { extend: true });
  eq(w.motif.armed, false, 'un-armed: 9 s left');
  const again = run(w, 5);
  eq(w.motif.armed, true, 'armed again');
  eq(count(again, 'motifArmed'), 1, 'armed again once');
});

test('a perfect dodge before the window gives a counter but no ending', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  eq(w.player.state, 'dodge');
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'dodged');
  eq(w.motif.ending, false, 'no ending');
  eq(w.enemyTimeScale, 1);
  ok(w.player.counter > 0, 'counter window open');
  eq(w.events.find((x) => x.type === 'dodge').perfect, true, 'perfect');
});

// ---------- the ending ----------

test('a perfect dodge while armed starts the ending: 10 s, enemies at 0.2 speed', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  eq(hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id }), 'dodged');
  ok(w.motif.ending, 'ending began');
  near(w.motif.endingTime, 10, 1e-9, 'ending time');
  eq(w.motif.progress, 1, 'progress full');
  near(w.enemyTimeScale, 0.2, 1e-9, 'enemies slowed');
  eq(w.timeScale, 1, 'time for her is not slowed');
});

test('in the ending, enemies move at 0.2 speed and she keeps full speed', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  run(w, 0.5);
  // A projectile flying slowly along -z, away from her, is a clean measure of enemy time.
  spawnProjectile(w, { owner: 2, pos: v(0, 5, 30), vel: v(0, 0, -2), radius: 0.3, damage: 0, life: 10 });
  const shot = w.projectiles[w.projectiles.length - 1];
  const z0 = shot.pos.z;
  run(w, 1);
  near(z0 - shot.pos.z, 0.4, 0.02, 'shot moved at 0.2 speed');
});

test('the ending lasts 10 s and then the motif ends with success true', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  eq(run(w, 9.9).filter((x) => x.type === 'motifEnd').length, 0, 'still going at 9.9 s');
  ok(w.motif && w.motif.ending, 'still in the ending');
  const events = run(w, 0.3);
  eq(w.motif, null, 'ended');
  eq(w.enemyTimeScale, 1, 'enemies back to normal');
  eq(events.find((x) => x.type === 'motifEnd').success, true, 'success');
});

test('Extend in the ending adds 3 s to the ending', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  w.player.rage = 100;
  const events = tap(w, { extend: true });
  near(w.motif.endingTime, 13 - DT, 0.02, 'ending +3 s');
  eq(events.find((x) => x.type === 'motifExtend').seconds, 3);
});

test('dodging keeps working in the ending, and a perfect dodge there does not restart it', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  run(w, 0.5);
  tap(w, { avenge: true });
  eq(w.player.state, 'dodge', 'dodge in the ending');
  near(w.motif.endingTime, 10 - 0.5 - DT, 0.02, 'the ending was not restarted');
});

// ---------- dodge rules ----------

test('a second hit during the same dodge is not a second perfect', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  const dodges = w.events.filter((x) => x.type === 'dodge');
  eq(dodges.length, 2, 'two dodges reported');
  eq(dodges[0].perfect, true, 'first is perfect');
  eq(dodges[1].perfect, false, 'second is not');
});

test('a dodge has a 0.15 s recovery before the next one can start', () => {
  const w = tempest();
  tap(w, { avenge: true });
  run(w, 0.36);
  eq(w.player.state, 'free', 'the dodge is over');
  tap(w, { avenge: true });
  eq(w.player.state, 'free', 'no new dodge during the recovery');
  run(w, 0.2);
  tap(w, { avenge: true });
  eq(w.player.state, 'dodge', 'a new dodge after the recovery');
});

test('counter damage counts only inside the counter window', () => {
  const w = tempest();
  w.player.counter = 1;
  const e = foe(w);
  damageEnemy(w, e, { amount: 40, from: w.player.pos });
  eq(w.motif.data.counterDamage, 40, 'counted in the counter window');
  eq(w.events.filter((x) => x.type === 'motifCounter').length, 1);
  w.player.counter = 0;
  damageEnemy(w, e, { amount: 40, from: w.player.pos });
  eq(w.motif.data.counterDamage, 40, 'not counted outside it');
});

// ---------- every way of ending ----------

test('enemyTimeScale is 1 after a death during the ending', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  eq(w.enemyTimeScale, 0.2);
  w.player.invincible = false;
  w.player.hp = 1;
  w.player.state = 'free';
  hurtPlayer(w, { amount: 50, from: v(0, 0, -3) });
  eq(w.player.state, 'dead');
  eq(w.motif, null, 'motif gone at once');
  eq(w.enemyTimeScale, 1, 'time back to normal');
});

test('enemyTimeScale is 1 after a win during the ending', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  w.enemies.length = 0;
  w.wave = { n: WAVES.length, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  run(w, 0.1);
  ok(w.wave.won, 'won');
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
});

test('enemyTimeScale is 1 after a restart in the middle of the ending', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  abortMotif(w);
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
  eq(createWorld({ seed: 1, scenario: 'empty' }).enemyTimeScale, 1, 'a fresh world too');
});

test('finish runs exactly once, however many times the end is asked for', () => {
  const mod = MOTIFS['tempest-tonic'];
  const original = mod.finish;
  let runs = 0;
  mod.finish = (world, m) => { runs++; original(world, m); };
  try {
    const w = tempest();
    endMotif(w, false);
    endMotif(w, false);
    abortMotif(w);
    updateMotifs(w, { pressed: {}, held: {}, move: { x: 0, y: 0 } }, DT);
    eq(runs, 1, 'finish count');
  } finally {
    mod.finish = original;
  }
});

test('the same seed and the same inputs give the same events', () => {
  const script = (w) => {
    const events = [];
    for (let i = 0; i < 40 * 60; i++) {
      const pressed = {};
      if (i === 0) pressed.motif2 = true;
      if (i % 90 === 45) pressed.avenge = true;
      if (i === 1500) pressed.extend = true;
      w.player.rage = i === 1500 ? 100 : w.player.rage;
      for (const e of run(w, DT, { pressed })) events.push(JSON.stringify(e));
    }
    return events.join('\n');
  };
  const a = createWorld({ seed: 9, scenario: 'motif-tempest-tonic' });
  const b = createWorld({ seed: 9, scenario: 'motif-tempest-tonic' });
  const ea = script(a);
  eq(ea, script(b), 'events');
  ok(ea.includes('motifStart'), 'it ran a motif');
});

// ---------- the panel ----------

test('the panel shows the ending time while ending', () => {
  const w = tempest();
  run(w, 26);
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  const view = motifView(w.motif);
  ok(view.ending, 'ending');
  near(view.seconds, 10, 0.01, 'ending seconds');
  eq(view.counterDamage, 0);
});

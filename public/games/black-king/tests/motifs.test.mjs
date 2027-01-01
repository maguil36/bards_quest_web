// Fraymotifs: the shared flow (start, Extend, countdown, the armed finale, ending, finish) and Tempest Tonic.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, damageEnemy } from '../sim/combat.js';
import { spawnProjectile } from '../sim/projectiles.js';
import { MOTIFS, startMotif, updateMotifs, abortMotif, endMotif } from '../sim/motifs/index.js';
import { WAVES } from '../data/waves.js';
import { TUNING } from '../data/tuning.js';
import { motifView } from '../ui/hud.js';
import { FRAYMOTIFS, FINALE, EXTEND, DEFAULT_DURATION } from '../data/fraymotifs.js';

const TEMPEST = FRAYMOTIFS['tempest-tonic'];
const ORDER = Object.keys(FRAYMOTIFS);
// The button that starts a motif: motif1..motif5 in the order of FRAYMOTIFS.
const motifKey = (id) => `motif${ORDER.indexOf(id) + 1}`;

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
// Anthem full and Rage full: enough for a motif that needs Rage to start, and for the dodges that follow.
function ready(w) {
  w.player.anthem = 100;
  w.player.rage = TUNING.rage.max;
  return w;
}
// A world with Tempest Tonic running from a full Anthem.
function tempest(seed = 1, scenario = 'empty') {
  const w = ready(motifWorld(seed, scenario));
  ok(startMotif(w, 'tempest-tonic'), 'tempest starts');
  return w;
}
// The goal met, and the clock moved into the last FINALE seconds: armed after one step.
function armed(w) {
  const m = w.motif;
  m.progress = m.goal;
  m.time = m.duration - FINALE;
  run(w, DT);
  ok(m.armed, 'armed');
  return w;
}
// She presses dodge and the attack from `e` hits her: one dodged attack.
function dodgeOff(w, e) {
  tap(w, { avenge: true });
  return hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
}
// Lets a dodge and its recovery run out.
const recover = (w) => run(w, TUNING.dodge.time + TUNING.dodge.recover + 0.05);

// ---------- start rules ----------

test('motif2 starts Tempest Tonic from a full Anthem, spends the Anthem and emits motifStart', () => {
  const w = ready(motifWorld());
  const events = tap(w, { motif2: true });
  eq(w.motif.id, 'tempest-tonic');
  eq(w.player.anthem, 0, 'anthem spent');
  eq(count(events, 'motifStart'), 1);
  eq(events.find((e) => e.type === 'motifStart').id, 'tempest-tonic');
});

test('a motif does not start below a full Anthem', () => {
  const w = ready(motifWorld());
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
    const w = ready(motifWorld());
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
  const w = ready(motifWorld());
  w.player.state = 'dead';
  eq(startMotif(w, 'tempest-tonic'), false);
  eq(w.motif, null);
});

test('Tempest Tonic and Raucous Ritardando do not start with less Rage than they need, keep the Anthem, and say so', () => {
  for (const id of ['tempest-tonic', 'raucous-ritardando']) {
    const w = motifWorld();
    w.player.anthem = 100;
    w.player.rage = FRAYMOTIFS[id].rage - 1;
    const events = tap(w, { [motifKey(id)]: true });
    eq(w.motif, null, `${id} did not start`);
    eq(w.player.anthem, 100, `${id}: anthem kept`);
    const no = events.find((e) => e.type === 'noRage');
    ok(!!no, `${id}: noRage emitted`);
    eq(no.why, 'motif', `${id}: why`);
    eq(no.id, id, `${id}: id`);
  }
});

test('Tempest Tonic and Raucous Ritardando start with exactly the Rage they need', () => {
  for (const id of ['tempest-tonic', 'raucous-ritardando']) {
    const w = motifWorld();
    w.player.anthem = 100;
    w.player.rage = FRAYMOTIFS[id].rage;
    eq(startMotif(w, id), true, `${id} starts`);
    eq(w.motif.id, id);
  }
});

test('Fury Fugue, Vengeful Vibrato and Discordant Crescendo start with no Rage at all', () => {
  for (const id of ['fury-fugue', 'vengeful-vibrato', 'discordant-crescendo']) {
    const w = motifWorld();
    w.player.anthem = 100;
    w.player.rage = 0;
    eq(startMotif(w, id), true, `${id} starts`);
    eq(w.motif.id, id);
    eq(w.player.rage, 0, `${id}: no Rage taken`);
  }
});

test('Anthem does not charge while the motif runs, but charges again after it ends', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -2) });
  damageEnemy(w, e, { amount: 60, from: w.player.pos });
  eq(w.player.anthem, 0, 'no charge during the motif');
  run(w, DEFAULT_DURATION + 1);
  eq(w.motif, null, 'expired');
  damageEnemy(w, foe(w, { pos: v(0, 0, -2) }), { amount: 60, from: w.player.pos });
  ok(w.player.anthem > 0, 'charges once the motif is over');
});

test('the track length sets the countdown; without one it is the default', () => {
  const plain = ready(motifWorld());
  startMotif(plain, 'tempest-tonic');
  eq(plain.motif.duration, DEFAULT_DURATION, 'default');
  const track = ready(createWorld({ seed: 1, scenario: 'empty', motifDurations: { 'tempest-tonic': 45 } }));
  startMotif(track, 'tempest-tonic');
  eq(track.motif.duration, 45, 'track length');
});

// ---------- countdown and Extend ----------

test('the countdown runs out with no ending: motifEnd with success false', () => {
  const w = tempest();
  const events = run(w, DEFAULT_DURATION + 0.1);
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
  const end = events.find((e) => e.type === 'motifEnd');
  eq(end.success, false, 'success');
  eq(end.id, 'tempest-tonic');
});

test('Extend costs EXTEND.cost Rage and adds EXTEND.countdown s to the countdown', () => {
  const w = tempest();
  w.player.rage = 100;
  const before = w.motif.duration;
  const events = tap(w, { extend: true });
  near(w.player.rage, 100 - EXTEND.cost, 1e-9, 'rage spent');
  near(w.motif.duration, before + EXTEND.countdown, 1e-9, 'countdown extended');
  eq(events.find((e) => e.type === 'motifExtend').seconds, EXTEND.countdown);
});

test('Extend with too little Rage does nothing', () => {
  const w = tempest();
  w.player.rage = EXTEND.cost - 1;
  const before = w.motif.duration;
  const events = tap(w, { extend: true });
  eq(w.player.rage, EXTEND.cost - 1, 'rage kept');
  eq(w.motif.duration, before, 'countdown kept');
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

test('a goal met early does not arm the motif until the last FINALE seconds', () => {
  const w = tempest();
  w.motif.progress = w.motif.goal;
  const early = run(w, DEFAULT_DURATION - FINALE - 1);
  eq(w.motif.armed, false, 'not armed before the finale');
  eq(count(early, 'motifArmed'), 0);
  const late = run(w, 2);
  eq(w.motif.armed, true, 'armed in the finale');
  eq(count(late, 'motifArmed'), 1, 'armed once');
  eq(count(run(w, 0.5), 'motifArmed'), 0, 'no second event while armed');
});

test('without the goal the motif does not arm in the finale', () => {
  const w = tempest();
  run(w, DEFAULT_DURATION - 1);
  eq(w.motif.armed, false, 'in the finale, but the goal is not met');
});

test('a goal met inside the last FINALE seconds arms the motif at once', () => {
  const w = tempest();
  run(w, DEFAULT_DURATION - 2);
  eq(w.motif.armed, false, 'not armed yet');
  w.motif.progress = w.motif.goal;
  const events = run(w, DT);
  eq(w.motif.armed, true, 'armed at once');
  eq(count(events, 'motifArmed'), 1);
});

test('Extend pushes the window back: arming is taken away, and comes back at the new last FINALE seconds', () => {
  const w = armed(tempest());
  w.player.rage = 100;
  tap(w, { extend: true });
  eq(w.motif.armed, false, 'un-armed: the finale is 5 s further off');
  const again = run(w, 6);
  eq(w.motif.armed, true, 'armed again');
  eq(count(again, 'motifArmed'), 1, 'armed again once');
});

test('a perfect dodge before the finale gives a counter but no ending', () => {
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

test('a perfect dodge while armed starts the ending: TEMPEST endingTime s, enemies at its slow speed', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  eq(dodgeOff(w, e), 'dodged');
  ok(w.motif.ending, 'ending began');
  near(w.motif.endingTime, TEMPEST.endingTime, 1e-9, 'ending time');
  eq(w.motif.progress, TEMPEST.goal + 1, 'the dodge counted too');
  near(w.enemyTimeScale, TEMPEST.slow, 1e-9, 'enemies slowed');
  eq(w.timeScale, 1, 'time for her is not slowed');
});

test('in the ending, enemies move at the slow speed and she keeps full speed', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  run(w, 0.5);
  // A projectile flying slowly along -z, away from her, is a clean measure of enemy time.
  spawnProjectile(w, { owner: 2, pos: v(0, 5, 30), vel: v(0, 0, -2), radius: 0.3, damage: 0, life: 10 });
  const shot = w.projectiles[w.projectiles.length - 1];
  const z0 = shot.pos.z;
  run(w, 1);
  near(z0 - shot.pos.z, 2 * TEMPEST.slow, 0.02, 'shot moved at the slow speed');
});

test('the ending lasts TEMPEST endingTime s and then the motif ends with success true', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  eq(run(w, TEMPEST.endingTime - 0.1).filter((x) => x.type === 'motifEnd').length, 0, 'still going just before the end');
  ok(w.motif && w.motif.ending, 'still in the ending');
  const events = run(w, 0.3);
  eq(w.motif, null, 'ended');
  eq(w.enemyTimeScale, 1, 'enemies back to normal');
  eq(events.find((x) => x.type === 'motifEnd').success, true, 'success');
});

test('Extend in the ending adds EXTEND.ending s to the ending', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  w.player.rage = 100;
  const events = tap(w, { extend: true });
  near(w.motif.endingTime, TEMPEST.endingTime + EXTEND.ending - DT, 0.02, 'ending extended');
  eq(events.find((x) => x.type === 'motifExtend').seconds, EXTEND.ending);
});

test('dodging keeps working in the ending, and a perfect dodge there does not restart it', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  run(w, 0.5);
  tap(w, { avenge: true });
  eq(w.player.state, 'dodge', 'dodge in the ending');
  near(w.motif.endingTime, TEMPEST.endingTime - 0.5 - DT, 0.02, 'the ending was not restarted');
});

test('ten dodged attacks start the finale without the ending; one more dodge in the finale starts the ending', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -3) });
  for (let i = 0; i < TEMPEST.goal; i++) {
    dodgeOff(w, e);
    recover(w);
  }
  eq(w.motif.progress, TEMPEST.goal, 'ten dodges counted');
  eq(w.motif.ending, false, 'no ending before the finale');
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT);
  ok(w.motif.armed, 'armed in the finale');
  eq(w.motif.ending, false, 'armed is not the ending');
  dodgeOff(w, e);
  ok(w.motif.ending, 'the one more dodge began the ending');
});

// ---------- dodge rules ----------

test('a second hit from the same enemy in one dodge is not counted again', () => {
  const w = tempest();
  const e = foe(w, { pos: v(0, 0, -3) });
  tap(w, { avenge: true });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  hurtPlayer(w, { amount: 50, from: e.pos, sourceId: e.id });
  const dodges = w.events.filter((x) => x.type === 'dodge');
  eq(dodges.length, 1, 'one dodge reported');
  eq(dodges[0].perfect, true, 'the first is perfect');
});

test('a dodge has a recovery before the next one can start', () => {
  const w = tempest();
  tap(w, { avenge: true });
  run(w, TUNING.dodge.time + 0.01);
  eq(w.player.state, 'free', 'the dodge is over');
  tap(w, { avenge: true });
  eq(w.player.state, 'free', 'no new dodge during the recovery');
  run(w, TUNING.dodge.recover + 0.05);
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
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  eq(w.enemyTimeScale, TEMPEST.slow);
  w.player.invincible = false;
  w.player.hp = 1;
  w.player.state = 'free';
  hurtPlayer(w, { amount: 50, from: v(0, 0, -3) });
  eq(w.player.state, 'dead');
  eq(w.motif, null, 'motif gone at once');
  eq(w.enemyTimeScale, 1, 'time back to normal');
});

test('enemyTimeScale is 1 after a win during the ending', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  w.enemies.length = 0;
  w.wave = { n: WAVES.length, active: true, queue: [], breakTime: 0, restartIn: 0, spawnTimer: 0, won: false };
  run(w, 0.1);
  ok(w.wave.won, 'won');
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
});

test('enemyTimeScale is 1 after a restart in the middle of the ending', () => {
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  abortMotif(w);
  eq(w.motif, null);
  eq(w.enemyTimeScale, 1);
  eq(createWorld({ seed: 1, scenario: 'empty' }).enemyTimeScale, 1, 'a fresh world too');
});

test('an armed motif with nothing done ends with success false when the clock runs out', () => {
  const w = armed(tempest());
  const events = run(w, FINALE + 0.1);
  eq(w.motif, null, 'ended');
  const end = events.find((e) => e.type === 'motifEnd');
  eq(end.success, false, 'success false');
  eq(count(events, 'motifEnding'), 0, 'no ending began');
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
  const w = armed(tempest());
  const e = foe(w, { pos: v(0, 0, -3) });
  dodgeOff(w, e);
  const view = motifView(w.motif);
  ok(view.ending, 'ending');
  near(view.seconds, TEMPEST.endingTime, 0.01, 'ending seconds');
  eq(view.counterDamage, 0);
});

// Fury Fugue and Vengeful Vibrato: the rules in docs/game-black-king.md section 7 and the module files.
import { test, heldTest, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer, damageEnemy } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startAbuse } from '../sim/abuse.js';
import { startMotif, abortMotif, arm } from '../sim/motifs/index.js';
import { ENEMIES } from '../data/enemies.js';
import { TUNING } from '../data/tuning.js';

const count = (events, type) => events.filter((e) => e.type === type).length;
const tap = (w, pressed) => run(w, DT, { pressed });
// The game's abuse press uses the buffer; a single step with the button down is enough.
const press = (w) => tap(w, { abuse: true });
const pawn = (w, pos, opts = {}) => {
  const e = spawnEnemy(w, 'pawn', v(pos[0], pos[1], pos[2]));
  Object.assign(e, opts);
  return e;
};
const broken = (w, pos) => {
  const e = pawn(w, pos);
  e.hp = e.maxHp * TUNING.abuse.brokenAt;
  e.broken = true;
  return e;
};

// World with Fury Fugue running. `armed` puts it at its goal. Enemies stand still (freezeAI) unless the test says otherwise.
function fugue({ seed = 1, armed = false } = {}) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.anthem = 100;
  ok(startMotif(w, 'fury-fugue'), 'fury fugue starts');
  w.debug.freezeAI = true;
  if (armed) { w.motif.progress = 5; arm(w); }
  return w;
}

// World with Vengeful Vibrato running. `armed` puts it at its goal.
function vibrato({ seed = 1, armed = false } = {}) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.anthem = 100;
  ok(startMotif(w, 'vengeful-vibrato'), 'vengeful vibrato starts');
  w.debug.freezeAI = true;
  if (armed) { w.motif.progress = 150; arm(w); }
  return w;
}

// Holds block facing her front (-z is her facing by default).
function blocking(w) {
  w.player.state = 'block';
  w.player.blocking = true;
}

// A hit on her from a point, for hurtPlayer.
const hit = (w, from, amount, sourceId = null, projectile = null) => hurtPlayer(w, { amount, from: v(from[0], from[1], from[2]), sourceId, projectile });

// ---------- Fury Fugue: the countdown ----------

test('fury: enemies within 12 m are antagonized, those beyond are not', () => {
  const w = fugue();
  const near = pawn(w, [0, 0, -11.5]);
  const far = pawn(w, [0, 0, -12.5]);
  run(w, DT);
  eq(near.antagonized, true, 'inside the radius');
  eq(far.antagonized, false, 'outside the radius');
});

test('fury: passive Rage is 2 per second with nobody near, and it does not drain while idle', () => {
  const w = fugue();
  run(w, 10);
  near(w.player.rage, 20, 0.05, 'two per second for ten seconds, no drain');
});

test('fury: each living enemy in the radius adds 1.5 per second, so two raise Rage faster than one', () => {
  const one = fugue();
  pawn(one, [0, 0, -5]);
  run(one, 2);
  const two = fugue();
  pawn(two, [0, 0, -5]);
  pawn(two, [4, 0, -2]);
  run(two, 2);
  near(one.player.rage, 7, 0.05, 'one enemy: (2 + 1.5) for two seconds');
  near(two.player.rage, 10, 0.05, 'two enemies: (2 + 3) for two seconds');
  ok(two.player.rage > one.player.rage, 'two enemies faster');
});

test('fury: a dead enemy in the radius adds no Rage', () => {
  const w = fugue();
  const e = pawn(w, [0, 0, -5]);
  e.state = 'dead';
  e.hp = 0;
  run(w, 1);
  near(w.player.rage, 2, 0.05, 'only the base rate');
});

test('fury: each finished Abuse adds 1 progress, and the fifth arms it once', () => {
  const w = fugue();
  // The first Abuse is the real button path, on a broken pawn in reach.
  broken(w, [0, 0, -2]);
  press(w);
  run(w, 3);
  eq(w.motif.progress, 1, 'button Abuse counts');
  for (let i = 0; i < 4; i++) {
    const e = broken(w, [0, 0, -2]);
    ok(startAbuse(w, e), 'abuse starts');
    run(w, 3);
  }
  eq(w.motif.progress, 5, 'five Abuses');
  ok(w.motif.armed, 'armed at five');
});

test('fury: the arming event fires once when the fifth Abuse lands', () => {
  const w = fugue();
  let all = [];
  for (let i = 0; i < 5; i++) {
    const e = broken(w, [0, 0, -2]);
    ok(startAbuse(w, e), 'abuse starts');
    all = all.concat(run(w, 3));
  }
  eq(count(all, 'motifArmed'), 1, 'one armed event');
  ok(w.motif.armed, 'armed');
});

test('fury: a forced Abuse from a parry while armed does not use up the arming', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -1.5]);
  ok(startAbuse(w, e, { forced: true }), 'forced parry Abuse starts');
  const events = run(w, 4);
  eq(w.motif.armed, true, 'still armed');
  eq(w.motif.ending, false, 'no mass Abuse');
  eq(w.motif.progress, 6, 'the finished Abuse counts');
  eq(count(events, 'enemyDied'), 1, 'the parried pawn died in its Abuse');
});

test('fury: an unarmed Abuse press on a broken pawn in reach does a normal Abuse', () => {
  const w = fugue();
  broken(w, [0, 0, -2]);
  const events = press(w);
  eq(w.player.state, 'abuse', 'she Abuses');
  eq(count(events, 'abuseStart'), 1);
  eq(w.motif.ending, false);
});

// ---------- Fury Fugue: the mass Abuse ----------

test('fury: armed, the next Abuse press holds every living enemy in the radius and plays the whip carousel', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  const b = pawn(w, [4, 0, 2]);
  const outside = pawn(w, [0, 0, -13]);
  const events = press(w);
  ok(w.motif.ending, 'the ability is the ending');
  ok(!w.motif.armed, 'disarmed once used');
  eq(a.state, 'abused', 'first target held');
  eq(b.state, 'abused', 'second target held');
  eq(outside.state, 'idle', 'enemy at 13 m is not held');
  eq(w.player.state, 'abuse', 'she is in the Abuse');
  eq(count(events, 'abuseStart'), 1, 'one whip Abuse played');
  eq(events.find((e) => e.type === 'abuseStart').clip, 'motif_carousel', 'the whip carousel');
  near(events.find((e) => e.type === 'abuseStart').duration, 2, 1e-9, 'about two seconds');
});

test('fury: the mass Abuse needs an enemy in the radius; with none the press does nothing and stays armed', () => {
  const w = fugue({ armed: true });
  const far = pawn(w, [0, 0, -15]);
  press(w);
  ok(w.motif.armed, 'still armed');
  eq(w.motif.ending, false, 'no ability');
  eq(w.player.state, 'free', 'she is free');
  eq(far.state, 'idle', 'nothing held');
  // Once an enemy comes into the radius, the same armed press works.
  pawn(w, [0, 0, -4]);
  press(w);
  ok(w.motif.ending, 'the ability starts now');
});

test('fury: targets do not need to be broken; the mass Abuse does not need them broken', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -4]);
  ok(!e.broken && e.hp === e.maxHp, 'unbroken');
  press(w);
  eq(e.state, 'abused', 'held anyway');
});

test('fury: the mass Abuse kills every pawn at the end and rewards each kill like an Abuse', () => {
  const w = fugue({ armed: true });
  w.player.rage = 0;
  w.player.hp = 50;
  const a = pawn(w, [0, 0, -3]);
  const b = pawn(w, [3, 0, 0]);
  const shield = spawnEnemy(w, 'shieldPawn', v(-3, 0, 0));
  const ranged = spawnEnemy(w, 'rangedPawn', v(0, 0, 6));
  press(w);
  const events = run(w, 2.5);
  for (const e of [a, b, shield, ranged]) eq(e.state, 'dead', `${e.type} dies`);
  eq(events.filter((x) => x.type === 'enemyDied' && x.abused).length, 4, 'all four are abused kills');
  eq(w.motif, null, 'the motif is over');
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  // The four were antagonized in the step they were held (rage gain doubles), so each kill gives 2 x abuse.rage and 3 HP.
  ok(w.player.rage >= 4 * 2 * TUNING.abuse.rage - 0.5, `rage per kill ${w.player.rage}`);
  eq(w.player.hp, 50 + 4 * TUNING.abuse.heal, 'heal per kill');
});

test('fury: the mass Abuse has three waves of hits on each held enemy', () => {
  const w = fugue({ armed: true });
  pawn(w, [0, 0, -3]);
  pawn(w, [3, 0, 0]);
  const events = press(w).concat(run(w, 2.5));
  eq(count(events, 'abuseHit'), 3 * 2, 'three waves on two targets');
});

test('fury: a rook loses half its max health, a broken rook dies', () => {
  const w = fugue({ armed: true });
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  const max = rook.maxHp;
  press(w);
  run(w, 2.5);
  near(rook.hp, max * 0.5, 1e-6, 'half its max health');
  ok(rook.state !== 'dead', 'alive');
  ok(rook.state !== 'abused', 'let go');
});

test('fury: a broken rook dies in the mass Abuse', () => {
  const w = fugue({ armed: true });
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  rook.hp = rook.maxHp * TUNING.abuse.brokenAt;
  rook.broken = true;
  const events = press(w).concat(run(w, 2.5));
  eq(rook.state, 'dead', 'dies');
  ok(events.some((e) => e.type === 'enemyDied' && e.enemyId === rook.id && e.abused), 'an abused kill');
});

test('fury: a mass Abuse that starts at the end of the countdown still finishes with success', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -3]);
  w.motif.time = w.motif.duration - 0.5;
  press(w);
  const events = run(w, 2.5);
  eq(w.motif, null, 'over');
  eq(e.state, 'dead', 'the held pawn died');
  eq(events.find((x) => x.type === 'motifEnd').success, true, 'success, not the countdown');
});

test('fury: a dead player ends the motif, and the held enemies are let go', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  press(w);
  eq(a.state, 'abused', 'held');
  w.player.state = 'dead';
  run(w, DT);
  eq(w.motif, null, 'ended');
  ok(a.state !== 'abused', 'released');
  eq(w.player.motifHold, null, 'hold cleared');
});

test('fury: a win during the mass Abuse ends the motif and releases the held enemies', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  press(w);
  w.wave = { won: true };
  run(w, DT);
  eq(w.motif, null, 'ended');
  ok(a.state !== 'abused', 'released');
});

test('fury: a restart in the middle of the mass Abuse leaves no enemy abused and her free', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  const b = pawn(w, [3, 0, 0]);
  press(w);
  run(w, 0.8);
  abortMotif(w);
  ok(a.state !== 'abused' && b.state !== 'abused', 'no enemy left abused');
  ok(w.player.state !== 'abuse', 'she is not in the Abuse');
  eq(w.player.motifHold, null, 'hold cleared');
});

test('fury: every timer finishes: the ability ends by itself after its two seconds', () => {
  const w = fugue({ armed: true });
  pawn(w, [0, 0, -3]);
  press(w);
  const events = run(w, 2.1);
  eq(w.motif, null, 'the motif is over');
  eq(w.player.state, 'free', 'she is free');
  eq(events.find((e) => e.type === 'motifEnd').success, true);
});

// ---------- Vengeful Vibrato: taking damage ----------

test('vibrato: she takes no damage and is not staggered while it runs, not blocking', () => {
  const w = vibrato();
  const hp = w.player.hp;
  eq(hit(w, [0, 0, -3], 20, null), 'immune', 'verdict');
  eq(w.player.hp, hp, 'no damage');
  ok(w.player.state !== 'hurt', 'not staggered');
  eq(w.motif.progress, 0, 'nothing counted when not blocking');
});

test('vibrato: a hit from behind on the guard counts like any other', () => {
  const w = vibrato();
  blocking(w);
  const hp = w.player.hp;
  eq(hit(w, [0, 0, 3], 20, null), 'parried');
  eq(w.player.hp, hp);
  ok(w.motif.progress > 0, 'counted');
});

test('vibrato: nothing counts during an Abuse, and no damage lands', () => {
  const w = vibrato();
  w.player.state = 'abuse';
  eq(hit(w, [0, 0, -3], 20, null), 'immune');
  eq(w.motif.progress, 0);
  eq(w.player.hp, TUNING.player.hp);
});

test('vibrato: a dodge still dodges and counts nothing', () => {
  const w = vibrato();
  w.player.state = 'dodge';
  w.player.dodgeTime = 0;
  w.player.dodgeScored = false;
  eq(hit(w, [0, 0, -3], 20, null), 'dodged');
  eq(w.motif.progress, 0);
  eq(w.player.hp, TUNING.player.hp);
});

test('vibrato: a blocked hit counts its full amount, not the reduced amount, and deals no damage', () => {
  const w = vibrato();
  const rook = spawnEnemy(w, 'rook', v(0, 0, -4));
  blocking(w);
  const hp = w.player.hp;
  eq(hit(w, [0, 0, -4], 30, rook.id), 'parried', 'the rook block answers as a parry');
  eq(w.motif.progress, 30, 'the full 30, not 30 times the block factor');
  eq(w.player.hp, hp, 'no damage');
});

test('vibrato: a blocked rook hit staggers it as a parry does, and gives her the counter window', () => {
  const w = vibrato();
  const rook = spawnEnemy(w, 'rook', v(0, 0, -4));
  blocking(w);
  hit(w, [0, 0, -4], 20, rook.id);
  eq(rook.state, 'flinch', 'staggered');
  ok(w.player.counter > 0, 'counter window');
  eq(w.player.state, 'block', 'no Abuse for a rook');
});

test('vibrato: a blocked pawn hit Abuses the attacker at once, without a special', () => {
  const w = vibrato();
  const e = pawn(w, [0, 0, -2]);
  blocking(w);
  const hp = w.player.hp;
  const verdict = hit(w, [0, 0, -2], 12, e.id);
  eq(verdict, 'parried');
  eq(e.state, 'abused', 'the pawn is in the Abuse');
  eq(w.player.state, 'abuse', 'she Abuses');
  eq(w.player.hp, hp, 'no damage');
  eq(w.motif.ending, false, 'not the special');
  eq(w.motif.progress, 12, 'the blocked damage counts');
});

test('vibrato: a blocked pawn Abuse runs out to its end and the pawn dies, the motif still counting down', () => {
  const w = vibrato();
  const e = pawn(w, [0, 0, -2]);
  blocking(w);
  hit(w, [0, 0, -2], 12, e.id);
  const events = run(w, 3);
  eq(e.state, 'dead', 'the pawn dies in its Abuse');
  ok(events.some((x) => x.type === 'enemyDied' && x.enemyId === e.id && x.abused), 'an abused kill');
  ok(w.motif && !w.motif.ending, 'the countdown still runs');
});

test('vibrato: a blocked shot goes back as a parry does and counts', () => {
  const w = vibrato();
  blocking(w);
  const hp = w.player.hp;
  const verdict = hit(w, [0, 0, -6], 8, 7, true);
  eq(verdict, 'parried', 'the shot is parried');
  eq(w.motif.progress, 8, 'counted');
  eq(w.player.hp, hp, 'no damage');
  // The parry event carries the shooter, which projectiles.js reads to send the shot back.
  ok(w.events.some((e) => e.type === 'parry' && e.enemyId === 7), 'a parry event for the shooter');
});

test('vibrato: 150 blocked damage arms it once, and the goal is counted across blocks', () => {
  const w = vibrato();
  const rook = spawnEnemy(w, 'rook', v(0, 0, -4));
  blocking(w);
  let armedEvents = 0;
  for (let i = 0; i < 7; i++) {
    w.events.length = 0;
    hit(w, [0, 0, -4], 20, rook.id);
    armedEvents += w.events.filter((e) => e.type === 'motifArmed').length;
  }
  eq(w.motif.progress, 140, 'seven blocks, 140');
  eq(w.motif.armed, false, 'not yet');
  w.events.length = 0;
  hit(w, [0, 0, -4], 20, rook.id);
  armedEvents += w.events.filter((e) => e.type === 'motifArmed').length;
  ok(w.motif.armed, 'armed at 160');
  eq(armedEvents, 1, 'armed once');
  w.events.length = 0;
  hit(w, [0, 0, -4], 20, rook.id);
  eq(w.events.filter((e) => e.type === 'motifArmed').length, 0, 'no second arming');
});

test('vibrato: a blocked hit from the front while armed is the special: victim takes 300, the others 60 each and are launched', () => {
  const w = vibrato({ armed: true });
  const victim = pawn(w, [0, 0, -2]);
  const a = pawn(w, [6, 0, 0]);
  const b = pawn(w, [-6, 0, 0]);
  const c = pawn(w, [0, 0, 6]);
  blocking(w);
  const hp = w.player.hp;
  eq(hit(w, [0, 0, -2], 12, victim.id), 'parried');
  eq(w.player.hp, hp, 'no damage');
  ok(w.motif.ending, 'the special is the ending');
  eq(victim.state, 'abused', 'victim held');
  eq(w.player.state, 'abuse', 'she swings');
  // Step by step, so the launch is seen while it lasts (a launched enemy lands and settles after the swing).
  const events = [];
  const launched = new Set();
  for (let i = 0; i < 1.6 / DT; i++) {
    events.push(...run(w, DT));
    for (const o of [a, b, c]) if (o.state === 'launched') launched.add(o.id);
  }
  eq(w.motif, null, 'the motif is over');
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  eq(victim.state, 'dead', 'the victim dies from 300');
  ok(events.some((e) => e.type === 'enemyDied' && e.enemyId === victim.id && e.abused), 'an abused kill');
  for (const o of [a, b, c]) {
    eq(o.hp, 100 - 60, 'touched once for 60');
    ok(launched.has(o.id), 'launched');
  }
  eq(events.filter((e) => e.type === 'hit' && e.enemyId === a.id).length, 1, 'one hit on each touched enemy');
  ok(w.player.rage >= TUNING.abuse.rage * (victim.antagonized ? 1 : TUNING.rage.calm) - 0.5, 'the victim kill gives Rage (a calm one, a quarter)');
});

test('vibrato: a victim that survives its 300 takes it and is let go', () => {
  const w = vibrato({ armed: true });
  const victim = pawn(w, [0, 0, -2]);
  victim.hp = 1000;
  victim.maxHp = 1000;
  blocking(w);
  hit(w, [0, 0, -2], 12, victim.id);
  run(w, 1.6);
  near(victim.hp, 700, 1e-6, 'takes 300');
  ok(victim.state !== 'dead' && victim.state !== 'abused', 'alive and released');
});

test('vibrato: the Abuse button on a broken enemy while armed is the special', () => {
  const w = vibrato({ armed: true });
  const e = broken(w, [0, 0, -2]);
  const events = press(w);
  ok(w.motif.ending, 'the special');
  eq(e.state, 'abused', 'the victim is held');
  eq(count(events, 'motifEnding'), 1, 'motifEnding once');
  eq(w.motif.armed, false, 'disarmed');
});

test('vibrato: the Abuse button while armed with no broken enemy does nothing and stays armed', () => {
  const w = vibrato({ armed: true });
  pawn(w, [0, 0, -2]);
  press(w);
  ok(!w.motif.ending, 'no special');
  ok(w.motif.armed, 'still armed');
});

test('vibrato: the special takes no damage, from a pawn or a shot, while it runs', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  press(w);
  const hp = w.player.hp;
  eq(hit(w, [0, 0, -3], 20, null), 'immune');
  eq(w.player.hp, hp);
  ok(victim.state === 'abused', 'the victim is still held');
});

test('vibrato: the special runs its full 1.5 s and then ends with success', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  press(w);
  run(w, 1.4);
  ok(w.motif && w.motif.ending, 'still swinging at 1.4 s');
  eq(victim.state, 'abused');
  const more = run(w, 0.2);
  eq(w.motif, null, 'ended');
  eq(more.find((e) => e.type === 'motifEnd').success, true);
});

test('vibrato: the victim stays on the swing circle, six metres from her', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  press(w);
  run(w, 1.0);
  near(Math.hypot(victim.pos.x, victim.pos.z), 6, 0.05, 'six metres out');
});

test('vibrato: restart in the middle of the special releases the victim, frees her, clears the hold', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  press(w);
  run(w, 0.5);
  abortMotif(w);
  ok(victim.state !== 'abused', 'victim released');
  ok(w.player.state !== 'abuse', 'she is free');
  eq(w.player.motifHold, null, 'hold cleared');
});

test('vibrato: a death mid-special ends the motif and releases the victim', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  press(w);
  w.player.state = 'dead';
  run(w, DT);
  eq(w.motif, null);
  ok(victim.state !== 'abused', 'released');
});

heldTest('vibrato: a parry-window pawn attack on a blocking Alexis does no damage and gets Abused', () => {
  const w = createWorld({ seed: 4, scenario: 'empty' });
  w.player.anthem = 100;
  startMotif(w, 'vengeful-vibrato');
  const e = spawnEnemy(w, 'pawn', v(0, 0, -1.6));
  e.state = 'advance';
  e.hasToken = true;
  const hp = w.player.hp;
  const events = run(w, 5, { held: { avenge: true } });
  eq(w.player.hp, hp, 'no damage over five seconds of attacks');
  ok(events.some((x) => x.type === 'enemyDied' && x.enemyId === e.id && x.abused), 'the attacker was Abused');
  ok(w.motif.progress > 0, 'blocked damage counted');
});

test('vibrato: same seed and input give the same events for the special', () => {
  const log = () => {
    const w = vibrato({ armed: true, seed: 9 });
    broken(w, [0, 0, -2]);
    pawn(w, [6, 0, 0]);
    const events = press(w).concat(run(w, 2));
    return JSON.stringify(events.map((e) => ({ ...e, pos: undefined })));
  };
  eq(log(), log(), 'same events');
});

test('fury: same seed and input give the same events for the mass Abuse', () => {
  const log = () => {
    const w = fugue({ armed: true, seed: 9 });
    pawn(w, [0, 0, -3]);
    pawn(w, [3, 0, 0]);
    const events = press(w).concat(run(w, 2.5));
    return JSON.stringify(events.map((e) => ({ ...e, pos: undefined })));
  };
  eq(log(), log(), 'same events');
});

test('the vibrato and fury scenarios start with the motif running', () => {
  for (const s of ['motif-fury-fugue', 'motif-fury-armed', 'motif-vengeful-vibrato', 'motif-vibrato-armed']) {
    const w = createWorld({ seed: 2, scenario: s });
    ok(w.motif, `${s} runs a motif`);
  }
  const armed = createWorld({ seed: 2, scenario: 'motif-fury-armed' });
  ok(armed.motif.armed && armed.motif.progress === 5, 'fury armed scenario at 5');
  eq(armed.enemies.some((e) => e.type === 'rook'), true, 'a rook');
  eq(armed.enemies.length, 6, 'six enemies');
  const fury = createWorld({ seed: 2, scenario: 'motif-fury-fugue' });
  eq(fury.enemies.filter((e) => e.broken).length, 2, 'two broken pawns');
  eq(fury.enemies.length, 5, 'five pawns');
  const vib = createWorld({ seed: 2, scenario: 'motif-vibrato-armed' });
  ok(vib.motif.armed && vib.motif.progress === 150, 'vibrato armed scenario at 150');
});

// ---------- review fixes: the whip for the ability, the arming hit, the victim's pose ----------

test('fury: the mass Abuse is a whip Abuse whatever she holds, with no weapon swap, and the weapon comes back at the end', () => {
  const w = fugue({ armed: true });
  w.player.weapon = 'axe';
  pawn(w, [0, 0, -3]);
  const events = press(w);
  eq(w.player.weapon, 'whip', 'whip during the ability');
  eq(count(events, 'weaponSwap'), 0, 'no weaponSwap emitted');
  eq(w.motif.data.prevWeapon, 'axe', 'previous weapon kept in the motif data');
  const rest = run(w, 2.5);
  eq(count(rest, 'weaponSwap'), 0, 'still none at the end');
  eq(w.motif, null, 'over');
  eq(w.player.weapon, 'axe', 'axe back');
});

test('fury: a restart in the middle of the mass Abuse restores the weapon too', () => {
  const w = fugue({ armed: true });
  w.player.weapon = 'bow';
  pawn(w, [0, 0, -3]);
  press(w);
  run(w, 0.5);
  abortMotif(w);
  eq(w.player.weapon, 'bow', 'bow back after restart');
});

test('vibrato: the special is a whip Abuse whatever she holds, and the weapon comes back at the end', () => {
  const w = vibrato({ armed: true });
  w.player.weapon = 'axe';
  const victim = broken(w, [0, 0, -2]);
  const events = press(w);
  eq(victim.state, 'abused', 'the special holds the victim');
  eq(w.player.weapon, 'whip', 'whip during the special');
  eq(count(events, 'weaponSwap'), 0, 'no weaponSwap');
  const rest = run(w, 1.6);
  eq(count(rest, 'weaponSwap'), 0, 'none at the end either');
  eq(w.player.weapon, 'axe', 'axe back');
});

test('vibrato: a restart in the middle of the special restores the weapon', () => {
  const w = vibrato({ armed: true });
  w.player.weapon = 'polearm';
  broken(w, [0, 0, -2]);
  press(w);
  run(w, 0.5);
  abortMotif(w);
  eq(w.player.weapon, 'polearm', 'polearm back');
});

test('vibrato: the block that reaches 150 only arms; that hit is a normal Abuse, and the special needs the next one', () => {
  const w = vibrato();
  w.motif.progress = 140;
  const e = pawn(w, [0, 0, -2]);
  blocking(w);
  eq(hit(w, [0, 0, -2], 20, e.id), 'parried', 'blocked, no damage');
  ok(w.motif.armed, 'the goal is reached, so armed');
  eq(w.motif.ending, false, 'no special on the arming hit');
  eq(e.state, 'abused', 'the pawn is Abused normally on that hit');
  eq(w.player.state, 'abuse', 'she is in the normal Abuse');
  // Once that Abuse is done, the next Abuse press is the special.
  run(w, 3);
  eq(w.motif.armed, true, 'still armed after the normal Abuse');
  const b = broken(w, [0, 0, -2]);
  press(w);
  ok(w.motif.ending, 'the next Abuse is the special');
  eq(b.state, 'abused', 'its victim is held');
});

test('vibrato: while the victim swings it lies along the circle, feet toward her, facing along the motion', () => {
  const w = vibrato({ armed: true });
  const victim = broken(w, [0, 0, -2]);
  const startUp = victim.up;
  press(w);
  run(w, 0.9);
  // Outward radially: the up points away from her, so the feet are toward her.
  const rx = victim.pos.x - w.player.pos.x, rz = victim.pos.z - w.player.pos.z;
  const rl = Math.hypot(rx, rz);
  near(victim.up.x * rx / rl + victim.up.z * rz / rl, 1, 0.05, 'up points outward');
  near(Math.hypot(victim.up.x, victim.up.z), 1, 0.01, 'unit up in the floor plane');
  near(victim.up.y, 0, 0.01, 'lying, not standing');
  near(victim.facing.x * victim.up.x + victim.facing.z * victim.up.z, 0, 0.01, 'facing across the up');
  run(w, 1.6);
  eq(w.motif, null, 'over');
  eq(victim.up, startUp, 'stands again after the swing');
});

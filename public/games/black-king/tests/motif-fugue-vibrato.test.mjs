// Fury Fugue and Vengeful Vibrato: the rules in docs/game-black-king.md section 7 and the module files.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startAbuse } from '../sim/abuse.js';
import { startMotif, abortMotif, arm } from '../sim/motifs/index.js';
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

// Plays until the motif is over. The mass Abuse is a film that runs on its own, so its length is its plan's (up to 15 s).
function untilOver(w, cap = 15) {
  const out = [];
  for (let i = 0; i < cap / DT && w.motif; i++) out.push(...run(w, DT));
  return out;
}

test('fury: armed, the next Abuse press holds every living enemy in the radius and starts her weapon\'s own ending', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  const b = pawn(w, [4, 0, 2]);
  const outside = pawn(w, [0, 0, -13]);
  const events = press(w);
  ok(w.motif.ending, 'the ability is the ending');
  ok(!w.motif.armed, 'disarmed once used');
  ok(w.motif.film, 'the ending is a film');
  eq(a.state, 'abused', 'first target held');
  eq(b.state, 'abused', 'second target held');
  eq(outside.state, 'idle', 'enemy at 13 m is not held');
  eq(w.player.state, 'abuse', 'she is in the Abuse');
  eq(count(events, 'abuseStart'), 1, 'one Abuse played');
  const start = events.find((e) => e.type === 'abuseStart');
  eq(start.clip, null, 'no clip of the old carousel: the film has its own');
  eq(start.enemyId, null, 'no single enemy');
  near(start.duration, w.motif.data.finish.dur, 1e-9, 'the plan decides the length');
  eq(events.find((e) => e.type === 'fugueStart').kind, 'whip', 'the whip ending, since she holds the whip');
  ok(!events.some((e) => e.clip === 'motif_carousel'), 'the carousel is not played');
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
  const events = press(w).concat(untilOver(w));
  for (const e of [a, b, shield, ranged]) eq(e.state, 'dead', `${e.type} dies`);
  eq(events.filter((x) => x.type === 'enemyDied' && x.abused).length, 4, 'all four are abused kills');
  eq(w.motif, null, 'the motif is over');
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  // The four were antagonized in the step they were held (rage gain doubles), so each kill gives 2 x abuse.rage and 3 HP.
  ok(w.player.rage >= 4 * 2 * TUNING.abuse.rage - 0.5, `rage per kill ${w.player.rage}`);
  eq(w.player.hp, 50 + 4 * TUNING.abuse.heal, 'heal per kill');
});

test('fury: every held enemy is hit in the ending, and each hit is an abuseHit with a fugueHit beside it', () => {
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  const b = pawn(w, [3, 0, 0]);
  const events = press(w).concat(untilOver(w));
  for (const e of [a, b]) {
    ok(events.some((x) => x.type === 'abuseHit' && x.enemyId === e.id), `abuseHit on ${e.id}`);
    ok(events.some((x) => x.type === 'fugueHit' && x.enemyId === e.id), `fugueHit on ${e.id}`);
  }
  eq(count(events, 'abuseHit'), count(events, 'fugueHit'), 'one fugueHit for each abuseHit');
});

test('fury: a rook loses half its max health, a broken rook dies', () => {
  const w = fugue({ armed: true });
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  const max = rook.maxHp;
  press(w);
  untilOver(w);
  near(rook.hp, max * 0.5, 1e-6, 'half its max health');
  ok(rook.state !== 'dead', 'alive');
  ok(rook.state !== 'abused', 'let go');
});

test('fury: a broken rook dies in the mass Abuse', () => {
  const w = fugue({ armed: true });
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  rook.hp = rook.maxHp * TUNING.abuse.brokenAt;
  rook.broken = true;
  const events = press(w).concat(untilOver(w));
  eq(rook.state, 'dead', 'dies');
  ok(events.some((e) => e.type === 'enemyDied' && e.enemyId === rook.id && e.abused), 'an abused kill');
});

test('fury: a mass Abuse that starts at the end of the countdown still finishes with success', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -3]);
  w.motif.time = w.motif.duration - 0.5;
  const events = press(w).concat(untilOver(w));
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

test('fury: a win during the mass Abuse does not cut the film: it plays out, success, and nobody is left held', () => {
  // The film is not ended by a win (updateMotifs skips the win check for a film), so the last blow still lands.
  const w = fugue({ armed: true });
  const a = pawn(w, [0, 0, -3]);
  press(w);
  w.wave = { won: true };
  const events = run(w, DT).concat(untilOver(w));
  eq(w.motif, null, 'ended by its own ending');
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  eq(a.state, 'dead', 'the held pawn died in the film');
  ok(!w.enemies.some((e) => e.state === 'abused'), 'nobody left abused');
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

test('fury: every timer finishes: the ability ends by itself when its film is over', () => {
  const w = fugue({ armed: true });
  pawn(w, [0, 0, -3]);
  press(w);
  const dur = w.motif.data.finish.dur;
  const events = untilOver(w);
  eq(w.motif, null, 'the motif is over');
  eq(w.player.state, 'free', 'she is free');
  eq(events.find((e) => e.type === 'motifEnd').success, true);
  // Done by its own clock, not by the cap: the plan's length, with slack for the last step.
  ok(events.find((e) => e.type === 'motifEnd').time <= dur + 0.5, 'ended near its planned length');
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
    const events = press(w).concat(untilOver(w));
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

test('fury: an axe holder gets the axe\'s own ending, with no weapon swap, and keeps the axe', () => {
  const w = fugue({ armed: true });
  w.player.weapon = 'axe';
  pawn(w, [0, 0, -3]);
  const events = press(w);
  eq(w.player.weapon, 'axe', 'the axe is in her hand for its own ending');
  eq(events.find((e) => e.type === 'fugueStart').kind, 'axe', 'the axe ending');
  eq(w.motif.data.prevWeapon, undefined, 'nothing borrowed, nothing to give back');
  const rest = untilOver(w);
  eq(count(events.concat(rest), 'weaponSwap'), 0, 'no weaponSwap emitted');
  eq(w.motif, null, 'over');
  eq(w.player.weapon, 'axe', 'axe still hers');
});

test('fury: a bow or a rocket launcher holder borrows the whip for the ending, with no weapon swap, and gets the weapon back', () => {
  for (const weapon of ['bow', 'rpg']) {
    const w = fugue({ armed: true });
    w.player.weapon = weapon;
    pawn(w, [0, 0, -3]);
    const events = press(w);
    eq(w.player.weapon, 'whip', `${weapon}: the whip during the ending`);
    eq(events.find((e) => e.type === 'fugueStart').kind, 'whip', `${weapon}: the whip ending`);
    eq(w.motif.data.prevWeapon, weapon, `${weapon}: kept in the motif data`);
    const rest = untilOver(w);
    eq(count(events.concat(rest), 'weaponSwap'), 0, `${weapon}: no weaponSwap emitted`);
    eq(w.motif, null, `${weapon}: over`);
    eq(w.player.weapon, weapon, `${weapon}: given back`);
  }
});

test('fury: the mass Abuse counts once in stats.abuses, and a hit on her during it does nothing', () => {
  const w = fugue({ armed: true });
  pawn(w, [0, 0, -3]);
  const before = w.stats.abuses, hp = w.player.hp;
  press(w);
  eq(w.stats.abuses, before + 1, 'one abuse counted');
  eq(hurtPlayer(w, { amount: 40, from: v(0, 0, -2), sourceId: null }), 'immune', 'she cannot be hurt');
  eq(w.player.hp, hp, 'no damage');
  untilOver(w);
  eq(w.stats.abuses, before + 1, 'still one when it is over');
});

test('fury: Extend during the mass Abuse does nothing and costs no Rage', () => {
  const w = fugue({ armed: true });
  pawn(w, [0, 0, -3]);
  press(w);
  run(w, 0.5);
  const rage = w.player.rage, dur = w.motif.data.finish.dur;
  const events = run(w, DT, { pressed: { extend: true } });
  eq(count(events, 'motifExtend'), 0, 'no extend');
  eq(w.player.rage, rage, 'no Rage spent');
  eq(w.motif.data.finish.dur, dur, 'the film is not longer');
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

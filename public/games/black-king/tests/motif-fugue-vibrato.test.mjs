// Fury Fugue and Vengeful Vibrato: the rules in docs/game-black-king.md section 7 and the module files.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startAbuse } from '../sim/abuse.js';
import { startMotif, abortMotif } from '../sim/motifs/index.js';
import { guardOf } from '../sim/avenge.js';
import { TUNING } from '../data/tuning.js';
import { FRAYMOTIFS, COUNTER, FINALE } from '../data/fraymotifs.js';
import { CLIPS } from '../anims/index.js';
import { flightWay } from '../sim/motifs/vibratoCounter.js';
import { groundAt } from '../sim/ground.js';
import { STATUES } from '../data/field.js';

const F = FRAYMOTIFS['fury-fugue'];
const GOAL = { fury: F.goal, vibrato: FRAYMOTIFS['vengeful-vibrato'].goal };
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

// Puts a running motif in its finale: the goal met and the countdown in its last FINALE seconds. It is armed on the next
// step (sim/scenarios.js does the same).
function finale(w) {
  w.motif.progress = w.motif.goal;
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT);
  ok(w.motif.armed, 'armed in the finale');
}

// World with Fury Fugue running. `armed` puts it in its finale. Enemies stand still (freezeAI) unless the test says otherwise.
function fugue({ seed = 1, armed = false } = {}) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.anthem = 100;
  ok(startMotif(w, 'fury-fugue'), 'fury fugue starts');
  w.debug.freezeAI = true;
  if (armed) finale(w);
  return w;
}

// World with Vengeful Vibrato running. `armed` puts it in its finale.
function vibrato({ seed = 1, armed = false } = {}) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.anthem = 100;
  ok(startMotif(w, 'vengeful-vibrato'), 'vengeful vibrato starts');
  w.debug.freezeAI = true;
  if (armed) finale(w);
  return w;
}

// Holds block facing her front (-z is her facing by default).
function blocking(w) {
  w.player.state = 'block';
}

// A hit on her from a point, for hurtPlayer.
const hit = (w, from, amount, sourceId = null, projectile = null) => hurtPlayer(w, { amount, from: v(from[0], from[1], from[2]), sourceId, projectile });

// The blow on her guard from an enemy: a melee swing, or a shot (shot true).
const strike = (w, e, shot, amount = 12) => hit(w, [e.pos.x, e.pos.y, e.pos.z], amount, e.id, shot ? true : null);

// Steps until the film's own clock reads t (or it ends). Returns the film's data (the same object all the way through).
function runFilmTo(w, t) {
  run(w, DT);
  const fin = w.motif.data.finish;
  while (w.motif && fin.t < t - 1e-9) run(w, DT);
  return fin;
}

// Steps the film to its end (or the cap). Returns its events, the film's time when each enemy in `list` was first hurt, and
// the film's data.
function runFilm(w, list, cap = 6) {
  const events = [], hurtAt = new Map();
  let fin = null;
  for (let i = 0; i < cap / DT && w.motif; i++) {
    const before = list.map((e) => e.hp);
    events.push(...run(w, DT));
    if (!fin && w.motif && w.motif.data.finish) fin = w.motif.data.finish;
    list.forEach((e, k) => { if (e.hp < before[k] && !hurtAt.has(e)) hurtAt.set(e, fin ? fin.t : 0); });
  }
  return { events, hurtAt, fin };
}

// The attackers the counter is tested with: a pawn and a rook swing at her, a bishop shoots at her.
const ATTACKERS = [['pawn', 'pawn', false], ['rook', 'rook', false], ['bishop shot', 'bishop', true]];
const NEAR = [[6, 0, 0], [-6, 0, 0], [0, 0, 6]];   // pawns inside COUNTER.radius
const FAR = [0, 0, -(COUNTER.radius + 2)];          // a pawn outside it

// A finale with the counter's cast: the victim (of the given type, 1000 health so that it lives through its 300), three
// pawns in the radius and one pawn beyond it. She stands on her guard, ready for the blow.
function counterScene(type, seed = 1) {
  const w = vibrato({ armed: true, seed });
  const victim = spawnEnemy(w, type, v(0, 0, -2));
  victim.hp = 1000;
  victim.maxHp = 1000;
  const near = NEAR.map((p) => pawn(w, p));
  const far = pawn(w, FAR);
  blocking(w);
  return { w, victim, near, far, all: [victim, ...near, far] };
}

// ---------- Fury Fugue: the countdown ----------

test('fury: enemies within 12 m are antagonized, those beyond are not', () => {
  const w = fugue();
  const near = pawn(w, [0, 0, -(F.radius - 0.5)]);
  const far = pawn(w, [0, 0, -(F.radius + 0.5)]);
  run(w, DT);
  eq(near.antagonized, true, 'inside the radius');
  eq(far.antagonized, false, 'outside the radius');
});

test('fury: passive Rage is rageBase per second with nobody near, and it does not drain while idle', () => {
  const w = fugue();
  run(w, 10);
  near(w.player.rage, F.rageBase * 10, 0.05, 'ten seconds at the base rate, no drain');
});

test('fury: each living enemy in the radius adds rageEach per second, so two raise Rage faster than one', () => {
  const one = fugue();
  pawn(one, [0, 0, -5]);
  run(one, 2);
  const two = fugue();
  pawn(two, [0, 0, -5]);
  pawn(two, [4, 0, -2]);
  run(two, 2);
  near(one.player.rage, (F.rageBase + F.rageEach) * 2, 0.05, 'one enemy: (base + each) for two seconds');
  near(two.player.rage, (F.rageBase + 2 * F.rageEach) * 2, 0.05, 'two enemies: (base + 2 each) for two seconds');
  ok(two.player.rage > one.player.rage, 'two enemies faster');
});

test('fury: a dead enemy in the radius adds no Rage', () => {
  const w = fugue();
  const e = pawn(w, [0, 0, -5]);
  e.state = 'dead';
  e.hp = 0;
  run(w, 1);
  near(w.player.rage, F.rageBase, 0.05, 'only the base rate');
});

test('fury: each finished Abuse adds 1 progress, and the goal is reached after that many', () => {
  const w = fugue();
  // The first Abuse is the real button path, on a broken pawn in reach.
  broken(w, [0, 0, -2]);
  press(w);
  run(w, 3);
  eq(w.motif.progress, 1, 'button Abuse counts');
  for (let i = 1; i < GOAL.fury; i++) {
    const e = broken(w, [0, 0, -2]);
    ok(startAbuse(w, e), 'abuse starts');
    run(w, 3);
  }
  eq(w.motif.progress, GOAL.fury, 'the goal in full');
  ok(!w.motif.armed, 'not armed: the countdown is not in its finale');
});

test('fury: a goal met early is armed only in the last 5 seconds, and the arming fires once', () => {
  const w = fugue();
  let all = [];
  for (let i = 0; i < GOAL.fury; i++) {
    const e = broken(w, [0, 0, -2]);
    ok(startAbuse(w, e), 'abuse starts');
    all = all.concat(run(w, 3));
  }
  eq(count(all, 'motifArmed'), 0, 'no arming before the finale');
  ok(!w.motif.armed, 'not armed');
  w.motif.time = w.motif.duration - FINALE;
  const events = run(w, DT).concat(run(w, 1));
  eq(count(events, 'motifArmed'), 1, 'one armed event in the finale');
  ok(w.motif.armed, 'armed');
});

test('fury: armed, a forced Abuse out of a parry begins the mass ending, with the parried one first', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -1.5]);
  ok(startAbuse(w, e, { forced: true }), 'forced parry Abuse starts');
  ok(w.motif.ending, 'the parry Abuse is the last one: the mass ending');
  ok(!w.motif.armed, 'disarmed once used');
  eq(e.state, 'abused', 'the parried pawn is held');
  ok(w.motif.data.finish, 'its plan is set');
  untilOver(w);
  eq(e.state, 'dead', 'the parried pawn dies in the ending');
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
  const a = broken(w, [0, 0, -2]);
  const b = pawn(w, [4, 0, 2]);
  const outside = pawn(w, [0, 0, -(F.radius + 1)]);
  const events = press(w);
  ok(w.motif.ending, 'the ability is the ending');
  ok(!w.motif.armed, 'disarmed once used');
  ok(w.motif.film, 'the ending is a film');
  eq(a.state, 'abused', 'first target held');
  eq(b.state, 'abused', 'second target held');
  eq(outside.state, 'idle', 'enemy beyond the radius is not held');
  eq(w.player.state, 'abuse', 'she is in the Abuse');
  eq(count(events, 'abuseStart'), 1, 'one Abuse played');
  const start = events.find((e) => e.type === 'abuseStart');
  eq(start.clip, null, 'no clip of the old carousel: the film has its own');
  eq(start.enemyId, null, 'no single enemy');
  near(start.duration, w.motif.data.finish.dur, 1e-9, 'the plan decides the length');
  eq(events.find((e) => e.type === 'fugueStart').kind, 'whip', 'the whip ending, since she holds the whip');
  ok(!events.some((e) => e.clip === 'motif_carousel'), 'the carousel is not played');
});

test('fury: armed, with no broken enemy in reach the press does nothing and stays armed', () => {
  const w = fugue({ armed: true });
  const far = pawn(w, [0, 0, -(F.radius + 3)]);
  const unbroken = pawn(w, [0, 0, -5]);
  press(w);
  ok(w.motif.armed, 'still armed');
  eq(w.motif.ending, false, 'no ability');
  eq(w.player.state, 'free', 'she is free');
  eq(far.state, 'idle', 'nothing held');
  ok(unbroken.state !== 'abused', 'nothing held, unbroken and out of reach');
  // Once a broken enemy is in reach, the same armed press works.
  broken(w, [0, 0, -2]);
  press(w);
  ok(w.motif.ending, 'the ability starts now');
});

test('fury: the mass Abuse holds unbroken enemies in the radius too, once a broken one is in reach', () => {
  const w = fugue({ armed: true });
  const e = pawn(w, [0, 0, -4]);
  broken(w, [0, 0, -2]);
  ok(!e.broken && e.hp === e.maxHp, 'unbroken');
  press(w);
  eq(e.state, 'abused', 'held anyway');
});

test('fury: the mass Abuse kills every pawn at the end and rewards each kill like an Abuse', () => {
  const w = fugue({ armed: true });
  w.player.rage = 0;
  w.player.hp = 50;
  const a = broken(w, [0, 0, -2]);
  const b = pawn(w, [3, 0, 0]);
  const shield = spawnEnemy(w, 'shieldPawn', v(-3, 0, 0));
  const ranged = spawnEnemy(w, 'rangedPawn', v(0, 0, 6));
  const events = press(w).concat(untilOver(w));
  for (const e of [a, b, shield, ranged]) eq(e.state, 'dead', `${e.type} dies`);
  eq(events.filter((x) => x.type === 'enemyDied' && x.abused).length, 4, 'all four are abused kills');
  eq(w.motif, null, 'the motif is over');
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  // The four were antagonized in the step they were held (rage gain doubles), so each kill gives 2 x abuse.rage. No health.
  ok(w.player.rage >= 4 * 2 * TUNING.abuse.rage - 0.5, `rage per kill ${w.player.rage}`);
  eq(w.player.hp, 50, 'no health from it');
});

test('fury: every held enemy is hit in the ending, and each hit is an abuseHit with a fugueHit beside it', () => {
  const w = fugue({ armed: true });
  const a = broken(w, [0, 0, -2]);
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
  broken(w, [0, 0, -2]);
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  const max = rook.maxHp;
  press(w);
  untilOver(w);
  near(rook.hp, max * F.rookLoss, 1e-6, 'half its max health');
  ok(rook.state !== 'dead', 'alive');
  ok(rook.state !== 'abused', 'let go');
});

test('fury: a broken rook dies in the mass Abuse', () => {
  const w = fugue({ armed: true });
  broken(w, [0, 0, -2]);
  const rook = spawnEnemy(w, 'rook', v(0, 0, -5));
  rook.hp = rook.maxHp * TUNING.abuse.brokenAt;
  rook.broken = true;
  const events = press(w).concat(untilOver(w));
  eq(rook.state, 'dead', 'dies');
  ok(events.some((e) => e.type === 'enemyDied' && e.enemyId === rook.id && e.abused), 'an abused kill');
});

test('fury: a mass Abuse that starts at the end of the countdown still finishes with success', () => {
  const w = fugue({ armed: true });
  const e = broken(w, [0, 0, -2]);
  w.motif.time = w.motif.duration - 0.5;
  const events = press(w).concat(untilOver(w));
  eq(w.motif, null, 'over');
  eq(e.state, 'dead', 'the held pawn died');
  eq(events.find((x) => x.type === 'motifEnd').success, true, 'success, not the countdown');
});

test('fury: a dead player ends the motif, and the held enemies are let go', () => {
  const w = fugue({ armed: true });
  const a = broken(w, [0, 0, -2]);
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
  const a = broken(w, [0, 0, -2]);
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
  const a = broken(w, [0, 0, -2]);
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
  broken(w, [0, 0, -2]);
  press(w);
  const dur = w.motif.data.finish.dur;
  const events = untilOver(w);
  eq(w.motif, null, 'the motif is over');
  eq(w.player.state, 'free', 'she is free');
  eq(events.find((e) => e.type === 'motifEnd').success, true);
  // Done by its own clock, not by the cap: the plan's length, with slack for the last step.
  ok(events.find((e) => e.type === 'motifEnd').time <= dur + 0.5, 'ended near its planned length');
});

test('fury: same seed and input give the same events for the mass Abuse', () => {
  const log = () => {
    const w = fugue({ armed: true, seed: 9 });
    broken(w, [0, 0, -2]);
    pawn(w, [3, 0, 0]);
    const events = press(w).concat(untilOver(w));
    return JSON.stringify(events.map((e) => ({ ...e, pos: undefined })));
  };
  eq(log(), log(), 'same events');
});

test('fury: an axe holder gets the axe\'s own ending, with no weapon swap, and keeps the axe', () => {
  const w = fugue({ armed: true });
  w.player.weapon = 'axe';
  broken(w, [0, 0, -2]);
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
    broken(w, [0, 0, -2]);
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
  broken(w, [0, 0, -2]);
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
  broken(w, [0, 0, -2]);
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
  broken(w, [0, 0, -2]);
  press(w);
  run(w, 0.5);
  abortMotif(w);
  eq(w.player.weapon, 'bow', 'bow back after restart');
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

test('vibrato: blocked damage counts to the goal, and the goal arms it only once the finale opens', () => {
  const w = vibrato();
  const rook = spawnEnemy(w, 'rook', v(0, 0, -4));
  blocking(w);
  let armedEvents = 0;
  for (let i = 0; i < GOAL.vibrato / 10; i++) {
    w.events.length = 0;
    hit(w, [0, 0, -4], 10, rook.id);
    armedEvents += count(w.events, 'motifArmed');
  }
  eq(w.motif.progress, GOAL.vibrato, 'the goal in full');
  eq(w.motif.armed, false, 'not armed: the countdown is not in its finale');
  eq(armedEvents, 0, 'no arming yet');
  w.motif.time = w.motif.duration - FINALE;
  w.events.length = 0;
  run(w, DT);
  eq(count(w.events, 'motifArmed'), 1, 'armed once, in the finale');
  ok(w.motif.armed, 'armed');
  w.events.length = 0;
  run(w, 1);
  eq(count(w.events, 'motifArmed'), 0, 'no second arming');
});

test('vibrato: a block that meets the goal in the countdown is an ordinary Abuse, and the counter needs the finale', () => {
  const w = vibrato();
  w.motif.progress = GOAL.vibrato - 12;
  const e = pawn(w, [0, 0, -2]);
  blocking(w);
  eq(hit(w, [0, 0, -2], 20, e.id), 'parried', 'blocked, no damage');
  ok(w.motif.progress >= GOAL.vibrato, 'the goal is met');
  ok(!w.motif.armed, 'not armed: the countdown is not in its finale');
  eq(e.state, 'abused', 'the pawn is Abused normally on that hit');
  eq(w.player.state, 'abuse', 'she is in the normal Abuse');
  run(w, 3);
  eq(w.motif.ending, false, 'no film after the ordinary Abuse');
  // Into the finale, the next well timed block on a pawn is the counter.
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT);
  ok(w.motif.armed, 'armed in the finale');
  const b = pawn(w, [0, 0, -2]);
  blocking(w);
  w.player.blockTime = 0;
  strike(w, b, false);
  run(w, DT);
  ok(w.motif.film, 'the counter film starts');
  eq(b.state, 'abused', 'its victim is held');
});

// ---------- Vengeful Vibrato: the counter (the finale's last blow) ----------

test('vibrato: in the finale a well timed block starts the film on the next step, for a pawn, a rook and a bishop shot', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, victim } = counterScene(type);
    eq(strike(w, victim, shot), 'parried', `${name}: parried`);
    ok(!w.motif.film, `${name}: no film on the blow itself`);
    run(w, DT);
    ok(w.motif.film && w.motif.ending, `${name}: the film starts`);
    eq(w.motif.data.finish.kind, 'vibrato', `${name}: the vibrato film`);
    eq(victim.state, 'abused', `${name}: the one she countered is held`);
  }
});

test('vibrato: in the finale an early block only stops the blow: no film, no Abuse, still armed, for a pawn, a rook and a bishop shot', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, victim } = counterScene(type);
    w.player.blockTime = guardOf(w.player).window + 0.2;   // held too long: not the click that counters
    eq(strike(w, victim, shot), 'parried', `${name}: parried`);
    if (!shot) eq(victim.state, 'flinch', `${name}: staggered`);
    run(w, DT);
    ok(!w.motif.film && !w.motif.ending, `${name}: no film`);
    ok(w.motif.armed, `${name}: still armed`);
    ok(victim.state !== 'abused', `${name}: nobody held`);
    ok(w.player.state !== 'abuse', `${name}: no Abuse`);
  }
});

test('vibrato: the one she countered loses COUNTER.victimDamage, for a pawn, a rook and a bishop shot', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, victim, all } = counterScene(type);
    const hp0 = victim.hp;
    strike(w, victim, shot);
    runFilm(w, all);
    near(hp0 - victim.hp, COUNTER.victimDamage, 1e-6, `${name}: takes the victim damage`);
    ok(victim.state !== 'dead', `${name}: alive after its 300`);
    ok(victim.state !== 'abused', `${name}: let go`);
  }
});

test('vibrato: the others within COUNTER.radius lose COUNTER.damage, and the one beyond it loses nothing, for a pawn, a rook and a bishop shot', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, near: inside, far, all } = counterScene(type);
    const hp0 = all.map((e) => e.hp);
    strike(w, all[0], shot);
    const { hurtAt } = runFilm(w, all);
    for (const e of inside) {
      near(hp0[all.indexOf(e)] - e.hp, COUNTER.damage, 1e-6, `${name}: ${e.type} inside the radius loses COUNTER.damage`);
      ok(hurtAt.has(e), `${name}: and is hurt`);
    }
    eq(far.hp, hp0[all.indexOf(far)], `${name}: outside the radius, no damage`);
    ok(!hurtAt.has(far), `${name}: outside the radius, not hurt`);
  }
});

test('vibrato: nobody is hurt before the blow lands (marks.hit), for a pawn, a rook and a bishop shot', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, all } = counterScene(type);
    strike(w, all[0], shot);
    const { hurtAt, fin } = runFilm(w, all);
    ok(fin && hurtAt.size === all.length - 1, `${name}: the four in reach are hurt`);
    for (const [e, t] of hurtAt) ok(t >= fin.marks.hit - 1e-9, `${name}: ${e.type} hurt at ${t.toFixed(3)} s, before the blow at ${fin.marks.hit} s`);
  }
});

test('vibrato: the countered one is held in front of her, COUNTER.hold away, while the blow is due', () => {
  const { w, victim } = counterScene('pawn');
  strike(w, victim, false);
  const fin = runFilmTo(w, 0);   // the first step starts the film
  while (fin.t < fin.marks.hit - 1e-9) run(w, DT);
  ok(fin.t >= fin.marks.hit - 1e-9, 'at the blow');
  const p = w.player;
  const dx = victim.pos.x - p.pos.x, dz = victim.pos.z - p.pos.z;
  near(Math.hypot(dx, dz), COUNTER.hold, 0.05, 'COUNTER.hold metres from her');
  ok(dx * p.facing.x + dz * p.facing.z > 0, 'in front of her');
});

test('vibrato: afterwards everything is clean: time 1, not staged, no hold, free, nobody abused, no pose left', () => {
  for (const [name, type, shot] of ATTACKERS) {
    const { w, all } = counterScene(type);
    strike(w, all[0], shot);
    runFilm(w, all);
    const L = name;
    ok(!w.motif, `${L}: the motif is over`);
    eq(w.timeScale, 1, `${L}: time scale`);
    eq(w.enemyTimeScale, 1, `${L}: enemy time scale`);
    eq(w.player.staged, false, `${L}: not staged`);
    eq(w.player.motifHold, null, `${L}: no hold`);
    eq(w.player.state, 'free', `${L}: free`);
    ok(!w.enemies.some((e) => e.state === 'abused'), `${L}: nobody abused`);
    ok(all.every((e) => !e.pose), `${L}: no pose left`);
  }
});

test('vibrato: the film takes no damage from a pawn or a shot while it runs, and the held one stays held', () => {
  const { w, victim } = counterScene('pawn');
  strike(w, victim, false);
  run(w, DT);
  ok(w.motif.film, 'the film runs');
  const hp = w.player.hp;
  eq(hit(w, [0, 0, -3], 20, null), 'immune', 'a pawn blow');
  eq(hit(w, [0, 0, -6], 8, 7, true), 'immune', 'a shot');
  eq(w.player.hp, hp, 'no damage');
  ok(victim.state === 'abused', 'the one countered is still held');
});

test('vibrato: the film runs to its planned length and then ends with success', () => {
  const { w, all } = counterScene('pawn');
  strike(w, all[0], false);
  const { events, fin } = runFilm(w, all);
  eq(events.find((e) => e.type === 'motifEnd').success, true, 'success');
  near(fin.t, fin.dur, DT + 1e-9, 'ended at the planned length');
});

test('vibrato: the counter is her own weapon\'s: its clip plays, and nothing is swapped', () => {
  for (const weapon of ['axe', 'polearm']) {
    const { w, all } = counterScene('pawn');
    w.player.weapon = weapon;
    strike(w, all[0], false);
    const { events } = runFilm(w, all);
    eq(events.find((e) => e.type === 'fugueClip').clip, `${weapon}_vibratoCounter`, `${weapon}: its own clip`);
    eq(count(events, 'weaponSwap'), 0, `${weapon}: no weaponSwap`);
    eq(w.player.weapon, weapon, `${weapon}: still hers`);
  }
});

test('vibrato: a clip <weapon>_vibratoCounter exists for each of the seven weapons, and for hand', () => {
  for (const id of ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'hand']) {
    ok(CLIPS[`${id}_vibratoCounter`], `${id}_vibratoCounter in CLIPS`);
  }
});

test('vibrato: Extend in the film is refused and costs nothing', () => {
  const { w, all } = counterScene('pawn');
  w.player.rage = 50;
  strike(w, all[0], false);
  run(w, DT);
  ok(w.motif.film, 'the film runs');
  const rage = w.player.rage, dur = w.motif.data.finish.dur;
  const events = run(w, DT, { pressed: { extend: true } });
  eq(count(events, 'motifExtend'), 0, 'no extend');
  eq(w.player.rage, rage, 'no Rage spent');
  eq(w.motif.data.finish.dur, dur, 'the film is not longer');
});

test('vibrato: abortMotif at 0.2 s, at 1 s (in the hum) and after the blow leaves everything clean', () => {
  const cases = [['0.2 s', () => 0.2], ['1 s, in the hum', () => 1], ['0.3 s after the blow', (f) => f.marks.hit + 0.3]];
  for (const [name, when] of cases) {
    const { w, all } = counterScene('pawn');
    strike(w, all[0], false);
    run(w, DT);
    const fin = w.motif.data.finish, at = when(fin);
    while (w.motif && fin.t < at - 1e-9) run(w, DT);
    ok(w.motif && fin.t >= at - DT, `${name}: the film is running`);
    abortMotif(w);
    ok(!w.motif, `${name}: motif gone`);
    eq(w.timeScale, 1, `${name}: time back`);
    eq(w.enemyTimeScale, 1, `${name}: enemy time back`);
    eq(w.player.staged, false, `${name}: not staged`);
    eq(w.player.motifHold, null, `${name}: no hold`);
    eq(w.player.state, 'free', `${name}: free`);
    ok(!w.enemies.some((e) => e.state === 'abused'), `${name}: nobody abused`);
    ok(all.every((e) => !e.pose), `${name}: no pose left`);
    run(w, 1);
    ok(!w.enemies.some((e) => e.state === 'abused'), `${name}: still nobody abused a second later`);
  }
});

test('vibrato: a death in the film ends the motif and releases everybody', () => {
  const { w, all } = counterScene('pawn');
  strike(w, all[0], false);
  run(w, DT);
  ok(w.motif.film, 'the film runs');
  w.player.state = 'dead';
  run(w, DT);
  eq(w.motif, null, 'ended');
  ok(!all.some((e) => e.state === 'abused'), 'released');
  eq(w.player.motifHold, null, 'hold cleared');
  eq(w.timeScale, 1, 'time back');
});

test('vibrato: same seed and input give the same events for the counter', () => {
  const log = () => {
    const { w, all } = counterScene('pawn', 9);
    strike(w, all[0], false);
    const { events } = runFilm(w, all);
    return JSON.stringify(events.map((e) => ({ ...e, pos: undefined })));
  };
  eq(log(), log(), 'same events');
});

test('vibrato: the Abuse button while armed does an ordinary Abuse on a broken enemy, and no film', () => {
  const w = vibrato({ armed: true });
  const e = broken(w, [0, 0, -2]);
  const events = press(w);
  eq(e.state, 'abused', 'the Abuse holds it');
  eq(w.player.state, 'abuse', 'she Abuses');
  eq(count(events, 'motifEnding'), 0, 'no ending');
  ok(!w.motif.film, 'no film');
  ok(w.motif.armed, 'still armed');
});

test('vibrato: the Abuse button while armed with no broken enemy does nothing and stays armed', () => {
  const w = vibrato({ armed: true });
  pawn(w, [0, 0, -2]);
  press(w);
  ok(!w.motif.ending, 'no ending');
  ok(w.motif.armed, 'still armed');
});

test('the vibrato and fury scenarios start with the motif running', () => {
  for (const s of ['motif-fury-fugue', 'motif-fury-armed', 'motif-vengeful-vibrato', 'motif-vibrato-armed']) {
    const w = createWorld({ seed: 2, scenario: s });
    ok(w.motif, `${s} runs a motif`);
  }
  const armed = createWorld({ seed: 2, scenario: 'motif-fury-armed' });
  run(armed, DT);
  ok(armed.motif.armed && armed.motif.progress === GOAL.fury, 'fury armed scenario at its goal, in the finale');
  eq(armed.enemies.some((e) => e.type === 'rook'), true, 'a rook');
  eq(armed.enemies.length, 7, 'five ring pawns, one broken pawn, one rook');
  const fury = createWorld({ seed: 2, scenario: 'motif-fury-fugue' });
  eq(fury.enemies.filter((e) => e.broken).length, 2, 'two broken pawns');
  eq(fury.enemies.length, 5, 'five pawns');
  const vib = createWorld({ seed: 2, scenario: 'motif-vibrato-armed' });
  run(vib, DT);
  ok(vib.motif.armed && vib.motif.progress === GOAL.vibrato, 'vibrato armed scenario at its goal, in the finale');
});

// ---------- Vengeful Vibrato: the flight (he goes across the board to the wall) ----------

// A counter from p at a pawn at q (she faces it and blocks the blow). Returns the world, the victim and the film's plan.
function counterFrom(p, q, seed = 1) {
  const w = vibrato({ armed: true, seed });
  w.player.pos.x = p[0]; w.player.pos.z = p[1];
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  w.player.facing = v((q[0] - p[0]) / d, 0, (q[1] - p[1]) / d);
  const victim = spawnEnemy(w, 'pawn', v(q[0], 0, q[1]));
  victim.hp = 1000;
  victim.maxHp = 1000;
  blocking(w);
  strike(w, victim, false);
  run(w, DT);
  return { w, victim, fin: w.motif.data.finish };
}

test('vibrato flight: from the middle, a corner and right beside a wall facing it, he flies COUNTER.room, or the most there is', () => {
  const cases = [[[0, 0], [0, -6]], [[58, 58], [52, 52]], [[58, 0], [60, 0]]];
  for (const [p, q] of cases) {
    const { w, victim, fin } = counterFrom(p, q);
    const c = v(p[0], 0, p[1]);
    runFilmTo(w, fin.marks.crash - 0.02);
    const best = flightWay(c, v(w.player.facing.x, 0, w.player.facing.z));
    const flown = Math.hypot(victim.pos.x - c.x, victim.pos.z - c.z);
    ok(flown >= Math.min(COUNTER.room, best.room) - 0.5, `from ${p}: flew ${flown.toFixed(1)} m, room ${best.room.toFixed(1)}`);
  }
});

test('vibrato flight: he ends about COUNTER.wall m up, within 2 m of the wall', () => {
  const { w, victim, fin } = counterFrom([0, 0], [0, -6]);
  runFilmTo(w, fin.marks.crash - 0.02);
  ok(Math.max(Math.abs(victim.pos.x), Math.abs(victim.pos.z)) >= TUNING.arena.half - 2, 'within 2 m of the wall');
  near(victim.pos.y - groundAt(w, victim.pos.x, victim.pos.z), COUNTER.wall, 0.6, 'about COUNTER.wall m up');
  near(fin.crashAt.y - groundAt(w, fin.crashAt.x, fin.crashAt.z), COUNTER.wall, 1e-6, 'the plan keeps the crash height');
});

test('vibrato flight: he never goes under the ground, sampled every step from the blow to the crash', () => {
  const { w, victim, fin } = counterFrom([0, 0], [0, -6]);
  // From where he hung (COUNTER.high[0]) up to 0.9 m in the slow first moment, with no jump, and never lower after it.
  let lowest = Infinity, first = Infinity, jump = 0, y0 = null;
  while (w.motif && fin.t < fin.marks.crash) {
    run(w, DT);
    if (fin.t > fin.marks.hit - 0.1 && fin.t < fin.marks.crash && victim.state === 'abused') {
      const up = victim.pos.y - groundAt(w, victim.pos.x, victim.pos.z);
      if (fin.t > fin.marks.hit + COUNTER.slowFor) lowest = Math.min(lowest, up); else first = Math.min(first, up);
      if (y0 !== null && fin.t < fin.marks.hit + COUNTER.slowFor) jump = Math.max(jump, Math.abs(victim.pos.y - y0));
      y0 = victim.pos.y;
    }
  }
  ok(lowest >= 0.85, `lowest over the floor ${lowest.toFixed(3)}`);
  ok(first >= COUNTER.high[0] - 0.05, `lowest as the blow lands ${first.toFixed(3)}`);
  ok(jump < 0.3, `biggest jump as the blow lands ${jump.toFixed(3)}`);
});

test('vibrato flight: a statue in the way breaks', () => {
  const { w, fin } = counterFrom([0, 0], [0, -6]);
  if (!w.field) w.field = { hills: [], pads: [], statues: [] };
  const kind = Object.keys(STATUES.kinds)[0];
  const s = { id: 900, x: fin.way.x * 20, z: fin.way.z * 20, kind, dark: false, ...STATUES.kinds[kind], r: 1.5, h: 30, hp: STATUES.hp, brokenAt: null };
  w.field.statues.push(s);
  runFilmTo(w, fin.marks.crash + 0.01);
  ok(s.brokenAt !== null, 'the statue on the way broke');
});

test('vibrato flight: flightWay turns as little as it can, and its normal points back into the board for all four walls', () => {
  const c = v(0, 0, 0);
  const cases = [[[1, 0, 0], [-1, 0, 0]], [[-1, 0, 0], [1, 0, 0]], [[0, 0, 1], [0, 0, -1]], [[0, 0, -1], [0, 0, 1]]];
  for (const [fwd, normal] of cases) {
    const r = flightWay(c, v(fwd[0], fwd[1], fwd[2]));
    ok(r.room >= COUNTER.room, 'room');
    near(r.way.x, fwd[0], 1e-9, 'straight on, no turn');
    near(r.way.z, fwd[2], 1e-9, 'straight on, no turn');
    near(r.normal.x, normal[0], 1e-9, 'normal x');
    near(r.normal.z, normal[2], 1e-9, 'normal z');
  }
  // Right beside the +x wall facing it: the way turns off it, as little as possible, and the normal is right.
  const beside = flightWay(v(60, 0, 0), v(1, 0, 0));
  ok(beside.room >= COUNTER.room, 'beside a wall: room found');
  ok(Math.abs(Math.atan2(beside.way.z, beside.way.x)) >= 0.3, 'turned off the wall');
  ok(Math.abs(Math.atan2(beside.way.z, beside.way.x)) <= 1.8 + 1e-9, 'turned no more than needed');
});

test('vibrato flight: an abort in the flight leaves nobody abused, and he comes down', () => {
  const { w, victim, fin } = counterFrom([0, 0], [0, -6]);
  runFilmTo(w, fin.marks.hit + 0.5);
  ok(victim.state === 'abused', 'held in the flight');
  ok(victim.pos.y - groundAt(w, victim.pos.x, victim.pos.z) > 0.5, 'in the air');
  abortMotif(w);
  ok(!w.enemies.some((e) => e.state === 'abused'), 'nobody abused');
  for (let i = 0; i < 3 / DT; i++) run(w, DT);
  ok(victim.pos.y - groundAt(w, victim.pos.x, victim.pos.z) < 0.2, `down on the floor, y ${victim.pos.y.toFixed(2)}`);
});

test('vibrato flight: the film is the same length whatever the way, and nobody is hurt before the crash', () => {
  const a = counterFrom([0, 0], [0, -6]);
  const b = counterFrom([58, 58], [52, 52]);
  eq(a.fin.dur, a.fin.marks.hit + COUNTER.after, 'length from the middle');
  eq(b.fin.dur, b.fin.marks.hit + COUNTER.after, 'length from a corner');
  const hp0 = a.victim.hp;
  let early = false;
  while (a.w.motif && a.fin.t < a.fin.marks.crash - 1e-9) {
    run(a.w, DT);
    if (a.victim.hp < hp0 - 1e-9) early = true;
  }
  ok(!early, 'the victim takes nothing before the crash');
  eq(a.fin.marks.crash, a.fin.marks.hit + COUNTER.slowFor + COUNTER.flight, 'the crash mark');
});

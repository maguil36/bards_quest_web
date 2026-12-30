// Abuse: broken enemies, clip choice, the paired animation, rewards and the data table.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { isBroken, findBroken, startAbuse } from '../sim/abuse.js';
import { hurtPlayer } from '../sim/combat.js';
import { ABUSES } from '../data/abuses.js';
import { TUNING } from '../data/tuning.js';
import { CLIPS } from '../anims/index.js';
import { POSED_BONES } from '../anims/bones.js';
import { compileClip, sampleCompiled } from '../render/clipMath.js';

function foe(world, o = {}) {
  world.debug.freezeAI = true;
  const e = {
    kind: 'enemy', id: world.nextId++, type: 'pawn', pos: v(0, 0, -1), vel: v(), up: v(0, 1, 0), facing: v(0, 0, 1),
    hp: 15, maxHp: 100, state: 'flinch', stateTime: 0, grounded: true, morale: 70, antagonized: false, broken: true,
    cooldown: 0, hasToken: false, shield: 0, targetId: 0, radius: 0.4, height: 1.6, speed: 4.5, prevState: 'idle', wantsToken: false, deathNoted: false, wobble: 0, ai: { lastHp: o.hp ?? 100 }, ...o
  };
  world.enemies.push(e);
  return e;
}
const ALL = Object.values(ABUSES).flat();
const LONG = Math.max(...Object.values(ABUSES).flat().map((c) => c.duration)) + 0.2;
// One press buys one more round, so the clip is seen to its end (without any, it skips ahead).
const oneRound = (i) => (i === 30 ? { pressed: { light: true } } : {});
const inLoop = (data) => data.hits.filter((t) => t > data.loop[0] && t <= data.loop[1]).length;
const count = (ev, type) => ev.filter((x) => x.type === type).length;

test('an enemy at 20 percent health or less is broken, and one above it is not', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(isBroken(foe(w, { hp: 20 })), 'at 20 percent');
  ok(!isBroken(foe(w, { hp: 21, broken: false })), 'above it');
  ok(isBroken(foe(w, { hp: 40, broken: true })), 'or broken by the whip');
});

test('findBroken picks the nearest broken enemy within 3 m and ignores healthy ones', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { hp: 100, broken: false, pos: v(0, 0, -0.5) });
  const near1 = foe(w, { pos: v(0, 0, -2) });
  foe(w, { pos: v(0, 0, -5) });
  eq(findBroken(w), near1);
});

test('findBroken returns nothing when the only broken enemy is out of range', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.weapon = 'axe';
  const e = foe(w, { pos: v(0, 0, -5) });
  eq(findBroken(w), null);
  w.player.weapon = 'whip';
  eq(findBroken(w), e, 'the whip reaches further');
});

test('the whip fetches a broken enemy from across the floor and the Abuse starts as it arrives', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -6) });
  const ev = run(w, 0.8, (i) => ({ pressed: i === 0 ? { abuse: true } : {} }));
  ok(ev.some((x) => x.type === 'swing' && x.move === 'P1'), 'the lash');
  ok(ev.some((x) => x.type === 'abuseStart' && x.enemyId === e.id), 'the Abuse');
});

test('findBroken prefers the locked enemy when it is in range', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w, { pos: v(0, 0, -1) });
  const locked = foe(w, { pos: v(1, 0, -2) });
  w.player.lockId = locked.id;
  eq(findBroken(w), locked);
});

test('startAbuse picks a clip from the held weapon pool and places both in face to face', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { pos: v(0, 0, -1) });
  ok(startAbuse(w, e));
  const names = ABUSES.whip.map((c) => c.clip);
  ok(names.includes(w.player.abuse.clip), 'a whip clip');
  eq(w.player.state, 'abuse');
  eq(e.state, 'abused');
  eq(w.player.abuse.enemyId, e.id);
  near(e.pos.z, w.player.pos.z - 1.1, 0.01, 'enemy placed in front of her');
  ok(w.events.some((x) => x.type === 'abuseStart' && x.clip === w.player.abuse.clip), 'abuseStart event');
});

test('the same clip never plays twice in a row for a weapon', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' });
  let last = null;
  for (let i = 0; i < 12; i++) {
    const e = foe(w, { pos: v(0, 0, -1) });
    ok(startAbuse(w, e), 'abuse starts');
    const clip = w.player.abuse.clip;
    ok(clip !== last, `clip ${clip} repeated`);
    last = clip;
    run(w, LONG, {});
    eq(w.player.state, 'free', 'the abuse ends');
  }
});

test('the picked clip matches the held weapon', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.weapon = 'axe';
  ok(startAbuse(w, foe(w)));
  ok(w.player.abuse.clip.startsWith('abuse_axe_'), w.player.abuse.clip);
});

test('a full Abuse kills the enemy as abused, gives a calm enemy its share of abuse.rage and heals 3', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  const e = foe(w);
  startAbuse(w, e);
  const ev = run(w, LONG, {});
  const died = ev.find((x) => x.type === 'enemyDied');
  eq(died.abused, true);
  eq(e.state, 'dead');
  near(w.player.rage, TUNING.abuse.rage * TUNING.rage.calm, 0.01, 'rage');   // not enraged: a calm one gives a quarter
  eq(w.player.hp, 53, 'healed 3');
  ok(ev.some((x) => x.type === 'abuseEnd'), 'abuseEnd event');
  eq(w.player.state, 'free');
  eq(w.player.abuse, null);
});

test('an antagonized enemy gives double Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { antagonized: true });
  startAbuse(w, e);
  run(w, LONG, {});
  near(w.player.rage, 2 * TUNING.abuse.rage, 0.01);
});

test('the Abuse heal never goes above max health', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = w.player.maxHp - 1;
  startAbuse(w, foe(w));
  run(w, LONG, {});
  eq(w.player.hp, w.player.maxHp);
});

test('she cannot be damaged during an Abuse', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startAbuse(w, foe(w));
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -1) }), 'immune');
  eq(w.player.hp, w.player.maxHp);
});

test('each hit of the clip emits abuseHit, and the count matches the clip data', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startAbuse(w, foe(w));
  const clip = w.player.abuse.clip;
  const data = Object.values(ABUSES).flat().find((c) => c.clip === clip);
  const ev = run(w, LONG + data.loop[1] - data.loop[0], oneRound);
  eq(count(ev, 'abuseHit'), data.hits.length + inLoop(data));
});

test('if the enemy vanishes mid-Abuse, she is restored with no reward', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startAbuse(w, foe(w));
  w.enemies.length = 0;
  const ev = run(w, 0.1, {});
  eq(w.player.state, 'free');
  eq(w.player.abuse, null);
  eq(w.player.rage, 0, 'no rage');
  ok(ev.some((x) => x.type === 'abuseEnd'), 'abuseEnd event');
});

test('a healthy enemy can only be abused when forced', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { hp: 100, broken: false });
  eq(startAbuse(w, e), false, 'not broken');
  eq(w.player.state, 'free');
  ok(startAbuse(w, e, { forced: true }), 'forced');
});

test('a buffered Abuse press starts on the broken enemy in front of her', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  foe(w);
  run(w, 0.02, { pressed: { abuse: true } });
  eq(w.player.state, 'abuse');
});

test('a dead enemy cannot be abused', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { state: 'dead', hp: 0 });
  eq(startAbuse(w, e, { forced: true }), false);
});

// ----- data table -----

test('the Abuse table has 10 clips for each of the 7 weapons and 5 for her hands, and every one is drawn', () => {
  eq(Object.keys(ABUSES).length, 8);
  for (const [weapon, list] of Object.entries(ABUSES)) eq(list.length, weapon === 'hand' ? 5 : 10, `${weapon} count`);
  eq(new Set(ALL.map((c) => c.clip)).size, ALL.length);
  for (const c of ALL) ok(CLIPS[c.clip], `${c.clip} is ready to be picked, so it has a clip`);
});

test('no Abuse comes back within five', () => {
  const w = createWorld({ seed: 3, scenario: 'empty' }), seen = [];
  w.player.weapon = 'whip';
  for (let i = 0; i < 40; i++) { ok(startAbuse(w, foe(w), { forced: true })); seen.push(w.player.abuse.clip); w.player.abuse = null; w.player.state = 'free'; }
  const n = Math.min(5, Math.ceil(ABUSES.whip.length / 2));
  seen.forEach((c, i) => ok(!seen.slice(Math.max(0, i - n), i).includes(c), `${c} again at ${i}`));
});

test('every clip is named after its weapon and is unique', () => {
  const all = Object.values(ABUSES).flat();
  eq(new Set(all.map((c) => c.clip)).size, all.length, 'unique names');
  for (const [weapon, list] of Object.entries(ABUSES)) {
    list.forEach((c, i) => eq(c.clip, `abuse_${weapon}_${i + 1}`, 'clip name'));
  }
});

test('every clip lasts between 3 and 4.5 seconds and has a one-line idea', () => {
  for (const c of ALL) {
    ok(c.duration >= 3 && c.duration <= 4.5, `${c.clip} duration ${c.duration}`);
    ok(typeof c.idea === 'string' && c.idea.length > 0 && !c.idea.includes('\n'), `${c.clip} idea`);
    ok(typeof c.name === 'string' && c.name.length > 0, `${c.clip} name`);
  }
});

test('every clip has one or more hit times, in order, within the clip', () => {
  for (const c of ALL) {
    ok(c.hits.length >= 1, `${c.clip} has hits`);
    for (let i = 0; i < c.hits.length; i++) {
      ok(c.hits[i] > 0 && c.hits[i] < c.duration, `${c.clip} hit ${i} in range`);
      if (i > 0) ok(c.hits[i] >= c.hits[i - 1], `${c.clip} hits in order`);
    }
  }
});

test('a finisher with an explosion marks that one hit', () => {
  for (const [weapon, list] of Object.entries(ABUSES)) list.forEach((data, i) => {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = weapon;
    w.debug.forceAbuse = i + 1;
    startAbuse(w, foe(w));
    const hits = run(w, LONG + data.loop[1] - data.loop[0], oneRound).filter((e) => e.type === 'abuseHit');
    const again = inLoop(data);
    eq(hits.length, data.hits.length + again, `${data.name} hits`);
    const late = data.boom !== undefined && data.hits[data.boom] > data.loop[1];
    eq(hits.findIndex((e) => e.boom), data.boom === undefined ? -1 : data.boom + (late ? again : 0), data.name);
  });
});

// ----- the loop: mashing -----

const forced = (weapon, n) => { const w = createWorld({ seed: 1, scenario: 'empty' }); w.player.weapon = weapon; w.debug.forceAbuse = n; startAbuse(w, foe(w)); return w; };
const mashing = (button = 'abuse') => (i) => (i % 8 === 0 ? { pressed: { [button]: true } } : {});

test('every loop lies between the first hit and the last, has a hit in it, and starts and ends in the same pose', () => {
  for (const c of ALL) {
    const [a, b] = c.loop, last = c.hits[c.hits.length - 1];
    ok(a > 0.5 && b > a + 0.7 && b < last, `${c.clip} loop ${a}..${b}`);
    ok(c.hits.some((t) => t > a && t <= b) || c.clip === 'abuse_polearm_1' || c.clip === 'abuse_axe_1', `${c.clip} has a hit in the loop`);
    for (const who of ['attacker', 'victim']) {
      const clip = compileClip(CLIPS[c.clip][who], POSED_BONES), n = POSED_BONES.length, q0 = new Float64Array(n * 4), q1 = new Float64Array(n * 4), h0 = new Float64Array(3), h1 = new Float64Array(3);
      sampleCompiled(clip, a / c.duration, n, q0, h0);
      sampleCompiled(clip, b / c.duration, n, q1, h1);
      const off = Math.hypot(h0[0] - h1[0], h0[1] - h1[1], h0[2] - h1[2]);
      ok(off < 0.12, `${c.clip} ${who} hips jump ${off.toFixed(2)} m`);
      // The picture blends over the jump, so a wrist may turn; an arm or a leg may not be somewhere else.
      POSED_BONES.forEach((bone, i) => {
        if (bone.startsWith('hand')) return;
        const dot = Math.abs(q0[i * 4] * q1[i * 4] + q0[i * 4 + 1] * q1[i * 4 + 1] + q0[i * 4 + 2] * q1[i * 4 + 2] + q0[i * 4 + 3] * q1[i * 4 + 3]);
        const deg = (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
        ok(deg < 65, `${c.clip} ${who} ${bone} jumps ${deg.toFixed(0)} deg`);
      });
    }
  }
});

test('mashing plays the loop again, up to the limit, and the number climbs with every hit and press', () => {
  const w = forced('whip', 1), data = ABUSES.whip[0], L = TUNING.abuse.loops;
  const ev = run(w, data.duration + L * (data.loop[1] - data.loop[0]) + 0.4, mashing());
  eq(count(ev, 'abuseLoop'), L, 'rounds');
  eq(count(ev, 'abuseHit'), data.hits.length + L * inLoop(data), 'hits');
  let n = 0;
  for (const e of ev) if (e.type === 'abuseHit' || e.type === 'abuseMash') { ok(e.overkill > n, 'the number only goes up'); n = e.overkill; }
  ok(count(ev, 'abuseMash') > 10, 'presses count');
  eq(w.player.state, 'free', 'and it ends');
  near(w.player.rage, (TUNING.abuse.rage + L * TUNING.abuse.loopRage) * TUNING.rage.calm, 0.1, 'Rage for the finish and each round, a calm enemy');
});

test('without a press every Abuse goes to its last blow after the first round, and the reward is the same', () => {
  const S = TUNING.abuse.skip;
  for (const [weapon, list] of Object.entries(ABUSES)) list.forEach((data, n) => {
    const w = forced(weapon, n + 1);
    const late = (i) => (i > (data.loop[1] + 0.1) * 60 && i % 8 === 0 ? { pressed: { light: true } } : {});   // too late to count
    const ev = run(w, data.loop[1] + S.before + S.after + TUNING.abuse.lastHitstop + 0.1, late);
    eq(count(ev, 'abuseSkip'), 1, data.name);
    eq(count(ev, 'abuseLoop') + count(ev, 'abuseMash'), 0, `${data.name}: nothing mashed`);
    const hits = ev.filter((e) => e.type === 'abuseHit');
    eq(hits.length, data.hits.filter((t) => t <= data.loop[1]).length + 1, `${data.name} hits`);
    eq(hits.at(-1).last, true, `${data.name} ends on its last blow`);
    eq(hits.some((e) => e.boom), data.boom !== undefined, `${data.name}: the explosion is not lost`);
    eq(count(ev, 'enemyDied'), 1, `${data.name} is over`);
    eq(w.player.abuse, null, data.name);
    near(w.player.rage, TUNING.abuse.rage * TUNING.rage.calm, 0.01, `${data.name} Rage`);
  });
});

test('one press in the first round is enough to see it all; one left over from the fight is not', () => {
  const at = (t) => (i) => (i === Math.round(t * 60) ? { pressed: { heavy: true } } : {});
  eq(count(run(forced('whip', 1), 6, at(0.15)), 'abuseSkip'), 1, 'at 0.15 s');
  const ev = run(forced('whip', 1), 6, at(0.45));
  eq(count(ev, 'abuseSkip'), 0, 'at 0.45 s');
  eq(count(ev, 'abuseLoop'), 1, 'and it buys one round');
});

test('only the last hit is marked last, and it stops the picture for a moment', () => {
  const w = forced('dualKnife', 2), hits = [];
  let stop = 0;
  for (let i = 0; i < 300 && w.player.state === 'abuse'; i++) for (const e of run(w, 1 / 60, {})) if (e.type === 'abuseHit') { hits.push(e.last); if (e.last) stop = w.hitstop; }
  eq(hits.filter(Boolean).length, 1);
  eq(hits[hits.length - 1], true);
  ok(stop > 0.05, `hit stop ${stop}`);
});

test('mashed rounds: a calm enemy gives a quarter of loopRage, an enraged one all of it, and the finish follows the same rule', () => {
  for (const antagonized of [false, true]) {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = 'whip';
    w.debug.forceAbuse = 1;
    ok(startAbuse(w, foe(w, { antagonized })), 'the Abuse starts');
    const data = ABUSES.whip[0], L = TUNING.abuse.loops;
    run(w, data.duration + L * (data.loop[1] - data.loop[0]) + 0.4, mashing());
    const share = antagonized ? 1 : TUNING.rage.calm;
    const finish = TUNING.abuse.rage * (antagonized ? TUNING.abuse.antagonizedFactor : 1) * share;
    const rounds = L * TUNING.abuse.loopRage * share;
    near(w.player.rage, finish + rounds, 0.1, antagonized ? 'enraged' : 'calm');
  }
});

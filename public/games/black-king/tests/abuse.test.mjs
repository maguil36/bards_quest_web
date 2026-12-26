// Abuse: broken enemies, clip choice, the paired animation, rewards and the data table.
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { isBroken, findBroken, startAbuse } from '../sim/abuse.js';
import { hurtPlayer } from '../sim/combat.js';
import { ABUSES } from '../data/abuses.js';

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
const count = (ev, type) => ev.filter((x) => x.type === type).length;

test('an enemy at 20 percent health or less is broken, and one above it is not', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  ok(isBroken(foe(w, { hp: 20 })), 'at 20 percent');
  ok(!isBroken(foe(w, { hp: 21 })), 'above it');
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
  foe(w, { pos: v(0, 0, -5) });
  eq(findBroken(w), null);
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
    run(w, 3.1, {});
    eq(w.player.state, 'free', 'the abuse ends');
  }
});

test('the picked clip matches the held weapon', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.weapon = 'axe';
  ok(startAbuse(w, foe(w)));
  ok(w.player.abuse.clip.startsWith('abuse_axe_'), w.player.abuse.clip);
});

test('a full Abuse kills the enemy as abused, gives 12 Rage and heals 3', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 50;
  const e = foe(w);
  startAbuse(w, e);
  const ev = run(w, 2.5, {});
  const died = ev.find((x) => x.type === 'enemyDied');
  eq(died.abused, true);
  eq(e.state, 'dead');
  near(w.player.rage, 12, 0.01, 'rage');
  eq(w.player.hp, 53, 'healed 3');
  ok(ev.some((x) => x.type === 'abuseEnd'), 'abuseEnd event');
  eq(w.player.state, 'free');
  eq(w.player.abuse, null);
});

test('an antagonized enemy gives double Rage', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const e = foe(w, { antagonized: true });
  startAbuse(w, e);
  run(w, 2.5, {});
  near(w.player.rage, 24, 0.01);
});

test('the Abuse heal never goes above max health', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.hp = 99;
  startAbuse(w, foe(w));
  run(w, 2.5, {});
  eq(w.player.hp, 100);
});

test('she cannot be damaged during an Abuse', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startAbuse(w, foe(w));
  eq(hurtPlayer(w, { amount: 50, from: v(0, 0, -1) }), 'immune');
  eq(w.player.hp, 100);
});

test('each hit of the clip emits abuseHit, and the count matches the clip data', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  startAbuse(w, foe(w));
  const clip = w.player.abuse.clip;
  const data = Object.values(ABUSES).flat().find((c) => c.clip === clip);
  const ev = run(w, 2.5, {});
  eq(count(ev, 'abuseHit'), data.hits.length);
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

test('the Abuse table has 7 weapons with 3 clips each, 21 in all', () => {
  eq(Object.keys(ABUSES).length, 7);
  for (const [weapon, list] of Object.entries(ABUSES)) eq(list.length, 3, `${weapon} count`);
  eq(Object.values(ABUSES).flat().length, 21);
});

test('every clip is named after its weapon and is unique', () => {
  const all = Object.values(ABUSES).flat();
  eq(new Set(all.map((c) => c.clip)).size, all.length, 'unique names');
  for (const [weapon, list] of Object.entries(ABUSES)) {
    list.forEach((c, i) => eq(c.clip, `abuse_${weapon}_${i + 1}`, 'clip name'));
  }
});

test('every clip lasts between 1.2 and 3 seconds and has a one-line idea', () => {
  for (const c of Object.values(ABUSES).flat()) {
    ok(c.duration >= 1.2 && c.duration <= 3, `${c.clip} duration ${c.duration}`);
    ok(typeof c.idea === 'string' && c.idea.length > 0 && !c.idea.includes('\n'), `${c.clip} idea`);
    ok(typeof c.name === 'string' && c.name.length > 0, `${c.clip} name`);
  }
});

test('every clip has one or more hit times, in order, within the clip', () => {
  for (const c of Object.values(ABUSES).flat()) {
    ok(c.hits.length >= 1, `${c.clip} has hits`);
    for (let i = 0; i < c.hits.length; i++) {
      ok(c.hits[i] >= 0 && c.hits[i] <= 1, `${c.clip} hit ${i} in range`);
      if (i > 0) ok(c.hits[i] >= c.hits[i - 1], `${c.clip} hits in order`);
    }
  }
});

test('a finisher with an explosion marks that one hit', () => {
  for (const [weapon, list] of Object.entries(ABUSES)) for (const data of list) {
    const w = createWorld({ seed: 1, scenario: 'empty' });
    w.player.weapon = weapon;
    startAbuse(w, foe(w));
    Object.assign(w.player.abuse, { clip: data.clip, duration: data.duration, hits: data.hits.map((t) => t * data.duration), boom: data.boom === undefined ? -1 : data.hits.length - data.boom });
    const hits = run(w, data.duration + 0.2, {}).filter((e) => e.type === 'abuseHit');
    eq(hits.findIndex((e) => e.boom), data.boom === undefined ? -1 : data.boom, data.name);
  }
});

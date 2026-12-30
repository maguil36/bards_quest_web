// quests.test.mjs: Alexis's quests. The data (data/quests.js), the counting and the saving of ui/questLog.js, and four steps
// played through the real sim: a taunt, a rook knocked out, a rocket on the recoil, the ceiling.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld, step, emptyInput } from '../sim/world.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { damageEnemy } from '../sim/combat.js';
import { v } from '../sim/vec.js';
import { TUNING } from '../data/tuning.js';
import { QUESTS } from '../data/quests.js';
import { CONTROLS } from '../data/controls.js';
import { createQuestLog, QUESTS_KEY } from '../ui/questLog.js';

const is = (type) => (e) => e.type === type;
const ev = (type, extra = {}) => ({ type, ...extra });

// Two small quests for the counting. Small: step one needs an a, step two three b, step three two different ids.
// Other: step one needs an o.
const SMALL = [{
  id: 'small', name: 'Small',
  steps: [
    { name: 'one', text: 'Do one', when: is('a') },
    { name: 'two', text: 'Do three b', count: 3, when: is('b') },
    { name: 'three', text: 'Do two ids', count: 2, each: true, when: (e) => e.id },
    { name: 'four', text: 'Do four', when: is('d') },
    { name: 'five', text: 'Do five', when: is('e') }
  ]
}, {
  id: 'other', name: 'Other',
  steps: [{ name: 'only', text: 'Do it', when: is('o') }, { name: 'last', text: 'Then this', when: is('z') }]
}];

// A storage that keeps what it is given, and records every key it is asked for. `initial` is saved data (an object or text).
function memStorage(initial = null) {
  const kept = initial === null ? {} : { [QUESTS_KEY]: typeof initial === 'string' ? initial : JSON.stringify(initial) };
  const seen = { gets: [], sets: [] };
  return {
    seen,
    kept,
    getItem(k) { seen.gets.push(k); return kept[k] ?? null; },
    setItem(k, val) { seen.sets.push(k); kept[k] = val; }
  };
}
const saved = (storage) => JSON.parse(storage.kept[QUESTS_KEY]);
const stepOf = (log, id) => log.view().find((q) => q.id === id).at;

// A world for the sim, with the enemies frozen where they stand.
function fresh(weapon = 'whip') {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  w.debug.freezeAI = true;
  w.player.weapon = weapon;
  return w;
}

test('the data: seven quests of five steps, unique ids, every step has a name, a text and a rule', () => {
  eq(QUESTS.length, 7, 'quests');
  eq(new Set(QUESTS.map((q) => q.id)).size, 7, 'unique ids');
  for (const q of QUESTS) {
    eq(q.steps.length, 5, `${q.id} steps`);
    for (const s of q.steps) ok(s.name && s.text && typeof s.when === 'function', `${q.id}: ${s.name}`);
  }
});

test('the data: every {id} in a quest text is a control, and no text has an em dash', () => {
  const ids = new Set(CONTROLS.map((c) => c.id));
  for (const q of QUESTS) {
    ok(!q.name.includes('\u2014'), `em dash in "${q.name}"`);
    for (const s of q.steps) {
      ok(!s.name.includes('\u2014'), `em dash in "${s.name}"`);
      ok(!s.text.includes('\u2014'), `em dash in "${s.text}"`);
      for (const m of s.text.matchAll(/\{(\w+)\}/g)) ok(ids.has(m[1]), `unknown control {${m[1]}} in "${s.text}"`);
    }
  }
});

test('an event that matches the current step finishes it, and the notice says so', () => {
  const log = createQuestLog(null, SMALL);
  const done = log.handle([ev('a')], {});
  eq(done.length, 1, 'one step finished');
  eq(JSON.stringify(done[0]), JSON.stringify({ quest: 'Small', step: 'one', at: 1, total: 5 }), 'the notice');
  eq(stepOf(log, 'small'), 1, 'on to step two');
});

test('a counted step finishes at its count and not before', () => {
  const log = createQuestLog(null, SMALL);
  log.handle([ev('a')], {});
  eq(log.handle([ev('b'), ev('b')], {}).length, 0, 'two of three');
  eq(log.view()[0].text, 'Step 2: Do three b (2/3)', 'the bracket counts');
  eq(log.handle([ev('b')], {}).length, 1, 'the third one');
  eq(stepOf(log, 'small'), 2);
});

test('an each step counts a name once: the same id twice is one', () => {
  const log = createQuestLog(null, SMALL);
  log.handle([ev('a')], {});
  log.handle([ev('b'), ev('b'), ev('b')], {});
  eq(log.handle([ev('x', { id: 'p' }), ev('x', { id: 'p' })], {}).length, 0, 'the same name twice');
  eq(log.view()[0].text, 'Step 3: Do two ids (1/2)', 'one counted');
  eq(log.handle([ev('x', { id: 'q' })], {}).length, 1, 'a second name');
});

test('only the current step counts: an event for a later step does nothing yet', () => {
  const log = createQuestLog(null, SMALL);
  eq(log.handle([ev('d'), ev('b'), ev('b'), ev('b')], {}).length, 0);
  eq(stepOf(log, 'small'), 0);
});

test('one step per quest per call: the next step does not count in the same call', () => {
  const log = createQuestLog(null, SMALL);
  const done = log.handle([ev('a'), ev('b'), ev('b'), ev('b')], {});
  eq(done.length, 1, 'only the first step finished');
  eq(log.view()[0].text, 'Step 2: Do three b (0/3)', 'the b events did not count');
});

test('a finished quest takes no more events, and its text is empty', () => {
  const log = createQuestLog(null, SMALL);
  const events = [ev('a'), ev('b'), ev('b'), ev('b'), ev('x', { id: 1 }), ev('x', { id: 2 }), ev('d'), ev('e')];
  let finished = 0;
  for (const e of events) finished += log.handle([e], {}).length;
  eq(finished, 5, 'five steps');
  eq(log.view()[0].done, true);
  eq(log.view()[0].text, '');
  eq(log.handle([ev('e')], {}).length, 0, 'nothing more');
});

test('the progress is saved as JSON under its own key, and loads back', () => {
  const storage = memStorage();
  const log = createQuestLog(storage, SMALL);
  log.handle([ev('a')], {});
  log.handle([ev('b'), ev('b')], {});
  eq(JSON.stringify(saved(storage)), JSON.stringify({ small: { step: 1, n: 2, seen: [] }, other: { step: 0, n: 0, seen: [] } }));
  eq(createQuestLog(storage, SMALL).view()[0].text, 'Step 2: Do three b (2/3)', 'the same place after a reload');
});

test('nothing is written when no event counted', () => {
  const storage = memStorage();
  createQuestLog(storage, SMALL).handle([ev('nothing')], {});
  eq(storage.seen.sets.length, 0);
});

test('bad saved data: unknown quests and bad values are ignored, and nothing throws', () => {
  const storage = memStorage({ small: { step: 1.5, n: -3, seen: 'x' }, other: 'no', ghost: { step: 1 } });
  const log = createQuestLog(storage, SMALL);
  eq(log.view()[0].at, 0, 'a fraction is no step');
  eq(log.view()[0].text, 'Step 1: Do one', 'n and seen start fresh too');
  eq(log.view()[1].at, 0, 'a quest saved as text starts over');
  eq(log.view().length, 2, 'the ghost is not a quest');

  eq(createQuestLog(memStorage({ small: { step: 99, n: 0, seen: [] } }), SMALL).view()[0].at, 5, 'a step past the end is the end');
  eq(createQuestLog(memStorage('{not json'), SMALL).view()[0].at, 0, 'broken JSON starts over');
  const seen = createQuestLog(memStorage({ small: { step: 2, n: 0, seen: ['p', 4] } }), SMALL);
  eq(seen.view()[0].at, 2);
  eq(seen.handle([ev('x', { id: 'p' })], {}).length, 0, 'a saved name is already seen');
  eq(seen.handle([ev('x', { id: 'r' })], {}).length, 1, 'a new name is the second one');
});

test('a storage that throws goes on without saving, and loads as nothing', () => {
  const broken = {
    getItem() { throw new Error('private mode'); },
    setItem() { throw new Error('full'); }
  };
  const log = createQuestLog(broken, SMALL);
  eq(log.view()[0].at, 0);
  eq(log.handle([ev('a')], {}).length, 1, 'the step still finishes');
  eq(stepOf(log, 'small'), 1);
});

test('null storage keeps nothing, and the log works', () => {
  const log = createQuestLog(null, SMALL);
  eq(log.handle([ev('a')], {}).length, 1);
  eq(createQuestLog(null, SMALL).view()[0].at, 0, 'a new log starts over');
});

test('the log only ever reads and writes its own key', () => {
  const storage = memStorage();
  const log = createQuestLog(storage, SMALL);
  log.handle([ev('a')], {});
  createQuestLog(storage, SMALL);
  ok(storage.seen.gets.length > 0 && storage.seen.sets.length > 0, 'it did save and load');
  ok(storage.seen.gets.concat(storage.seen.sets).every((k) => k === QUESTS_KEY), 'other keys untouched');
  eq(QUESTS_KEY, 'mspa:black-king:quests');
});

test('view() lists every quest in data order, with the steps and the current line', () => {
  const log = createQuestLog(null, SMALL);
  const [a, b] = log.view();
  eq(a.id, 'small'); eq(a.name, 'Small'); eq(a.total, 5); eq(a.at, 0); eq(a.done, false);
  eq(a.steps.join(','), 'one,two,three,four,five');
  eq(a.text, 'Step 1: Do one', 'a count of one has no bracket');
  eq(b.id, 'other');
  eq(log.handle([ev('a')], {}).length, 1);
  eq(log.view()[0].text, 'Step 2: Do three b (0/3)', 'a counted step shows its bracket at once');
});

test('current() is the quest that moved last, else the first one not done, else null', () => {
  const log = createQuestLog(null, SMALL);
  eq(log.current().id, 'small', 'the first one, nothing moved yet');
  log.handle([ev('o')], {});
  eq(log.current().id, 'other', 'the one that moved, though it is not the first');
  log.handle([ev('a')], {});
  eq(log.current().id, 'small', 'the one that moved last');

  const onlyOther = createQuestLog(memStorage({ small: { step: 5, n: 0, seen: [] } }), SMALL);
  eq(onlyOther.current().id, 'other', 'the first one not done');
  onlyOther.handle([ev('o')], {});
  eq(onlyOther.current().id, 'other', 'it moved: still the one');
  onlyOther.handle([ev('z')], {});
  eq(onlyOther.view()[1].done, true, 'the last one is done');
  eq(onlyOther.current(), null, 'so nothing is current');
  eq(createQuestLog(memStorage({ small: { step: 5 }, other: { step: 2 } }), SMALL).current(), null, 'all done');
});

test('the taunt: finishing one counts Say that again; breaking it off does not', () => {
  const w = fresh();
  spawnEnemy(w, 'pawn', v(0, 0, -5));
  const log = createQuestLog(null);
  const press = (i, held) => (i === 0 ? { pressed: held, held } : { held });
  const start = run(w, 0.05, (i) => press(i, { antagonize: true }));
  const taunt = start.find((x) => x.type === 'taunt');
  ok(taunt, 'a taunt starts');
  const done = log.handle(run(w, taunt.duration + 0.5), w);
  eq(done.find((x) => x.step === 'Say that again')?.quest, 'Anger Mismanagement', 'counted');
  eq(stepOf(log, 'anger'), 1);

  const w2 = fresh();
  spawnEnemy(w2, 'pawn', v(0, 0, -5));
  const log2 = createQuestLog(null);
  run(w2, 0.05, (i) => press(i, { antagonize: true }));
  const off = run(w2, 0.05, (i) => press(i, { light: true }));
  ok(off.some((x) => x.type === 'tauntEnd' && !x.done), 'broken off');
  eq(log2.handle(off, w2).length, 0, 'not counted');
  eq(stepOf(log2, 'anger'), 0);
});

test('a knock-out of a rook counts Siege (the first two steps of the king quest done)', () => {
  const log = createQuestLog(memStorage({ king: { step: 2, n: 0, seen: [] } }));
  const w = fresh('axe');
  const rook = spawnEnemy(w, 'rook', v(0, 0, -4));
  damageEnemy(w, rook, { amount: 1e5 });
  eq(rook.state, 'dead', 'the rook is down');
  const done = log.handle([...w.events], w);
  eq(done.find((x) => x.step === 'Siege')?.quest, 'Fight the Black King', 'counted');
  eq(stepOf(log, 'king'), 3);

  const w2 = fresh('axe');
  const pawn = spawnEnemy(w2, 'pawn', v(0, 0, -4));
  damageEnemy(w2, pawn, { amount: 1e5 });
  const pawnLog = createQuestLog(memStorage({ king: { step: 2 } }));
  pawnLog.handle([...w2.events], w2);
  eq(stepOf(pawnLog, 'king'), 2, 'a pawn does not count');
});

test('a rocket fired while drifting counts Rocket science: the recoil throws her on', () => {
  const log = createQuestLog(memStorage({ gravity: { step: 3, n: 0, seen: [] } }));
  const w = fresh('rpg');
  spawnEnemy(w, 'pawn', v(0, 0, -30));
  Object.assign(w.player, { grounded: false, drifting: true, jumpWas: true, vel: v(0, 0, 0) });
  w.player.pos.y = 6;
  w.player.look = v(0, 0, -1);
  // Each step is handed over on its own, as the game does: the rule looks at her state on that step. The jump stays held,
  // as a drift needs it.
  const events = [];
  const done = [];
  const tick = (input) => {
    step(w, { ...emptyInput(), ...input, held: { jump: true, ...input.held } });
    const now = w.events.map((e) => ({ ...e }));
    events.push(...now);
    done.push(...log.handle(now, w));
  };
  tick({ pressed: { light: true }, held: { light: true } });
  for (let i = 0; i < 600 && !(w.player.attack && w.player.attack.ready); i++) tick({ held: { light: true } });
  for (let i = 0; i < 6; i++) tick({ held: { light: true } });
  for (let i = 0; i < 90; i++) tick({});
  ok(events.some((e) => e.type === 'shot' && e.shotType === 'rocket'), 'a rocket went off');
  eq(done.find((x) => x.step === 'Rocket science')?.quest, 'Falling Up', 'counted');
  eq(stepOf(log, 'gravity'), 4);
});

test('standing on the ceiling counts Wrong way up', () => {
  const log = createQuestLog(memStorage({ gravity: { step: 1, n: 0, seen: [] } }));
  const w = createWorld({ seed: 1, scenario: 'empty' });
  Object.assign(w.player, { up: v(0, 1, 0), grounded: false, vel: v(0, 0, 0) });
  w.player.pos = v(0, TUNING.arena.wallHeight - 2, 0);   // 2 m under the ceiling, as in movement.test.mjs
  const events = run(w, 0.05, { held: { jump: true } });
  ok(events.some((e) => e.type === 'surface' && e.up.y < -0.9), 'she is on the ceiling');
  eq(log.handle(events, w).find((x) => x.step === 'Wrong way up')?.quest, 'Falling Up', 'counted');
  eq(stepOf(log, 'gravity'), 2);
});

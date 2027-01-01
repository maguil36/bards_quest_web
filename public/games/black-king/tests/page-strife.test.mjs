// pageStrife: the page's rage sprite and the game share one weapon (ui/pageStrife.js). Fake windows, no DOM.
import { test, eq, ok } from './kit.mjs';
import { WEAPON_ORDER } from '../data/weapons.js';
import { strifeSnapshot, startWeapon, createPageStrife, PRIMARY_KEY } from '../ui/pageStrife.js';

// A window with a parent that is not itself (embedded), a fake storage and a recorded message list.
function fakeWindow({ embedded = true, store = {} } = {}) {
  const listeners = [];
  const sent = [];
  const parent = { postMessage: (msg, origin) => sent.push({ msg, origin }) };
  const win = {
    parent: embedded ? parent : null,
    location: { origin: 'https://site.test' },
    localStorage: {
      data: store,
      getItem(k) { return k in this.data ? this.data[k] : null; },
      setItem(k, v) { this.data[k] = String(v); }
    },
    addEventListener(type, fn) { if (type === 'message') listeners.push(fn); }
  };
  if (!embedded) win.parent = win;
  win.parent = embedded ? parent : win;
  const deliver = (data, { source = parent, origin = 'https://site.test' } = {}) => listeners.forEach((fn) => fn({ data, source, origin }));
  return { win, parent, sent, listeners, deliver };
}

// A world whose held weapon is `weapon`, and a swap that moves her to the asked weapon (or refuses when `refuse`).
function fakeGame(weapon = 'whip', { refuse = false } = {}) {
  const world = { player: { weapon } };
  const swaps = [];
  const swap = (w, id) => { swaps.push(id); if (!refuse) w.player.weapon = id; return !refuse; };
  return { world, swaps, swap };
}

test('the snapshot: one card per weapon in the order, each with that weapon, and the held one as primary', () => {
  const s = strifeSnapshot('bow');
  eq(s.type, 'SWITCH_STRIFE');
  eq(s.character, 'alexis');
  eq(s.primary, 'bow');
  eq(s.canChoose, true);
  eq(s.locked, false);
  eq(s.cards.length, WEAPON_ORDER.length, 'one card per weapon');
  eq(s.cards.map((c) => c.weapons[0].id).join(','), WEAPON_ORDER.join(','), 'in order');
  const ball = s.cards.find((c) => c.weapons[0].id === 'ballAndChain');
  eq(ball.kind, 'ballandchain', 'kind word');
  eq(s.cards.find((c) => c.weapons[0].id === 'dualKnife').kind, 'knife');
  eq(s.cards.find((c) => c.weapons[0].id === 'axe').weapons[0].name, 'Axe', 'name');
});

test('on her bare hands the page gets an eighth card, the fist; a weapon she has not got is not swapped to', () => {
  const s = strifeSnapshot('hand');
  eq(s.primary, 'fist'); eq(s.cards.length, WEAPON_ORDER.length + 1);
  eq(s.cards[7].kind, 'hand'); eq(s.cards[7].weapons[0].id, 'fist');
  const { win, sent, deliver } = fakeWindow();
  const g = fakeGame('hand');
  g.world.axe = { state: 'stuck' };   // she threw it
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'axe' });
  for (let i = 0; i < 5; i++) ps.update();
  eq(g.swaps.length, 0, 'no swap is tried');
  eq(sent[sent.length - 1].msg.primary, 'fist', 'the page goes back to what she holds');
});

test('the start weapon: the stored one when it is this game\'s weapon, else the whip', () => {
  eq(startWeapon({ getItem: () => 'bow' }), 'bow', 'stored good');
  eq(startWeapon({ getItem: () => 'sword' }), 'whip', 'unknown id');
  eq(startWeapon({ getItem: () => null }), 'whip', 'nothing stored');
  eq(startWeapon({ getItem: () => { throw new Error('private mode'); } }), 'whip', 'storage throws');
  eq(startWeapon(null), 'whip', 'no storage');
  eq(PRIMARY_KEY, 'mspa:strife-primary:alexis', 'the page key');
});

test('not embedded: no listener, and update sends nothing', () => {
  const { win, sent, listeners } = fakeWindow({ embedded: false });
  const g = fakeGame();
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  eq(listeners.length, 0, 'no listener');
  ps.update();
  eq(sent.length, 0, 'nothing sent');
  eq(g.swaps.length, 0, 'nothing swapped');
});

test('a request is answered with the snapshot of the weapon she holds', () => {
  const { win, parent, sent, deliver } = fakeWindow();
  const g = fakeGame('polearm');
  createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_REQUEST' });
  eq(sent.length, 1, 'one answer');
  eq(sent[0].origin, 'https://site.test', 'to the own origin');
  eq(sent[0].msg.primary, 'polearm');
  ok(parent, 'parent exists');
});

test('a set swaps her to the weapon and stores it under the page key', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip');
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'bow' });
  eq(win.localStorage.data[PRIMARY_KEY], 'bow', 'stored');
  ps.update();
  eq(g.swaps.join(','), 'bow', 'swapped once');
  eq(g.world.player.weapon, 'bow');
  ps.update();
  eq(g.swaps.length, 1, 'held now: no more swaps');
});

test('a set with an unknown weapon is ignored', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip');
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'sword' });
  ps.update();
  eq(g.swaps.length, 0, 'no swap');
  eq(win.localStorage.data[PRIMARY_KEY], undefined, 'not stored');
});

test('a wrong origin or a wrong source is ignored', () => {
  const { win, sent, deliver, parent } = fakeWindow();
  const g = fakeGame('whip');
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_REQUEST' }, { origin: 'https://evil.test' });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'bow' }, { source: { postMessage() {} } });
  deliver({ type: 'SWITCH_STRIFE_REQUEST' }, { source: { postMessage() {} } });
  eq(sent.length, 0, 'no answer to them');
  ps.update();
  eq(g.swaps.length, 0, 'set from a wrong source did nothing');
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'bow' }, { source: parent });
  ps.update();
  eq(g.swaps.join(','), 'bow', 'the right source works');
});

test('a set waits while paused, and swaps once the game runs again', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip');
  let paused = true;
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, paused: () => paused, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'axe' });
  ps.update(); ps.update();
  eq(g.swaps.length, 0, 'no swap while paused');
  paused = false;
  ps.update();
  eq(g.swaps.join(','), 'axe', 'swaps on the first frame after the pause');
});

test('a pick still waiting is there for a reset, and gone after it', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip');
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, paused: () => true, win });
  eq(ps.wanted, null, 'nothing picked');
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'bow' });
  ps.update();
  eq(ps.wanted, 'bow', 'waits while paused');
  ps.reset();
  eq(ps.wanted, null, 'the new fight has it already');
});

test('a swap the game refuses is tried again next frame', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip', { refuse: true });
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'rpg' });
  ps.update(); ps.update();
  eq(g.swaps.length, 2, 'tried each frame');
});

test('when she swaps by herself, the set is forgotten', () => {
  const { win, deliver } = fakeWindow();
  const g = fakeGame('whip', { refuse: true });
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'rpg' });
  g.world.player.weapon = 'axe';   // her own swap, to something else
  ps.update();
  eq(g.swaps.length, 0, 'no swap back');
});

test('one message per change: the start, then only when the held weapon changes', () => {
  const { win, sent, deliver } = fakeWindow();
  const g = fakeGame('whip');
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, win });
  ps.update(); ps.update(); ps.update();
  eq(sent.length, 1, 'one at the start');
  g.world.player.weapon = 'dualKnife';
  ps.update(); ps.update();
  eq(sent.length, 2, 'one for the change');
  eq(sent[1].msg.primary, 'dualKnife');
  deliver({ type: 'SWITCH_STRIFE_REQUEST' });
  eq(sent.length, 3, 'a request is always answered');
});

test('a weapon picked on the page that she cannot hold is refused once, the page goes back, and no swap is tried', () => {
  const { win, sent, deliver } = fakeWindow();
  const g = fakeGame('whip');
  g.world.sylladex = { deck: { hand: [{ uid: 1, item: 'coldPizza' }] } };   // a card in her hands: every weapon is missing
  const refusedWith = [];
  const ps = createPageStrife({ getWorld: () => g.world, swap: g.swap, refused: (w, id) => refusedWith.push([w, id]), win });
  deliver({ type: 'SWITCH_STRIFE_SET', weapon: 'bow' });
  ps.update();
  eq(refusedWith.length, 1, 'refused once');
  ok(refusedWith[0][0] === g.world, 'refused with the world');
  eq(refusedWith[0][1], 'bow', 'refused the weapon picked');
  eq(g.swaps.length, 0, 'no swap is tried');
  eq(ps.wanted, null, 'the wish is dropped');
  eq(sent[sent.length - 1].msg.primary, 'whip', 'the page goes back to what she holds');
  for (let i = 0; i < 3; i++) ps.update();
  eq(refusedWith.length, 1, 'still refused only once');
  // The refused pick is not kept: when her hands are empty again, nothing swaps by itself.
  g.world.sylladex.deck.hand = [];
  for (let i = 0; i < 3; i++) ps.update();
  eq(g.swaps.length, 0, 'no swap later either');
  eq(g.world.player.weapon, 'whip', 'still the whip');
});

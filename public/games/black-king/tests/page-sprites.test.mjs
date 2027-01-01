// pageSprites: the comic page's sylladex (doom) and grist (blood) sprites, fed by the fight (ui/pageSprites.js). Fake windows,
// a real world and the real deck actions.
import { test, eq, ok, run } from './kit.mjs';
import { createWorld } from '../sim/world.js';
import { deckAction, takeCard, fetchable } from '../sim/sylladex.js';
import { dropGrist } from '../sim/grist.js';
import { v } from '../sim/vec.js';
import { deckSnapshot, gristSnapshot, createPageSprites } from '../ui/pageSprites.js';
import { GRIST_TYPES } from '../../switch/map/mapGrist.js';
import { readFileSync } from 'node:fs';

const ORIGIN = 'https://site.test';

// A window with a parent that is not itself (embedded), and a recorded list of what it posts.
function fakeWindow({ embedded = true } = {}) {
  const listeners = [], sent = [];
  const parent = { postMessage: (msg, origin) => sent.push({ msg, origin }) };
  const win = { parent: embedded ? parent : null, location: { origin: ORIGIN }, addEventListener(type, fn) { if (type === 'message') listeners.push(fn); } };
  if (!embedded) win.parent = win;
  const deliver = (data, { source = parent, origin = ORIGIN } = {}) => listeners.forEach((fn) => fn({ data, source, origin }));
  return { win, parent, sent, listeners, deliver };
}

const types = (sent) => sent.map((s) => s.msg.type);
const lastOf = (sent, type) => sent.filter((s) => s.msg.type === type).at(-1).msg;
const action = (a) => ({ type: 'SWITCH_SYLLADEX_ACTION', ...a });

test('the deck message has the Switch game\'s fields, and every slot and card its own', () => {
  const w = createWorld({ scenario: 'empty' });
  const m = deckSnapshot(w, () => 'AB');
  eq(Object.keys(m).sort().join(','), 'capacity,character,cols,gate,hand,items,modi,modus,palette,potions,rows,slots,type', 'the message');
  eq(m.type, 'SWITCH_SYLLADEX'); eq(m.character, 'alexis'); eq(m.modus, 'binary'); eq(m.gate, 'xor');
  eq(m.modi.join(','), 'array,binary,xor', 'the modus stack');
  eq(m.capacity, m.slots.length, 'capacity is the slots');
  const filled = m.slots.find((s) => !s.empty);
  ok(filled, 'a starting card is in a slot');
  eq(Object.keys(filled).sort().join(','), 'bit,code,desc,fetchable,how,id,juju,name,use', 'a slot');
  eq(filled.code, 'AB', 'the code comes from the caller');
  ok(m.slots.some((s) => s.empty && s.bit !== undefined && s.empty === true), 'an empty slot has its bit');
  eq(m.potions.length, 0, 'no potions');
  eq(Object.keys(gristSnapshot(w)).sort().join(','), 'grist,type', 'the grist message');
  eq(Object.keys(gristSnapshot(w).grist).length, GRIST_TYPES.length, 'all 21 kinds');
  eq(gristSnapshot(w).grist.Build, 0, 'by the Switch game\'s names');
});

// The page's readers (src/components/GameStrifeBridge.astro) must name every field the messages carry.
test('every field of the sprite messages is one the page reads', async () => {
  const page = readFileSync(new URL('../../../../src/components/GameStrifeBridge.astro', import.meta.url), 'utf8');
  const w = createWorld({ scenario: 'empty' });
  deckAction(w, 'fetch', { slot: fetchable(w.sylladex.deck)[0] });   // a card in her hand too
  const m = deckSnapshot(w, () => 'AB');
  const card = m.slots.find((s) => !s.empty);
  const reads = (key) => ok(new RegExp(`\\b${key}\\b`).test(page), `the page does not read ${key}`);
  // `modi` is sent as the Switch game sends it; this page does not read it.
  for (const key of Object.keys(m).filter((k) => k !== 'modi')) reads(key);
  for (const key of Object.keys(card)) reads(key);
  for (const key of Object.keys(m.hand[0])) reads(key);
  for (const key of ['ok', 'message', 'action', 'slot', 'hand']) reads(key);
});

test('sent once, again only after a change, and never faster than 300 ms', async () => {
  const { win, sent } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, win });
  await ps.ready;
  ps.update(1000);
  eq(types(sent).join(','), 'SWITCH_SYLLADEX,SWITCH_GRIST', 'both at the start');
  ps.update(1100);
  eq(sent.length, 2, 'not again before 300 ms');
  ps.update(1400);
  eq(sent.length, 2, 'nothing changed, nothing sent');
  w.grist.held.build = 5;
  ps.update(1800);
  eq(sent.length, 3, 'the grist changed');
  eq(lastOf(sent, 'SWITCH_GRIST').grist.Build, 5);
  eq(sent[0].origin, ORIGIN, 'to the own origin');
});

test('the codes come with the Switch module: a card sent before has none, and is sent again with its code', async () => {
  const { win, sent } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, win });
  ps.update(1000);
  eq(lastOf(sent, 'SWITCH_SYLLADEX').slots.find((s) => !s.empty).code, '', 'no code yet');
  eq(await ps.ready, true, 'the Switch module loads in Node');
  ps.update(2000);
  ok(lastOf(sent, 'SWITCH_SYLLADEX').slots.find((s) => !s.empty).code.length > 0, 'the code is sent');
});

test('a request is answered at once with both messages, every time', async () => {
  const { win, sent, deliver } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, win });
  await ps.ready;
  deliver({ type: 'SWITCH_STRIFE_REQUEST' });
  eq(types(sent).join(','), 'SWITCH_SYLLADEX,SWITCH_GRIST', 'answered');
  deliver({ type: 'SWITCH_STRIFE_REQUEST' });
  eq(sent.length, 4, 'answered again, even unchanged');
});

test('a fetch, a drop and a captchalogue from the page act, and the answer carries the result', async () => {
  const { win, sent, deliver } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  let acted = 0;
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, onAct: () => { acted++; }, win });
  await ps.ready;
  const slot = fetchable(w.sylladex.deck)[0];
  deliver(action({ action: 'fetch', slot }));
  let m = lastOf(sent, 'SWITCH_SYLLADEX');
  eq(m.result.ok, true, 'the fetch went through');
  eq(m.result.action, 'fetch'); eq(m.result.slot, slot, 'with its slot');
  eq(m.hand.length, 1, 'the card is in her hand');
  eq(acted, 1, 'onAct after the action');
  deliver(action({ action: 'drop', hand: 0 }));
  m = lastOf(sent, 'SWITCH_SYLLADEX');
  eq(m.result.ok, true, 'dropped');
  eq(m.result.hand, 0, 'with its hand');
  eq(m.hand.length, 0, 'the hand is empty');
  eq(w.sylladex.cards.length, 1, 'the card lies on the board');
  deliver(action({ action: 'fetch', slot: 199 }));
  m = lastOf(sent, 'SWITCH_SYLLADEX');
  eq(m.result.ok, false, 'a refused action is answered too');
  ok(m.result.message.length > 0, 'with its words');
  eq(acted, 3, 'onAct after each');
});

test('bad input is ignored: no action, no answer', async () => {
  const { win, sent, deliver } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const calls = [];
  const ps = createPageSprites({ getWorld: () => w, act: (world, a, args) => { calls.push(a); return deckAction(world, a, args); }, win });
  await ps.ready;
  const before = sent.length;
  for (const bad of [
    { action: 'give', slot: 1 }, { action: 'setPickupTo', to: 'hand' }, { action: 'fetch', slot: -1 }, { action: 'fetch', slot: 1.5 },
    { action: 'fetch', slot: '3' }, { action: 'use', slot: 500 }, { action: 'captchalogue', hand: 0 }, { action: 'captchalogue', slot: 2 }, {}
  ]) deliver(action(bad));
  eq(calls.length, 0, 'the action never ran');
  eq(sent.length, before, 'nothing answered');
  deliver({ type: 'SOMETHING_ELSE' });
  eq(sent.length, before, 'another message is not for it');
});

test('a message from another window, or another origin, is ignored', async () => {
  const { win, sent, deliver, parent } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const calls = [];
  const ps = createPageSprites({ getWorld: () => w, act: (world, a, args) => { calls.push(a); return deckAction(world, a, args); }, win });
  await ps.ready;
  const before = sent.length;
  deliver({ type: 'SWITCH_STRIFE_REQUEST' }, { source: { postMessage() {} } });
  deliver(action({ action: 'fetch', slot: fetchable(w.sylladex.deck)[0] }), { source: { postMessage() {} } });
  deliver({ type: 'SWITCH_STRIFE_REQUEST' }, { origin: 'https://evil.test' });
  deliver(action({ action: 'fetch', slot: fetchable(w.sylladex.deck)[0] }), { origin: 'https://evil.test' });
  eq(sent.length, before, 'nothing answered');
  eq(calls.length, 0, 'nothing done');
  ok(parent, 'the parent is there');
  deliver({ type: 'SWITCH_STRIFE_REQUEST' });
  eq(sent.length, before + 2, 'the right window gets an answer');
});

test('not embedded: no listener, and nothing is sent', async () => {
  const { win, sent, listeners } = fakeWindow({ embedded: false });
  const w = createWorld({ scenario: 'empty' });
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, win });
  eq(listeners.length, 0, 'no listener');
  eq(await ps.ready, false, 'the Switch module is not loaded');
  ps.update(5000);
  eq(sent.length, 0, 'nothing sent');
});

test('a picked-up card shows in the next deck message; taken grist in the next grist message', async () => {
  const { win, sent } = fakeWindow();
  const w = createWorld({ scenario: 'empty' });
  const ps = createPageSprites({ getWorld: () => w, act: deckAction, win });
  await ps.ready;
  ps.update(1000);
  const p = w.player.pos;
  w.sylladex.cards.push({ id: 900, item: 'moonRock', pos: v(p.x, p.y, p.z), vel: v(), landed: true, since: -10 });
  ok(takeCard(w), 'the card is taken');
  ps.update(1400);
  ok(lastOf(sent, 'SWITCH_SYLLADEX').items.some((c) => c.id === 'moonRock'), 'the card is in the next deck message');

  dropGrist(w, 'pawn', v(p.x + 0.4, 0, p.z));
  run(w, 4);
  ok(w.grist.held.build > 0, 'the grist was taken');
  ps.update(1800);
  eq(lastOf(sent, 'SWITCH_GRIST').grist.Build, w.grist.held.build, 'the taken grist is in the next grist message');
});

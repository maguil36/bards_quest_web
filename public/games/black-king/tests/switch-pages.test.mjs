// switch-pages.test.mjs: the Switch pages' stand-in state (ui/switchPages.js). Nothing it does may read, write or wipe the
// player's Switch save (localStorage 'switchGameState') or post to the comic page (SWITCH_GRIST).
import { test, eq, ok } from './kit.mjs';
import { fraymotifTexts } from '../ui/pageData.js';

// Replaces the browser globals the Switch modules touch, runs fn with them, then puts the old ones back.
async function withBrowser(fn) {
  const store = new Map([['switchGameState', JSON.stringify({ currentCharacter: 'opal', mapVersion: 1 })]]);
  const writes = [];
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { writes.push(['setItem', k]); store.set(k, String(v)); },
    removeItem: (k) => { writes.push(['removeItem', k]); store.delete(k); },
    clear: () => { writes.push(['clear']); store.clear(); }
  };
  const posts = [];
  const listened = [];
  const parent = { postMessage: (msg) => posts.push(msg) };
  const win = { parent, location: { origin: 'http://localhost' }, addEventListener: (type) => listened.push(type), removeEventListener() {}, innerWidth: 1000, innerHeight: 800 };
  win.window = win;
  const stubs = { window: win, localStorage: storage, document: { createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }), addEventListener() {}, body: { append() {} } }, getComputedStyle: () => ({ getPropertyValue: () => '' }) };
  const saved = {};
  for (const [name, value] of Object.entries(stubs)) {
    saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  }
  try {
    return await fn({ store, writes, posts, listened });
  } finally {
    for (const [name, desc] of Object.entries(saved)) {
      if (desc) Object.defineProperty(globalThis, name, desc);
      else delete globalThis[name];
    }
  }
}

// First, because a module loads only once: the Switch game's key translation (gameKeys.js) must not come along.
test('loading the Switch pages listens to no keys', () => withBrowser(async ({ listened }) => {
  const { loadSwitch } = await import('../ui/switchPages.js');
  await loadSwitch();
  ok(!listened.some((type) => type.startsWith('key')), `window listeners: ${listened.join(', ')}`);
}));

test('the Switch stand-in is Alexis alone; her grist is the fight\'s, and Opal holds none', () => withBrowser(async () => {
  const { loadSwitch } = await import('../ui/switchPages.js');
  const { gs } = await loadSwitch();
  eq(gs.currentCharacter, 'alexis', 'current');
  eq(JSON.stringify([...gs.unlockedCharacters]), '["alexis"]', 'unlocked');
  eq(gs.grist.alexis.build, 0, 'Alexis starts empty here: the fight fills her grist (ui/pages/grist.js)');
  ok(Object.values(gs.grist.opal).every((n) => n === 0), 'Opal has an empty cache');
}));

test('the stand-in writes, reads and wipes nothing and posts nothing, in load and in every method that could', () => withBrowser(async ({ store, writes, posts }) => {
  const { loadSwitch } = await import('../ui/switchPages.js');
  const before = store.get('switchGameState');
  const { gs } = await loadSwitch();
  gs.save();
  gs.load();
  gs.reset();
  gs.wipeSave();
  gs.broadcastGrist();
  eq(writes.length, 0, 'no setItem, removeItem or clear');
  eq(store.get('switchGameState'), before, 'the save is the same');
  eq(posts.length, 0, 'no SWITCH_GRIST or any other message to the comic page');
}));

test('every action the pages can call is refused and changes nothing', () => withBrowser(async ({ store, writes, posts }) => {
  const { loadSwitch } = await import('../ui/switchPages.js');
  const { gs } = await loadSwitch();
  // The stand-in has no deck of its own to act on: the fight's Sylladex page answers for it (pages/sylladex.js).
  const act = gs.sylladexAction('alexis', 'use', { slot: 0 });
  eq(act.ok, false, 'sylladexAction ok');
  eq(act.message, 'Not in this fight', 'sylladexAction message');
  eq(act.spilled, undefined, 'no spilled field');
  eq(act.log, undefined, 'no log field');
  const pre = gs.sylladexPreview('alexis', 'fetch', { slot: 0 });
  eq(typeof pre.ok, 'boolean', 'sylladexPreview answers');
  for (const name of ['startGristTransfer', 'pauseGristTransfer', 'resumeGristTransfer', 'cancelGristTransfer']) {
    const r = gs[name]('opal', 'alexis', 'build', 1);
    eq(r.ok, false, `${name} ok`);
    eq(r.reason, 'Not in this fight', `${name} reason`);
  }
  eq(writes.length, 0, 'no storage write from the actions');
  eq(store.get('switchGameState'), JSON.stringify({ currentCharacter: 'opal', mapVersion: 1 }), 'the save is untouched');
  eq(posts.length, 0, 'nothing posted');
}));

test('the sylladex preview changes nothing in the stand-in deck, whatever it is asked', () => withBrowser(async ({ writes, posts }) => {
  const { loadSwitch } = await import('../ui/switchPages.js');
  const { gs } = await loadSwitch();
  const before = JSON.stringify(gs.sylladexMetaFor('alexis'));
  const actions = [['fetch', { slot: 0 }], ['fetch', { slot: 1 }], ['use', { slot: 2 }], ['drop', { slot: 3 }], ['captchalogue', { hand: 0, slot: 4 }], ['use', { hand: 0 }]];
  for (const [action, args] of actions) {
    const r = gs.sylladexPreview('alexis', action, args);
    ok(typeof r.ok === 'boolean' && Array.isArray(r.unlock) && Array.isArray(r.lock), `${action} answers in full`);
  }
  eq(JSON.stringify(gs.sylladexMetaFor('alexis')), before, 'the deck is the same after every preview');
  eq(writes.length, 0, 'no storage write from the previews');
  eq(posts.length, 0, 'nothing posted');
}));

test('the five fraymotif texts exist, with an id and a text each', () => {
  const texts = fraymotifTexts();
  eq(texts.length, 5, 'five');
  for (const t of texts) {
    ok(typeof t.id === 'string' && t.id.length > 0, 'id');
    ok(typeof t.text === 'string' && t.text.length > 0, `text of ${t.id}`);
  }
});

test('the page modules export draw, and the sylladex one leave', async () => {
  for (const page of ['fraymotifs', 'sylladex', 'grist']) {
    const mod = await import(`../ui/pages/${page}.js`);
    eq(typeof mod.draw, 'function', `${page} draw`);
  }
  const syl = await import('../ui/pages/sylladex.js');
  eq(typeof syl.leave, 'function', 'sylladex leave');
});

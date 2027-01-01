import { test, ok } from './kit.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { FRAYMOTIFS } from '../data/fraymotifs.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { createHud } from '../ui/hud.js';
import { createOverkill } from '../ui/overkill.js';
import { createCrosshair } from '../ui/crosshair.js';
import { createChargeRing } from '../ui/chargeRing.js';
import { createQuestLog } from '../ui/questLog.js';

// A page that takes everything and shows nothing: enough for the HUD's drawing code to run in Node.
class El {
  constructor(tag = 'div') {
    Object.assign(this, { tagName: tag, children: [], dataset: {}, textContent: '', className: '', hidden: false });
    this.clientWidth = 1280; this.clientHeight = 800; this.offsetWidth = 100; this.offsetHeight = 20;
    this.style = { setProperty() {}, removeProperty() {} };
    const names = new Set();
    this.classList = {
      add: (...n) => n.forEach((x) => names.add(x)),
      remove: (...n) => n.forEach((x) => names.delete(x)),
      toggle: (n, on = !names.has(n)) => { if (on) names.add(n); else names.delete(n); return on; },
      contains: (n) => names.has(n)
    };
  }
  append(...kids) { this.children.push(...kids); }
  appendChild(kid) { this.children.push(kid); return kid; }
  prepend(...kids) { this.children.unshift(...kids); }
  replaceChildren(...kids) { this.children = kids; }
  querySelector() { return new El(); }
  querySelectorAll() { return [new El(), new El()]; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20 }; }
  setAttribute() {}
  removeAttribute() {}
  addEventListener() {}
  removeEventListener() {}
  getAnimations() { return []; }
  remove() {}
}

// Runs fn with the stand-in page, and puts everything back after it.
function onPage(fn) {
  const page = {
    document: { createElement: (tag) => new El(tag), createElementNS: (ns, tag) => new El(tag), getElementById: () => new El(), head: new El(), body: new El() },
    window: { innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) }
  };
  const before = Object.keys(page).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const k of Object.keys(page)) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true });
  try { return fn(); } finally {
    for (const [k, d] of before) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  }
}

// Plays `seconds` of a world, with everything over the picture drawn at each step as main.js does.
// each(tick, world) returns a partial input.
function draw(world, seconds, each) {
  onPage(() => {
    const root = new El();
    const hud = createHud(root), overkill = createOverkill(root), crosshair = createCrosshair(), ring = createChargeRing(root);
    const quests = createQuestLog(null);
    hud.setProjector(() => ({ x: 100, y: 100, visible: true }));
    hud.setHeadProjector(() => ({ x: 100, y: 100, visible: true }));
    for (let i = 0; i < seconds / DT; i++) {
      if (i % 60 === 30) hud.setDevice(i % 120 === 30);   // the prompts for both devices
      step(world, { ...emptyInput(), ...each(i, world) });
      hud.update(world, world.events, DT);
      crosshair.handle(world.events);
      overkill.handle(world.events, world);
      for (const done of quests.handle(world.events, world)) hud.questStep(done);
      hud.place(world, DT);
      crosshair.update(world, DT);
      ring.update(world);
      overkill.update(DT, world);
    }
    hud.reset();
    overkill.reset();
  });
}

const press = (name) => ({ pressed: { [name]: true }, held: { [name]: true } });
const BUTTONS = ['light', 'heavy', 'light', 'abuse', 'jump', 'antagonize', 'weaponNext', 'light', 'heavy', 'abuse'];
const mash = (i) => (i % 12 === 0 ? press(BUTTONS[(i / 12) % BUTTONS.length]) : i % 12 < 6 ? { held: { light: true } } : {});

test('the HUD draws every scene without an error', () => {
  for (const scenario of Object.keys(SCENARIOS)) {
    try { draw(createWorld({ seed: 3, scenario }), 1.5, mash); } catch (e) { throw new Error(`${scenario}: ${e.message}`); }
  }
});

test('the HUD draws with Rage and Anthem full, with each weapon', () => {
  for (const weapon of WEAPON_ORDER) {
    const w = createWorld({ seed: 3, scenario: 'sandbox', weapon });
    draw(w, 2, (i) => { w.player.anthem = 100; w.player.rage = 100; return mash(i); });
  }
});

test('the HUD draws every fraymotif from its start to its end', () => {
  for (const [n, id] of Object.keys(FRAYMOTIFS).entries()) {
    const w = createWorld({ seed: 3, scenario: 'sandbox', motifDurations: { [id]: 4 } });
    w.player.anthem = 100;
    w.player.rage = 100;   // Tempest Tonic and Raucous Ritardando need Rage to start
    let ran = false;
    draw(w, 8, (i) => {
      ran ||= !!w.motif;
      w.player.hp = w.player.maxHp;
      return i === 0 ? { ...press(`motif${n + 1}`), held: { anthem: true } } : mash(i);
    });
    ok(ran, `${id} ran`);
  }
});

test('the HUD draws her death and the restart', () => {
  const w = createWorld({ seed: 3, scenario: 'wave-1' });
  draw(w, 6, (i) => { if (i === 30) w.player.hp = 0.01; return {}; });
});

test('the OVERKILL counter comes up for an Abuse and stays away in Fury Fugue\'s ending, which counts nothing', () => {
  onPage(() => {
    const root = new El(), overkill = createOverkill(root), counter = root.children[0].children[0];
    overkill.handle([{ type: 'abuseStart', enemyId: null }, { type: 'abuseHit', enemyId: 1 }], null);
    ok(!counter.classList.contains('bk-on'), 'not in the ending');
    overkill.handle([{ type: 'abuseStart', enemyId: 1 }, { type: 'abuseHit', enemyId: 1, overkill: 129 }], null);
    ok(counter.classList.contains('bk-on'), 'for an Abuse');
  });
});

// frame-rate.test.mjs: what a frame costs. A see-through two-sided material is drawn once (forceSinglePass); an effect
// with nothing to show is not drawn (visible = false); the shaders are built before the first picture (warmUp); the
// busiest code makes no Math.hypot calls. Built in Node: a stub document stands in where a module makes a canvas.
import * as THREE from '../vendor/three.module.js';
import { readFileSync, readdirSync } from 'node:fs';
import { test, eq, ok } from './kit.mjs';
import { createGuardFx } from '../render/guardFx.js';
import { createStuckArrows } from '../render/stuckArrows.js';
import { createCardFx } from '../render/cardFx.js';
import { createRageFx } from '../render/rageFx.js';
import { createStormFx } from '../render/stormFx.js';
import { createEffects } from '../render/effects.js';
import { createGristFx } from '../render/gristFx.js';
import { createTempestFx } from '../render/tempestFx.js';
import { createFugueFx } from '../render/fugueFx.js';
import { createEpic } from '../render/epic.js';
import { createMotifFx } from '../render/motifFx.js';
import { createVibratoFx } from '../render/vibratoFx.js';
import { createCrescendoFx } from '../render/crescendoFx.js';
import { createAxeFx } from '../render/axeFx.js';
import { createRitardandoFx } from '../render/ritardandoFx.js';
import { warmUp } from '../render/warmUp.js';
import { createStrifeDeck } from '../ui/strifeDeck.js';

const here = new URL('.', import.meta.url);
const src = (rel) => readFileSync(new URL(`../${rel}`, here), 'utf8');

// A DOM that Node does not have: enough for the modules' canvases, a title element and an image. Set only while a test runs.
function stubDom(fn) {
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, clearRect() {}, drawImage() {}, fillText() {} };
  // An element: its fields are kept, and any other method is a no-op that returns the element.
  const el = () => {
    const node = new Proxy({
      width: 0, height: 0, style: {}, dataset: {}, textContent: '', hidden: false, className: '', offsetWidth: 0,
      classList: { add() {}, remove() {}, toggle() {} }, getContext: () => ctx
    }, { get: (t, k) => (k in t || typeof k === 'symbol' || k === 'then' ? t[k] : () => node) });
    return node;
  };
  const prev = { doc: globalThis.document, img: globalThis.Image };
  globalThis.document = { createElement: el, createElementNS: el, body: { append() {}, appendChild() {} }, getElementById: () => null };
  globalThis.Image = class { set src(v) {} };
  try { return fn(); } finally { globalThis.document = prev.doc; globalThis.Image = prev.img; }
}

const sharedStub = () => ({ spark() {}, dust() {}, puff() {}, star() {}, ring() {}, shock() {}, ink() {} });
const camera = () => { const c = new THREE.PerspectiveCamera(50, 1, 0.1, 500); c.position.set(0, 2, -6); c.updateMatrixWorld(); return c; };
const world = () => ({
  player: {
    pos: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 1, z: 0 }, facing: { x: 0, y: 0, z: 1 }, vel: { x: 0, y: 0, z: 0 },
    charging: false, gliding: false, drifting: false, weapon: 'axe', state: 'idle', staged: true
  },
  enemies: [], projectiles: [], stuck: [], time: 0,
  sylladex: { cards: [], deck: { hand: [] } }
});
// What is drawn: the object and every object above it are visible.
const drawn = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const visibleIn = (obj) => { let n = 0; obj.traverse((o) => { if (o !== obj && drawn(o)) n++; }); return n; };

// Two-sided and see-through, and not flagged: what the renderer draws twice.
const doubledIn = (obj) => {
  const bad = [];
  obj.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (m && m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) bad.push(o.type);
    }
  });
  return bad;
};

test('a see-through two-sided material is drawn once: every one built here has forceSinglePass', () => {
  stubDom(() => {
    const s = new THREE.Scene();
    createGuardFx(s, sharedStub());
    createStuckArrows(s);
    createCardFx(s, sharedStub());
    createRageFx(s, sharedStub());
    createStormFx(s, sharedStub());
    createEffects(s, camera());
    createGristFx(s, sharedStub());
    eq(doubledIn(s).length, 0, 'doubled materials');
  });
});

test('every line group in render/ with transparent and DoubleSide also has forceSinglePass', () => {
  const files = [...readdirSync(new URL('../render', here)).filter((f) => f.endsWith('.js')).map((f) => `render/${f}`),
    ...readdirSync(new URL('../render/skaia', here)).filter((f) => f.endsWith('.js')).map((f) => `render/skaia/${f}`)];
  const bad = [];
  for (const f of files) {
    const lines = src(f).split('\n');
    lines.forEach((line, i) => {
      if (!line.includes('DoubleSide')) return;
      const win = lines.slice(Math.max(0, i - 3), i + 4).join('\n');
      if (win.includes('transparent: true') && !win.includes('forceSinglePass')) bad.push(`${f}:${i + 1}`);
    });
  }
  eq(bad.join(', '), '', 'lines without forceSinglePass');
});

test('the guard effects show nothing until a spawn; a spawn shows its one pool; after its life it is hidden', () => {
  const s = new THREE.Scene(), g = createGuardFx(s, sharedStub()), w = world(), cam = camera();
  g.update(1 / 60, w, cam);
  eq(visibleIn(s), 0, 'idle: nothing drawn');
  g.handle({ type: 'beat', pos: { x: 0, y: 1, z: 0 }, weapon: 'axe' }, w);
  eq(visibleIn(s), 1, 'the glint is drawn, and only it');
  g.update(0.1, w, cam);
  eq(visibleIn(s), 1, 'still on during its life');
  g.update(0.5, w, cam);
  eq(visibleIn(s), 0, 'after its life, hidden again');
});

test('the particle and star pools of effects.js show when spawned and hide after their life', () => {
  stubDom(() => {
    const s = new THREE.Scene(), fx = createEffects(s, camera());
    fx.update(1 / 60, null, camera());
    eq(visibleIn(s), 0, 'idle: nothing drawn');
    fx.pools.spark(0, 1, 0, 0, 1, 0, 0.5, 0xffffff);
    eq(visibleIn(s), 1, 'a spark shows the particle set, and only it');
    fx.update(0.3, null, camera());
    eq(visibleIn(s), 1, 'still on during its life');
    fx.update(0.4, null, camera());
    fx.update(1 / 60, null, camera());   // the frame the last one dies may still draw
    eq(visibleIn(s), 0, 'after its life, hidden');
    fx.pools.star({ x: 0, y: 1, z: 0 }, 0xffffff, 1, { time: 0.3 });
    ok(visibleIn(s) > 0, 'a star shows its pool');
    fx.update(1, null, camera());
    eq(visibleIn(s), 0, 'after its life, hidden');
  });
});

test('stuck arrows: nothing with no arrows; a free arrow shows it and its spike; none again when it is taken', () => {
  const s = new THREE.Scene(), sa = createStuckArrows(s);
  sa.update({ stuck: [], time: 0 });
  eq(visibleIn(s), 0, 'no arrows: nothing drawn');
  const arrow = { id: 1, pos: { x: 0, y: 0.5, z: 0 }, dir: { x: 0, y: 0, z: 1 }, enemyId: null, floor: true };
  sa.update({ stuck: [arrow], time: 0.2 });
  eq(visibleIn(s), 2, 'the arrow and its spike');
  sa.update({ stuck: [], time: 0.3 });
  eq(visibleIn(s), 0, 'taken: hidden again');
});

test('a card and its light: nothing drawn with no card on the floor or in hand', () => {
  stubDom(() => {
    const s = new THREE.Scene(), cards = createCardFx(s, sharedStub());
    cards.update(1 / 60, world(), null, null);
    eq(visibleIn(s), 0, 'no cards: nothing drawn');
    cards.reset();
    eq(visibleIn(s), 0, 'after a reset: nothing drawn');
  });
});

test('rage effects: nothing drawn before a burst', () => {
  stubDom(() => {
    const s = new THREE.Scene(), rage = createRageFx(s, sharedStub());
    rage.update(1 / 60, world(), camera());
    eq(visibleIn(s), 0, 'idle: nothing drawn');
  });
});

test('her storm: nothing drawn without Rage', () => {
  stubDom(() => {
    const s = new THREE.Scene(), storm = createStormFx(s, sharedStub());
    storm.update(1 / 60, world(), camera(), null);
    eq(visibleIn(s), 0, 'no Rage: nothing drawn');
  });
});

test('grist: a mesh for every kind a statue can drop, all hidden until a piece is on the board', () => {
  stubDom(() => {
    const s = new THREE.Scene(), grist = createGristFx(s, sharedStub());
    eq(s.children.length, 6, 'build, marble, chalk, ruby, amethyst and cobalt');
    grist.update(1 / 60, world(), camera());
    eq(visibleIn(s), 0, 'no grist: nothing drawn');
  });
});

test('ritardando: its stand-ins for the cap, the outline and every body colour are made hidden', () => {
  stubDom(() => {
    const s = new THREE.Scene();
    createRitardandoFx(s, camera());
    ok(s.children.length >= 3, 'the stand-ins are in the scene');
    eq(visibleIn(s), 0, 'and none is drawn');
  });
});

test('warmUp: the hidden things are drawn once, into one pixel, and everything goes back as it was', () => {
  const s = new THREE.Scene();
  const grp = new THREE.Group();
  grp.visible = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  mesh.visible = false;
  mesh.frustumCulled = true;
  grp.add(mesh);
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), 4);
  inst.count = 0; inst.visible = false;
  const empty = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  empty.visible = false;
  const skipped = new THREE.Group();
  skipped.visible = false;
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
  inside.visible = false;
  skipped.add(inside);
  s.add(grp, inst, empty, skipped);
  const seenAtRender = [];
  const r = {
    scissorTest: false, scissor: [0, 0, 9, 9], throwNext: false,
    getScissor(v) { v.set(...this.scissor); return v; }, getScissorTest() { return this.scissorTest; },
    setScissor(x, y, w, h) { this.scissor = [x, y, w, h]; }, setScissorTest(on) { this.scissorTest = on; },
    render() {
      seenAtRender.push({ grp: grp.visible, mesh: mesh.visible, culled: mesh.frustumCulled, inst: inst.visible, count: inst.count,
        empty: empty.visible, skipped: skipped.visible, test: this.scissorTest, box: [...this.scissor] });
      if (this.throwNext) throw new Error('driver says no');
    }
  };
  warmUp(r, s, camera(), { skip: [skipped] });
  const at = seenAtRender[0];
  eq(seenAtRender.length, 1, 'one draw');
  ok(at.grp && at.mesh && at.inst, 'the hidden things are drawn');
  eq(at.culled, false, 'not culled');
  eq(at.count, 1, 'an empty instanced mesh draws one');
  ok(!at.empty, 'a mesh with no positions stays hidden');
  ok(!at.skipped, 'a skipped object stays out');
  ok(at.test && at.box.join() === '0,0,1,1', 'a 1 pixel scissor');
  eq(grp.visible, false, 'group back');
  eq(mesh.visible, false, 'mesh back');
  eq(mesh.frustumCulled, true, 'culling back');
  eq(inst.count, 0, 'count back');
  eq(r.scissorTest, false, 'scissor test back');
  eq(r.scissor.join(), '0,0,9,9', 'scissor box back');
  eq(inside.visible, false, 'the skipped child untouched');
  // A draw that throws: no error comes out, and every flag is put back.
  const seen = [];
  r.throwNext = true;
  const warn = console.warn;
  console.warn = (msg) => seen.push(msg);
  try { warmUp(r, s, camera(), { skip: [skipped] }); } finally { console.warn = warn; }
  eq(seen.length, 1, 'the failure is reported once');
  eq(grp.visible, false, 'after a throw: group back');
  eq(inst.count, 0, 'after a throw: count back');
  eq(mesh.frustumCulled, true, 'after a throw: culling back');
});

test('the shaders are checked only in debug mode, and the busiest code makes no Math.hypot calls', () => {
  ok(/renderer\.debug\.checkShaderErrors = !!checkShaders;/.test(src('render/scene.js')), 'scene.js reads checkShaders');
  ok(/const debugMode = params\.get\('debug'\) === '1';/.test(src('main.js')) && /createScene\(canvas, \{ checkShaders: debugMode \}\)/.test(src('main.js')), 'main.js passes debug mode');
  ok(/warmUp\(view\.renderer, view\.scene, view\.camera, \{ skip: skaia\.roots \}\)/.test(src('main.js')), 'main.js warms up before the first frame');
  for (const f of ['render/rig.js', 'render/clipMath.js', 'render/animator.js', 'render/poser.js', 'render/actors.js']) {
    eq(src(f).includes('Math.hypot'), false, `${f} has Math.hypot`);
  }
});

// A small tree of elements, enough for the strife deck: children, data-weapon lookups and a class list that is kept.
function treeDom(fn) {
  let toggles = 0;
  const make = (tag) => {
    const names = new Set(), kids = [];
    const node = {
      tagName: tag.toUpperCase(), dataset: {}, style: { setProperty() {}, removeProperty() {} }, textContent: '', className: '', hidden: false,
      offsetWidth: 0, clientWidth: 1280, children: kids, parentElement: null,
      classList: {
        add: (...n) => n.forEach((x) => names.add(x)),
        remove: (...n) => n.forEach((x) => names.delete(x)),
        toggle: (n, on = !names.has(n)) => { toggles++; if (on) names.add(n); else names.delete(n); return on; },
        contains: (n) => names.has(n)
      },
      append(...k) { kids.push(...k); k.forEach((c) => { c.parentElement = node; }); },
      appendChild(k) { node.append(k); return k; },
      querySelectorAll(sel) {
        const out = [], walk = (n) => n.children.forEach((c) => { if (sel === '[data-weapon]' && c.dataset.weapon !== undefined) out.push(c); walk(c); });
        walk(node);
        return out;
      },
      querySelector() { return null; }, setAttribute() {}, addEventListener() {}, removeEventListener() {}, remove() {},
    };
    return node;
  };
  const prev = { doc: globalThis.document, win: globalThis.window };
  globalThis.document = { createElement: make, createElementNS: make, body: make('body') };
  globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 };
  try { return fn({ make, toggles: () => toggles, reset: () => { toggles = 0; } }); } finally { globalThis.document = prev.doc; globalThis.window = prev.win; }
}

test('the strife deck: the card marks follow the held weapon and the lists, and an unchanged update touches no card', () => {
  treeDom(({ make, toggles, reset }) => {
    const parent = make('div');
    const deck = createStrifeDeck(parent);
    const cards = [];
    const walk = (n) => n.children.forEach((c) => { if (c.dataset.weapon !== undefined) cards.push(c); walk(c); });
    walk(parent);
    ok(cards.length > 0, 'the deck has cards to mark');
    const check = (held, done, gone, msg) => {
      for (const c of cards) {
        const w = c.dataset.weapon;
        eq(c.classList.contains('is-held'), w === held, `${msg}: held ${w}`);
        eq(c.classList.contains('bk-done'), done.includes(w), `${msg}: done ${w}`);
        eq(c.classList.contains('bk-gone'), gone.includes(w), `${msg}: gone ${w}`);
      }
    };
    deck.update('axe', ['rpg'], null, ['bow']);
    check('axe', ['rpg'], ['bow'], 'first update');
    reset();
    deck.update('axe', ['rpg'], null, ['bow']);
    deck.update('axe', ['rpg'].slice(), null, ['bow'].slice());
    eq(toggles(), 0, 'the same held weapon and lists: no toggle at all');
    deck.update('bow', ['rpg'], null, ['bow']);
    check('bow', ['rpg'], ['bow'], 'the held weapon changed');
    deck.update('bow', ['rpg', 'axe'], null, ['bow']);
    check('bow', ['rpg', 'axe'], ['bow'], 'a done weapon added');
    deck.dispose();
  });
});

test('the motif effects: nothing drawn with no motif running (tempest, fugue, vibrato, crescendo, axe)', () => {
  stubDom(() => {
    const s = new THREE.Scene(), cam = camera(), w = world(), shared = sharedStub();
    const fxs = [createTempestFx(s), createFugueFx(s, shared), createVibratoFx(s, shared), createCrescendoFx(s), createAxeFx(s, shared)];
    for (const fx of fxs) {
      if (fx.update.length >= 3) fx.update(1 / 60, w, cam);
      else fx.update(1 / 60, w);
    }
    eq(visibleIn(s), 0, 'nothing is drawn');
  });
});

test('no effect inverts or darkens the whole picture with a CSS filter', () => {
  const files = readdirSync(new URL('../render', here)).filter((f) => f.endsWith('.js'));
  for (const f of files) {
    const text = src(`render/${f}`);
    ok(!text.includes('bk-impact'), `${f} sets no impact class`);
    ok(!text.includes('.impact('), `${f} calls no impact`);
  }
  ok(!src('ui/hud.css').includes('invert('), 'ui/hud.css has no invert filter');
});

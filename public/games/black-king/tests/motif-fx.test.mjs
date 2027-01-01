// motif-fx.test.mjs: the effects the fraymotifs share (render/epic.js, render/motifFx.js) and their own ones, fed with the
// events of real endings. Nothing is drawn while nothing happens, everything goes out again, and no event is unknown to them.
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif } from '../sim/motifs/index.js';
import { beginEnding } from '../sim/motifs/flow.js';
import { FINALE, FRAYMOTIFS } from '../data/fraymotifs.js';
import { MOTIF_LOOK, SHAKE } from '../data/visuals.js';
import { createEpic } from '../render/epic.js';
import { createMotifFx } from '../render/motifFx.js';
import { createFugueFx } from '../render/fugueFx.js';
import { createTempestFx } from '../render/tempestFx.js';
import { createVibratoFx } from '../render/vibratoFx.js';
import { createCrescendoFx } from '../render/crescendoFx.js';
import { createRageFx } from '../render/rageFx.js';
import { createRitardandoFx } from '../render/ritardandoFx.js';

const camera = () => { const c = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500); c.position.set(0, 3, -9); c.lookAt(0, 1, 0); c.updateMatrixWorld(); return c; };
const drawn = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const visibleIn = (scene) => { let n = 0; scene.traverse((o) => { if (o !== scene && (o.isMesh || o.isPoints || o.isLine) && drawn(o)) n++; }); return n; };
const noActors = { visual: () => null, markCut() {} };

// All of them over one scene, as main.js has them.
function stage() {
  const scene = new THREE.Scene(), cam = camera(), bad = [], page = globalThis.document;
  globalThis.document = undefined;   // another suite may have left a page behind; the effects run without one
  const num = (name) => (...a) => { if (a.flatMap((x) => (typeof x === 'object' && x ? [x.x ?? 0, x.y ?? 0, x.z ?? 0, x.time ?? 0] : [x])).some((x) => typeof x === 'number' && !Number.isFinite(x))) bad.push(name); };
  const shared = Object.fromEntries(['spark', 'dust', 'puff', 'star', 'ring', 'shock', 'ink'].map((n) => [n, num(n)]));
  const epic = shared.epic = createEpic(scene);
  const parts = { motif: createMotifFx(scene, shared), tempest: createTempestFx(scene, shared), fugue: createFugueFx(scene, shared), vibrato: createVibratoFx(scene, shared), crescendo: createCrescendoFx(scene, shared), rage: createRageFx(scene, shared), rit: createRitardandoFx(scene, cam, shared) };
  globalThis.document = page;
  return {
    scene, epic, bad, parts,
    frame(world, events, dt = DT) {
      for (const n of ['motif', 'tempest', 'fugue', 'vibrato', 'rage']) parts[n].handle(events, world);
      parts.rit.handle(events, world, noActors);
      epic.update(dt, cam);
      parts.motif.update(dt, world); parts.tempest.update(dt, world, noActors); parts.rit.update(dt, world, cam, noActors);
      parts.fugue.update(dt, world, cam); parts.vibrato.update(dt, world); parts.crescendo.update(dt, world, noActors); parts.rage.update(dt, world, cam);
    },
    reset() { epic.reset(); for (const p of Object.values(parts)) p.reset(); }
  };
}

// An actor with a skinned body, as far as the afterimages need it.
function skinned(scene) {
  const bone = new THREE.Bone(), geo = new THREE.BoxGeometry(0.5, 1.7, 0.3), n = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  const body = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()), root = new THREE.Group();
  body.add(bone); body.bind(new THREE.Skeleton([bone])); body.skeleton.computeBoneTexture();
  root.add(body); scene.add(root);
  return { visual: (id) => (id === 'player' ? { root } : null) };
}

test('every dodge leaves afterimages (at least 4 at 50 Rage), and they are gone soon after', () => {
  const seen = (rage) => {
    const scene = new THREE.Scene(), fx = createTempestFx(scene, {}), actors = skinned(scene), before = visibleIn(scene), w = createWorld({ seed: 1, scenario: 'empty' });
    w.motif = { id: 'tempest-tonic' };
    w.player.rage = rage;
    let most = 0;
    run(w, DT, { pressed: { avenge: true } });
    for (let i = 0; i < 40 && w.player.state === 'dodge'; i++) { fx.update(DT, w, actors); most = Math.max(most, visibleIn(scene) - before); run(w, DT, {}); }
    w.motif = null;   // the motif is over: her afterimages fade, and none are made
    for (let i = 0; i < 60; i++) fx.update(DT, w, actors);
    eq(visibleIn(scene), before, 'gone a second later');
    return most;
  };
  const full = seen(50);
  ok(full >= 4, `a dodge: ${full}`);
});

test('outside Tempest Tonic no afterimages are made, and those left when it ends are gone within a second', () => {
  const scene = new THREE.Scene(), fx = createTempestFx(scene, {}), actors = skinned(scene), before = visibleIn(scene), w = createWorld({ seed: 1, scenario: 'empty' });
  w.player.rage = 50;
  w.motif = { id: 'tempest-tonic' };
  run(w, DT, { pressed: { avenge: true } });
  for (let i = 0; i < 40 && w.player.state === 'dodge'; i++) { fx.update(DT, w, actors); run(w, DT, {}); }
  ok(visibleIn(scene) > before, 'afterimages while the motif runs');
  w.motif = null;
  w.player.state = 'dodge';   // still dodging, but the motif is over: no new afterimages
  for (let i = 0; i < 60; i++) fx.update(DT, w, actors);
  eq(visibleIn(scene), before, 'gone a second after the motif ends');
});

// A fight with this fraymotif in its finale, six enemies round her and a broken one in reach.
function fight(id, weapon = 'whip') {
  const w = createWorld({ seed: 3, scenario: 'empty' }), p = w.player;
  w.debug.freezeAI = true;
  p.anthem = 100; p.rage = 100; p.weapon = weapon;
  for (let i = 0; i < 6; i++) spawnEnemy(w, i === 4 ? 'rook' : 'pawn', v(Math.cos(i) * 5, 0, Math.sin(i) * 5));
  const near = spawnEnemy(w, 'pawn', v(p.facing.x * 2, 0, p.facing.z * 2));
  near.hp = near.maxHp * 0.1; near.broken = true;
  const start = run(w, DT, { pressed: { [`motif${Object.keys(FRAYMOTIFS).indexOf(id) + 1}`]: true } });
  ok(w.motif, `${id} starts`);
  return { w, near, start };
}
function finale(w) { w.motif.progress = w.motif.goal; w.motif.time = w.motif.duration - FINALE; return run(w, DT); }

test('epic: nothing is drawn while nothing happens; each picture shows, and goes out by itself', () => {
  const scene = new THREE.Scene(), epic = createEpic(scene), cam = camera(), at = { x: 0, y: 1, z: 0 }, to = { x: 4, y: 5, z: 2 }, up = { x: 0, y: 1, z: 0 };
  epic.update(DT, cam);
  eq(visibleIn(scene), 0, 'idle: nothing drawn');
  const pictures = {
    veil: [0x100000, 0.5, 0.4], flash: [0xffffff, 0.5, 0.3], lines: [0xffffff, 0.5, 0.3, at], pillar: [at, 0xff0000, 1, 10, 0.5], shell: [at, 0xff0000, 3, 0.4],
    bolt: [at, to, 0xff0000, 0.1, 0.3], arc: [at, 0xff0000, 2, 0.2], beam: [at, to, 0xff0000, 0.1, 0.4, 0.1], boom: [at, up, 0xffffff, 4, 0.4], wave: [at, 0xffffff, 8, 0.5], spikes: [at, 3, 12, 2]
  };
  for (const [name, args] of Object.entries(pictures)) {
    epic[name](...args);
    epic.update(DT, cam);
    eq(visibleIn(scene), 1, `${name}: one thing drawn`);
    for (let i = 0; i < 2 / DT; i++) epic.update(DT, cam);
    eq(visibleIn(scene), 0, `${name}: gone again`);
  }
  for (let i = 0; i < 80; i++) for (const [name, args] of Object.entries(pictures)) epic[name](...args);
  epic.update(DT, cam);
  epic.reset();
  eq(visibleIn(scene), 0, 'a reset hides it all, however much there was');
});

test('epic: a bolt with a tie follows its ends; a slot used again without one stands still', () => {
  const scene = new THREE.Scene(), epic = createEpic(scene), cam = camera();
  const bolt = () => { let m = null; scene.traverse((o) => { if (o.isMesh && o.material.vertexColors) m = o; }); return m; };
  // The ends of bolt 0 (the first slot): the first and the last joint of its main strand, each the middle of its two vertices.
  // A strand has 13 joints, two vertices each.
  const ends = () => {
    const a = bolt().geometry.attributes.position.array, mid = (j) => [0, 1, 2].map((k) => (a[(j * 2) * 3 + k] + a[(j * 2 + 1) * 3 + k]) / 2);
    return [mid(0), mid(12)];
  };
  const near = (p, q) => p.every((x, k) => Math.abs(x - q[k]) < 1e-3);
  const from = { x: 0, y: 1, z: 0 }, to = { x: 4, y: 5, z: 2 }, moved = { x: 7, y: 2, z: -3 }, away = { x: 10, y: 1, z: 10 };
  let ties = 0;
  const tie = (f, t) => { ties++; f.set(moved.x, moved.y, moved.z); t.set(moved.x + 2, moved.y + 2, moved.z + 2); };
  epic.bolt(from, to, 0xff0000, 0.1, 0.5, 0xffffff, tie);
  epic.update(DT, cam);
  epic.update(DT, cam);   // the tie moves the ends before this frame's shape
  ok(ties >= 2, 'the tie is called while it is on');
  const [s1, e1] = ends();
  ok(near(s1, [moved.x, moved.y, moved.z]), `the first end followed its tie: ${s1}`);
  ok(near(e1, [moved.x + 2, moved.y + 2, moved.z + 2]), `the last end followed its tie: ${e1}`);
  // Time out the bolt, then use the slot again with no tie: its ends stay where they are put.
  for (let i = 0; i < 0.6 / DT; i++) epic.update(DT, cam);
  const before = ties;
  epic.bolt(away, { x: 12, y: 3, z: 10 }, 0xff0000, 0.1, 0.5);
  epic.update(DT, cam);
  epic.update(DT, cam);
  const [s2, e2] = ends();
  ok(ties === before, 'no tie is called for the bolt without one');
  ok(near(s2, [away.x, away.y, away.z]), `the reused slot starts where it was put: ${s2}`);
  ok(near(e2, [12, 3, 10]), `and ends where it was put: ${e2}`);
});

// The document the effects of this file use while they are made and run: a page with an element for each thing made.
function pageDom() {
  const made = [];
  const el = () => {
    const names = new Set(), node = {
      className: '', style: { setProperty(k, val) { node.style[k] = val; } }, textContent: '', offsetWidth: 0,
      classList: { add: (n) => names.add(n), remove: (n) => names.delete(n), has: (n) => names.has(n) },
      setAttribute() {}, replaceChildren() {}, append() {}
    };
    made.push(node);
    return node;
  };
  globalThis.document = { createElement: el, body: { append() {} }, getElementById: () => null };
  return made;
}

test('no fraymotif adds a staff, notes or points of its own to the scene', () => {
  const page = globalThis.document, made = pageDom();
  try {
    const scene = new THREE.Scene(), epic = createEpic(scene), before = scene.children.length;
    const shared = { epic, spark() {}, dust() {}, star() {}, ink() {}, puff() {}, ring() {}, shock() {} };
    const fx = createMotifFx(scene, shared);
    eq(scene.children.length, before, 'making the effect adds nothing to the scene');
    for (const id of Object.keys(FRAYMOTIFS)) {
      const w = { motif: { id, armed: false, data: {} }, player: { pos: { x: 0, y: 0, z: 0 } } };
      fx.handle([{ type: 'motifStart', id }], w);
      fx.update(DT, w);
      fx.handle([{ type: 'motifArmed', id }], w);
      w.motif.armed = true;
      for (let t = 0; t < 2; t += DT) fx.update(DT, w);
      fx.handle([{ type: 'motifEnd', id }], w);
      w.motif = null;
      fx.update(DT, w);
    }
    let points = 0;
    scene.traverse((o) => { if (o.isPoints) points++; });
    eq(points, 0, 'no points in the scene');
    eq(scene.children.length, before, 'nothing added while the fraymotifs ran');
    ok(made.length > 0, 'the page elements of the name and the edges are made');
  } finally { globalThis.document = page; }
});

test('the edges of the picture burn in the finale and go out when the motif is over', () => {
  const page = globalThis.document, made = pageDom();
  try {
    const scene = new THREE.Scene(), epic = createEpic(scene);
    const fx = createMotifFx(scene, { epic, spark() {}, dust() {}, star() {}, ink() {}, puff() {}, ring() {}, shock() {} });
    const edge = made.find((n) => n.className === 'bk-motif-edge');
    ok(edge, 'the edge element is made');
    ok(!edge.classList.has('is-on'), 'the edges start out');
    const w = { motif: { id: 'fury-fugue', armed: false, data: {} }, player: { pos: { x: 0, y: 0, z: 0 } } };
    fx.handle([{ type: 'motifStart', id: 'fury-fugue' }], w);
    ok(!edge.classList.has('is-on'), 'the opening does not burn them');
    fx.handle([{ type: 'motifArmed', id: 'fury-fugue' }], w);
    ok(edge.classList.has('is-on'), 'armed: they burn');
    w.motif.armed = true;
    for (let t = 0; t < 1; t += DT) fx.update(DT, w);
    ok(edge.classList.has('is-on'), 'still burning through the finale');
    fx.handle([{ type: 'motifEnd', id: 'fury-fugue' }], w);
    ok(!edge.classList.has('is-on'), 'out when the motif ends');
  } finally { globalThis.document = page; }
});

test('every fraymotif has its colours, and opens with its pictures and goes out after them', () => {
  for (const id of Object.keys(FRAYMOTIFS)) {
    ok(MOTIF_LOOK[id], `${id} has colours`);
    const s = stage(), { w, start } = fight(id);
    s.frame(w, start);
    ok(visibleIn(s.scene) >= 6, `${id}: the opening shows ${visibleIn(s.scene)} things`);
    for (let t = 0; t < 2; t += DT) s.frame(w, run(w, DT));
    w.motif = null;
    for (let t = 0; t < 2; t += DT) s.frame(w, []);
    eq(visibleIn(s.scene), 0, `${id}: nothing left`);
    eq(s.bad.join(), '', `${id}: no NaN in a particle`);
  }
});

test('the endings: their effects take every event of a real one, for every weapon, and all of it goes out', () => {
  const runs = [
    ...['whip', 'polearm', 'dualKnife', 'ballAndChain', 'axe'].map((weapon) => ['fury-fugue', weapon, (w) => run(w, DT, { pressed: { abuse: true } })]),
    ['vengeful-vibrato', 'whip', (w, near) => { w.motif.data.counter = near.id; return run(w, DT); }],
    ['raucous-ritardando', 'whip', (w) => [...run(w, DT, { pressed: { abuse: true }, held: { abuse: true } }), ...run(w, DT * 2)]],
    ['discordant-crescendo', 'whip', (w) => { beginEnding(w, 1); return run(w, DT); }],
    ['tempest-tonic', 'whip', (w) => { beginEnding(w, 1); return run(w, DT); }]
  ];
  for (const [id, weapon, deed] of runs) {
    const s = stage(), { w, near, start } = fight(id, weapon), L = `${id} ${weapon}`;
    s.frame(w, [...start, ...finale(w)]);
    s.frame(w, deed(w, near));
    ok(w.motif?.ending, `${L}: the ending began`);
    let most = 0;
    for (let t = 0; w.motif && t < 20; t += DT) { s.frame(w, run(w, DT)); most = Math.max(most, visibleIn(s.scene)); }
    ok(!w.motif, `${L}: it ended`);
    ok(most >= 5 && most < 90, `${L}: ${most} things at most in one picture`);
    for (let t = 0; t < 3; t += DT) s.frame(w, []);
    eq(visibleIn(s.scene), 0, `${L}: nothing left`);
    eq(s.bad.join(), '', `${L}: no NaN in a particle`);
    s.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) ok(o.matrix.elements.every(Number.isFinite), `${L}: a mesh stands somewhere`); });
  }
});

test('the big moments of the endings shake the picture', () => {
  for (const type of ['fugueRip', 'fugueLash', 'fugueCrack', 'fugueBurst', 'fugueFling', 'fugueSmash', 'fugueFall', 'motifStart']) ok(SHAKE[type] > 0, type);
});

// world-fx.test.mjs: what a fraymotif does to the whole world (render/worldFx.js): the look of each, its fade, the blade's
// grey, the copy of the picture, the order it is drawn in, the stencil share of the scenery and the bodies, and the purple
// lightning that falls while Discordant Crescendo runs (render/crescendoFx.js). Fed with plain world objects: a motif is
// its id, its data and its film flag.
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, near } from './kit.mjs';
import { DT } from '../sim/world.js';
import { WORLD_LOOK, WORLD_FADE } from '../data/visuals.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { createWorldFx, asScenery, SCENERY } from '../render/worldFx.js';
import { createEpic } from '../render/epic.js';
import { createCrescendoFx } from '../render/crescendoFx.js';

const make = () => {
  const scene = new THREE.Scene(), fx = createWorldFx(scene);
  return { fx, mesh: scene.getObjectByName('worldLook'), body: scene.getObjectByName('worldBodies') };
};
const motif = (id, data = {}, film = false) => ({ motif: { id, data, film } });
const secs = (fx, world, s) => { for (let t = 0; t < s - 1e-9; t += DT) fx.update(DT, world); };
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('no motif: the look is hidden, and the picture is not changed', () => {
  const { fx, mesh } = make();
  ok(mesh, 'the mesh is in the scene, named worldLook');
  eq(mesh.visible, false, 'made hidden');
  for (let i = 0; i < 60; i++) fx.update(DT, { motif: null });
  eq(mesh.visible, false, 'still hidden');
  eq(fx.on(), false, 'on() says so');
});

test('each look of WORLD_LOOK shows at once, and after a second it is at its own values', () => {
  for (const id of Object.keys(WORLD_LOOK)) {
    const { fx, mesh } = make(), L = WORLD_LOOK[id], u = mesh.material.uniforms;
    fx.update(DT, motif(id));
    ok(mesh.visible && fx.on(), `${id}: shown at once`);
    secs(fx, motif(id), 1);
    const tint = L.tint || [1, 1, 1];
    near(u.uRamp.value, L.ramp || 0, 1e-6, `${id}: ramp`);
    near(u.uMute.value, L.mute || 0, 1e-6, `${id}: mute`);
    near(u.uTint.value.x, tint[0], 1e-6, `${id}: tint r`);
    near(u.uTint.value.y, tint[1], 1e-6, `${id}: tint g`);
    near(u.uTint.value.z, tint[2], 1e-6, `${id}: tint b`);
    if (L.low) near(u.uLow.value.x, L.low[0], 1e-6, `${id}: low`);
    if (L.mid) near(u.uMid.value.y, L.mid[1], 1e-6, `${id}: mid`);
    if (L.high) near(u.uHigh.value.z, L.high[2], 1e-6, `${id}: high`);
  }
});

test('tempest tonic has no look here: its rain is render/tempestFx.js', () => {
  const { fx, mesh } = make();
  secs(fx, motif('tempest-tonic'), 1);
  eq(mesh.visible, false, 'hidden');
});

test('when the motif ends the look fades out, and is hidden within WORLD_FADE.fall', () => {
  for (const id of Object.keys(WORLD_LOOK)) {
    const { fx, mesh } = make();
    secs(fx, motif(id), 1);
    secs(fx, { motif: null }, 0.3);
    ok(mesh.visible, `${id}: still there halfway down its fade`);
    secs(fx, { motif: null }, WORLD_FADE.fall + 0.1 - 0.3);
    eq(mesh.visible, false, `${id}: hidden after its fade`);
  }
});

test('a new look during a fade takes over at once, and goes on from the strength the old one had', () => {
  const { fx, mesh } = make(), u = mesh.material.uniforms;
  secs(fx, motif('vengeful-vibrato'), 1);
  secs(fx, { motif: null }, 0.2);
  fx.update(DT, motif('raucous-ritardando'));
  near(u.uRamp.value, 0, 1e-9, 'no ramp at once: the new look has none');
  ok(u.uMute.value < WORLD_LOOK['raucous-ritardando'].mute && u.uMute.value > 0.3, `the new grey is part way in: ${u.uMute.value}`);
  secs(fx, motif('raucous-ritardando'), 1);
  near(u.uMute.value, WORLD_LOOK['raucous-ritardando'].mute, 1e-6, 'at its own values');
});

test('raucous ritardando with the blade out: grey and tint move to the blade\'s own values, and back', () => {
  const L = WORLD_LOOK['raucous-ritardando'], B = L.blade;
  for (const blade of [motif('raucous-ritardando', { blade: true }), motif('raucous-ritardando', {}, true)]) {
    const { fx, mesh } = make(), u = mesh.material.uniforms;
    secs(fx, blade, 1);
    near(u.uMute.value, B.mute, 0.01, 'the grey is the blade\'s');
    near(u.uTint.value.x, B.tint[0], 0.01, 'the tint is the blade\'s, red');
    near(u.uTint.value.z, B.tint[2], 0.01, 'the tint is the blade\'s, blue');
  }
  const { fx, mesh } = make(), u = mesh.material.uniforms;
  secs(fx, motif('raucous-ritardando', { blade: true }), 1);
  secs(fx, motif('raucous-ritardando'), 1);
  near(u.uMute.value, L.mute, 0.01, 'put away: the grey is its own again');
  near(u.uTint.value.x, L.tint[0], 0.01, 'put away: the tint is its own again');
});

test('the look is drawn under every effect of epic.js, and the veil (4.5) is the lowest of them', () => {
  const { mesh } = make();
  eq(mesh.renderOrder, 4.4, 'its order');
  const es = new THREE.Scene();
  createEpic(es);
  let lowest = Infinity;
  es.traverse((o) => { if (o.isMesh && o.renderOrder > 0) lowest = Math.min(lowest, o.renderOrder); });
  ok(lowest === 4.5, `epic's lowest order is the veil at 4.5, got ${lowest}`);
  ok(mesh.renderOrder < lowest, 'the look is under all of them');
});

test('no look mentions an edge: the outline of the picture is gone', () => {
  for (const L of Object.values(WORLD_LOOK)) {
    ok(!('edge' in L) && !('edgeColor' in L), 'no edge in a look');
  }
  ok(!src('../render/worldFx.js').includes('Edge') && !src('../render/worldFx.js').includes('uEdge'), 'no edge in worldFx.js');
});

test('reset hides the look at once, whatever it was doing', () => {
  const { fx, mesh, body } = make();
  secs(fx, motif('fury-fugue'), 1);
  ok(mesh.visible && body.visible, 'shown first, both meshes');
  fx.reset();
  eq(mesh.visible, false, 'hidden at once');
  eq(body.visible, false, 'the bodies too');
  fx.update(DT, { motif: null });
  eq(mesh.visible, false, 'and stays hidden with no motif');
});

test('asScenery: marks the mesh\'s pixels with SCENERY, drawn after the bodies, and returns the mesh', () => {
  const mat = new THREE.MeshBasicMaterial(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
  eq(asScenery(mesh), mesh, 'returns the mesh');
  eq(SCENERY, 1, 'the scenery value');
  eq(mat.stencilWrite, true, 'writes the stencil');
  eq(mat.stencilRef, SCENERY, 'the value it writes');
  eq(mat.stencilFunc, THREE.AlwaysStencilFunc, 'always passes');
  eq(mat.stencilZPass, THREE.ReplaceStencilOp, 'replaces where the depth test passes');
  eq(mesh.renderOrder, 0.5, 'drawn after the bodies (order 0)');
  const high = asScenery(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  high.renderOrder = 1;
  asScenery(high);
  eq(high.renderOrder, 1, 'a higher order is kept');
});

test('bodies 1: the look takes everything, so the main mesh has no stencil test and the bodies mesh is hidden', () => {
  const { fx, mesh, body } = make();
  // No look in WORLD_LOOK has bodies 1 (it is the default when a look has none), so one is made for this test only.
  WORLD_LOOK['test-full'] = { ramp: 0.5, low: [0, 0, 0], mid: [0.5, 0.5, 0.5], high: [1, 1, 1] };
  try {
    secs(fx, motif('test-full'), 1);
    ok(mesh.visible, 'shown');
    eq(mesh.material.stencilWrite, false, 'no stencil test');
    eq(body.visible, false, 'worldBodies hidden');
  } finally {
    delete WORLD_LOOK['test-full'];
  }
});

test('bodies 0 (discordant crescendo): the main mesh tests the scenery\'s value and worldBodies is hidden', () => {
  const { fx, mesh, body } = make();
  eq(WORLD_LOOK['discordant-crescendo'].bodies, 0, 'discordant has bodies 0');
  secs(fx, motif('discordant-crescendo'), 1);
  ok(mesh.visible, 'shown');
  eq(mesh.material.stencilWrite, true, 'stencil test on');
  eq(mesh.material.stencilFunc, THREE.EqualStencilFunc, 'passes where the scenery is');
  eq(mesh.material.stencilRef, SCENERY, 'the scenery value');
  eq(mesh.material.stencilWriteMask, 0, 'writes nothing');
  eq(body.visible, false, 'worldBodies hidden');
});

test('bodies between 0 and 1 (fury fugue): both show, the scenery at the full look and the bodies at the look times bodies', () => {
  const { fx, mesh, body } = make(), L = WORLD_LOOK['fury-fugue'];
  secs(fx, motif('fury-fugue'), 1);
  ok(mesh.visible && body.visible, 'both shown');
  eq(mesh.material.stencilFunc, THREE.EqualStencilFunc, 'the scenery pass tests equal');
  eq(body.material.stencilFunc, THREE.NotEqualStencilFunc, 'the bodies pass tests not equal');
  eq(body.material.stencilRef, SCENERY, 'the same value');
  near(mesh.material.uniforms.uRamp.value, L.ramp, 1e-6, 'the scenery takes the whole ramp');
  near(body.material.uniforms.uRamp.value, L.ramp * L.bodies, 1e-6, 'the bodies take the ramp times bodies');
  near(body.material.uniforms.uHigh.value.z, L.high[2], 1e-6, 'the bodies pass has the look\'s colours');
  ok(body.renderOrder > mesh.renderOrder && mesh.renderOrder === 4.4, 'drawn after worldLook');
});

test('after the motif ends, both meshes hide', () => {
  const { fx, mesh, body } = make();
  secs(fx, motif('fury-fugue'), 1);
  secs(fx, { motif: null }, WORLD_FADE.fall + 0.1);
  eq(mesh.visible, false, 'worldLook hidden');
  eq(body.visible, false, 'worldBodies hidden');
});

test('the scenery marks itself: skaia.js, sky.js and fieldFx.js use asScenery, and the renderer asks for a stencil buffer', () => {
  ok(/asScenery\(terrainSet\.mesh\)/.test(src('../render/skaia.js')), 'skaia.js marks the terrain');
  ok(/asScenery\(propSet\.mesh\)/.test(src('../render/skaia.js')), 'skaia.js marks the props');
  ok(/asScenery\(dome\)/.test(src('../render/skaia/sky.js')), 'sky.js marks the dome');
  ok(/asScenery\(/.test(src('../render/fieldFx.js')), 'fieldFx.js marks the statues and blocks');
  ok(/stencil:\s*true/.test(src('../render/scene.js')), 'scene.js asks for a stencil buffer');
});

test('the copy: a texture the size of the drawing buffer, made again when that changes, copied only to the screen', () => {
  const { mesh } = make(), u = mesh.material.uniforms, copies = [];
  let target = null;
  const r = {
    w: 800, h: 600,
    getDrawingBufferSize(out) { out.set(this.w, this.h); return out; },
    getRenderTarget() { return target; },
    copyFramebufferToTexture(t) { copies.push(t); }
  };
  mesh.onBeforeRender(r);
  eq(copies.length, 1, 'one copy to the screen');
  const tex = u.tWorld.value;
  ok(tex && copies[0] === tex, 'copied into the texture');
  eq(tex.image.width, 800, 'its width');
  eq(tex.image.height, 600, 'its height');
  mesh.onBeforeRender(r);
  eq(u.tWorld.value, tex, 'same size: the same texture');
  r.w = 1024;
  mesh.onBeforeRender(r);
  const next = u.tWorld.value;
  ok(next !== tex, 'a new size: a new texture');
  eq(next.image.width, 1024, 'its new width');
  target = {};
  const before = copies.length;
  mesh.onBeforeRender(r);
  eq(copies.length, before, 'a render target is set: nothing copied');
});

// Discordant Crescendo's lightning: a fake epic records each bolt with the time it fell at.
function lightning({ seconds = 10, motifOn = true, film = false, rage = false, done = [], pos = { x: 3, y: 0, z: -4 } } = {}) {
  const scene = new THREE.Scene(), log = [];
  let clock = 0;
  const epic = {
    bolt(from, to, hex, wide) { log.push({ at: clock, to: { ...to }, wide }); },
    pillar() {}, wave() {}, shell() {}, spikes() {}
  };
  const nop = () => {};
  const fx = createCrescendoFx(scene, { epic, spark: nop, star: nop, dust: nop, ring: nop, shock: nop, puff: nop, ink: nop });
  const world = { motif: motifOn ? { id: 'discordant-crescendo', film, data: { done } } : null, player: { pos: { ...pos }, rageMode: rage } };
  for (let i = 0; i < seconds / DT; i++) { clock += DT; fx.update(DT, world, null); }
  return log;
}
const strikes = (log) => log.filter((b) => b.wide === 0.4);   // the falling ones; the ember bolts of Rage Mode are thinner

test('discordant crescendo: bolts fall on the board while it runs, the first a moment after the start', () => {
  const log = strikes(lightning({ seconds: 10 }));
  ok(log.length >= 5, `at least five bolts in ten seconds, got ${log.length}`);
  ok(log[0].at >= 0.38, `the first one falls after 0.4 s, at ${log[0].at}`);
});

test('discordant crescendo: no bolts without the motif, and none during its film', () => {
  eq(strikes(lightning({ motifOn: false })).length, 0, 'no motif: none');
  eq(lightning({ film: true, rage: true }).length, 0, 'the film: none, not even the ember bolts');
});

test('discordant crescendo: the bolts fall more often as its weapons are done', () => {
  const none = strikes(lightning({ seconds: 10, done: [] })).length, all = strikes(lightning({ seconds: 10, done: WEAPON_ORDER })).length;
  ok(all > none, `all done ${all} bolts, none done ${none}`);
});

test('discordant crescendo: every bolt lands inside the arena, also from the arena\'s edge', () => {
  const edge = TUNING.arena.half - 2;
  for (const pos of [{ x: 3, y: 0, z: -4 }, { x: 60, y: 0, z: -60 }]) {
    for (const b of strikes(lightning({ seconds: 10, pos }))) {
      ok(Math.abs(b.to.x) <= edge + 1e-9 && Math.abs(b.to.z) <= edge + 1e-9, `inside: ${b.to.x}, ${b.to.z}`);
    }
  }
});

// figures.test.mjs: the stick figures' cost (render/rig.js, rigBody.js, actors.js, animator.js): one body geometry per kind,
// detail levels, only the figures in view are posed, far ones on alternate frames, and the shadows in one draw.
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, near } from './kit.mjs';
import { createStickFigure, weaponParts } from '../render/rig.js';
import { bodyGeometry, rageBody, v as P3 } from '../render/rigBody.js';
import { createAnimator } from '../render/animator.js';
import { createActors } from '../render/actors.js';
import { createWeaponSwap } from '../render/weaponSwap.js';
import { detailFor, figureDistance } from '../render/figureView.js';
import { CLIPS } from '../anims/index.js';
import { POSED_BONES } from '../anims/bones.js';

// The shadow texture and the outlines draw on a canvas. Node has none, so a stub stands in (its pixels are never read).
if (!globalThis.document) {
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
}

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const box = (g) => { g.computeBoundingBox(); return [g.boundingBox.min.toArray(), g.boundingBox.max.toArray()]; };
const near3 = (a, b, tol, msg) => a.forEach((x, i) => near(x, b[i], tol, `${msg} [${i}]`));
const flush = () => new Promise((r) => setTimeout(r, 0));
const dtStep = 1 / 60;

// ---- the body ----

// The box at scale 1: level 1 grows it by 1.1 cm and level 2 by 2.9 cm (its 4-sided rings are 21 percent wider on the axes).
// A bigger body grows more (heavy at 1.25: 4.9 cm at level 2). That is the rule's cost, and it only shows far away.
test('the box of the lower levels: within 2 cm at level 1 and 3 cm at level 2, at scale 1', () => {
  const [fmin, fmax] = box(bodyGeometry(1, 'normal', 0));
  for (const [lvl, tol] of [[1, 0.02], [2, 0.03]]) {
    const [min, max] = box(bodyGeometry(1, 'normal', lvl));
    near3(min, fmin, tol, `level ${lvl} min`);
    near3(max, fmax, tol, `level ${lvl} max`);
  }
});

test('level 0 is the body it always was: 972 triangles, 2916 vertices, the same box', () => {
  const g = bodyGeometry(1, 'normal', 0);
  eq(tris(g), 972, 'triangles');
  eq(g.attributes.position.count, 2916, 'vertices');
  const [min, max] = box(g);
  near3(min, [-0.7823081016540527, 0.004999999888241291, -0.14000000059604645], 1e-9, 'min');
  near3(max, [0.7823081016540527, 1.6799999475479126, 0.1899999976158142], 1e-9, 'max');
  eq(bodyGeometry(1, 'normal', 0) === g, true, 'shared');
});

test('the lower levels have fewer triangles, and valid skin weights', () => {
  for (const [s, build] of [[1, 'normal'], [0.65, 'slim'], [1.25, 'heavy']]) {
    const full = bodyGeometry(s, build, 0);
    const one = bodyGeometry(s, build, 1), two = bodyGeometry(s, build, 2);
    ok(tris(one) < tris(full) && tris(two) < tris(one), `${build} ${s}: ${tris(full)} > ${tris(one)} > ${tris(two)}`);
    eq(tris(bodyGeometry(1, 'normal', 1)), 612, 'level 1 triangles');
    eq(tris(bodyGeometry(1, 'normal', 2)), 324, 'level 2 triangles');
    for (const g of [one, two]) {
      const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      for (let i = 0; i < si.count; i++) {
        for (let k = 0; k < 4; k++) ok(si.getComponent(i, k) < POSED_BONES.length + 20, 'bone index');
        near(sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i), 1, 1e-6, 'weights');
      }
    }
  }
});

test('two figures of a kind share one body and one weapon geometry, and a weapon switch or a form change disposes none', () => {
  const a = createStickFigure({ height: 1.7 }), b = createStickFigure({ height: 1.7 });
  eq(a.body.geometry === b.body.geometry, true, 'body');
  const seen = [];
  const watch = (g) => { const d = g.dispose; g.dispose = () => { seen.push(g); d.call(g); }; return g; };
  watch(a.body.geometry); watch(weaponParts('axe')); watch(weaponParts('whip'));
  a.setWeapon('axe'); b.setWeapon('axe');
  eq(a.weaponMeshes.R.geometry === b.weaponMeshes.R.geometry, true, 'weapon geometry');
  eq(a.weaponMeshes.R.material === b.weaponMeshes.R.material, true, 'weapon material');
  a.setWeapon('whip'); a.setForm('rage'); a.setForm('normal'); a.setDetail(2); a.setDetail(0); a.setOffhand('shield'); a.setOffhand(null);
  eq(seen.length, 0, 'disposed');
});

test('a put-away weapon is taken off and freed, but its shared geometry is not', () => {
  const swap = createWeaponSwap({ clips: CLIPS });
  const rig = createStickFigure({});
  rig.setWeapon('axe');
  const put = rig.letGo(rig.bones.chest);
  const geo = put[0].geometry;
  let disposed = 0;
  const d = geo.dispose; geo.dispose = () => { disposed++; d.call(geo); };
  const vis = { rig, swap: null, putAway: put.map((mesh) => ({ mesh, t: 0, from: mesh.position.clone(), size: 1 })), overUntil: 0 };
  swap.drop(vis);
  eq(vis.putAway.length, 0, 'put-away list');
  eq(disposed, 0, 'shared geometry disposed');
  eq(rig.bones.chest.children.includes(put[0]), false, 'taken off the chest');
});

test('the rage body is shared, and setDetail in the rage form only remembers the level', () => {
  const rig = createStickFigure({});
  rig.setForm('rage');
  eq(rig.body.geometry === rageBody(1, 'normal'), true, 'rage body');
  const rageGeo = rig.body.geometry;
  rig.setDetail(2);
  eq(rig.body.geometry === rageGeo, true, 'still the rage body');
  eq(rig.detail, 2, 'remembered');
  rig.setForm('normal');
  eq(rig.body.geometry === bodyGeometry(1, 'normal', 2), true, 'normal form at the remembered level');
});

// ---- detail by distance ----

test('detailFor: the levels by distance, with the 0.9 step back', () => {
  eq(detailFor(10), 0); eq(detailFor(20), 1); eq(detailFor(31), 2);
  eq(detailFor(28, 2), 2, 'stays at 2 until 27 m');
  eq(detailFor(26, 2), 1, 'back to 1 below 27 m');
  eq(detailFor(14, 1), 1, 'stays at 1 until 13.5 m');
  eq(detailFor(13, 1), 0, 'back to 0 below 13.5 m');
  near(figureDistance(20, 3.4), 10, 1e-9, 'a figure twice a pawn counts half the distance');
  near(figureDistance(20, 1.6), 20, 1e-9, 'a pawn counts its own distance');
});

// ---- posing ----

// Runs the animator through a list of updates: true poses, false only moves the clocks.
function drive(rig, anim, flags) {
  for (const pose of flags) anim.update(dtStep, pose);
  return rig;
}
const bonesOf = (rig) => POSED_BONES.map((n) => [...rig.bones[n].quaternion.toArray(), ...rig.bones[n].position.toArray()]);
const same = (a, b, msg) => {
  for (let i = 0; i < a.length; i++) for (let k = 0; k < a[i].length; k++) near(a[i][k], b[i][k], 1e-9, `${msg} bone ${i}`);
};

test('animator.update(dt, false) for 37 steps, then one posed step, gives the same bones as 38 posed steps', () => {
  const loop = CLIPS.idle, one = CLIPS.dodge, phased = CLIPS.run;
  const cases = [
    { name: 'looping clip', start: (a) => a.play(loop) },
    { name: 'one-shot clip', start: (a) => a.play(one) },
    { name: 'with an overlay', start: (a) => { a.play(loop); a.playOver(CLIPS.block, { fade: 0.05 }); } },
    { name: 'with phases', start: (a) => a.play(phased, { phases: [0.2, 0.3, 0.2] }) },
    { name: 'after a fade', start: (a) => { a.play(loop); } , then: (a) => a.play(phased, { fade: 0.2 }) },
  ];
  for (const c of cases) {
    const run = (pattern) => {
      const rig = createStickFigure({});
      const anim = createAnimator(rig);
      c.start(anim);
      for (let i = 0; i < 5; i++) anim.update(dtStep);   // a few posed steps first, so a fade has a pose to start from
      if (c.then) c.then(anim);
      drive(rig, anim, pattern);
      rig.root.updateMatrixWorld(true);
      return { rig, anim };
    };
    const posed = run(new Array(38).fill(true));
    const skipped = run([...new Array(37).fill(false), true]);
    same(bonesOf(skipped.rig), bonesOf(posed.rig), c.name);
    eq(skipped.anim.elapsed.toFixed(9), posed.anim.elapsed.toFixed(9), `${c.name}: clock`);
  }
});

// A camera at the origin looking along `look` (a point), with the figures in front of it.
function cameraAt(look) {
  const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 200);
  cam.position.set(0, 1.5, 0);
  cam.lookAt(look[0], look[1], look[2]);
  cam.updateMatrixWorld();
  return cam;
}
const PLAYER = () => ({ id: 'player', pos: P3(0, 0, 0), up: P3(0, 1, 0), facing: P3(0, 0, -1), vel: P3(0, 0, 0), state: 'free', stateTime: 0, grounded: true, weapon: 'whip', attack: null });
const foe = (id, z, extra = {}) => ({
  id, type: 'pawn', pos: P3(0, 0, z), up: P3(0, 1, 0), facing: P3(0, 0, 1), vel: P3(0, 0, 0), state: 'idle', stateTime: 0,
  grounded: true, mood: 'calm', antagonized: false, ...extra,
});

// A world with the player and the given enemies, and the actors that draw them (rigs attached). Her own model is still on
// its way unless `hers` is set, so the counts below are the enemies' alone.
async function fixture(enemies, { hers = false } = {}) {
  const loadCharacter = (name) => (name === 'alexis' && !hers ? new Promise(() => {}) : Promise.resolve(createStickFigure({})));
  const rig = { createStickFigure, loadCharacter };
  const scene = new THREE.Scene();
  const actors = createActors({ scene, rig, animator: createAnimator, clips: CLIPS });
  const w = { time: 0, enemyTimeScale: 1, player: PLAYER(), enemies };
  actors.step(w, []);
  await flush();
  return { scene, actors, w };
}
// One render frame with the world stepped on by dt.
function frame(f, camera, alpha = 1) {
  f.w.time += dtStep;
  f.actors.step(f.w, []);
  f.actors.render(alpha, dtStep, f.w.time, dtStep, camera);
}

test('an enemy out of view is not posed, its clock runs, and it is posed again on return at the right clip time', async () => {
  const f = await fixture([foe('e1', 20)]);
  const away = cameraAt([0, 1.5, -10]), back = cameraAt([0, 1.5, 10]);
  const vis = f.actors.visual('e1');
  frame(f, back);
  const start = vis.animator.elapsed;
  for (let i = 0; i < 20; i++) frame(f, away);
  eq(vis.seen, false, 'not in view');
  eq(vis.root.visible, false, 'hidden');
  eq(f.actors.stats().posed, 0, 'nothing is posed');
  near(vis.animator.elapsed - start, 20 * dtStep, 1e-6, 'clock ran');
  frame(f, back);
  eq(vis.seen, true, 'in view again');
  near(vis.animator.elapsed - start, 21 * dtStep, 1e-6, 'clock after return');
  ok(bonesOf(vis.rig).some((b) => Math.abs(b[0]) + Math.abs(b[1]) + Math.abs(b[2]) > 1e-6), 'posed');
});

test('a taunt is seen from its first frame to its last, also when she was running as it began', async () => {
  const f = await fixture([], { hers: true });
  const cam = cameraAt([0, 1.5, -10]), p = f.w.player;
  p.vel = P3(0, 0, -7.5);
  p.taunt = { clip: 'whip_taunt_beckon' };
  f.actors.step(f.w, [{ type: 'taunt', clip: 'whip_taunt_beckon', duration: 1.2 }]);
  for (let i = 0; i < 60; i++) { frame(f, cam); eq(f.actors.visual('player').overrideName, 'whip_taunt_beckon', `frame ${i}`); }
  // A landing, on the other hand, gives way as soon as she moves.
  p.taunt = null;
  f.actors.step(f.w, [{ type: 'tauntEnd', done: false }]);
  p.vel = P3(0, 0, 0);
  f.actors.step(f.w, [{ type: 'land', speed: 9 }]);
  frame(f, cam);
  ok(/land/.test(f.actors.visual('player').overrideName), 'the landing');
  p.vel = P3(0, 0, -7.5);
  frame(f, cam);
  eq(f.actors.visual('player').overrideName, null);
});

test('an abused enemy out of view is posed every frame', async () => {
  const f = await fixture([foe('e1', 20, { state: 'abused' })]);
  const away = cameraAt([0, 1.5, -10]);
  for (let i = 0; i < 5; i++) frame(f, away);
  eq(f.actors.stats().posed, 1, 'the abused one');
  ok(f.actors.visual('e1').root.visible, 'and drawn: the clip can throw its body into view');
});

test('a far enemy in view is posed on every second frame, and its clock gets all of the time', async () => {
  const f = await fixture([foe('e1', -40)]);
  const cam = cameraAt([0, 1.5, -10]);
  const vis = f.actors.visual('e1');
  frame(f, cam);
  const start = vis.animator.elapsed;
  let posedFrames = 0;
  for (let i = 0; i < 4; i++) {
    frame(f, cam);
    if (f.actors.stats().posed === 1) posedFrames++;
  }
  eq(posedFrames, 2, 'posed on two of four frames');
  near(vis.animator.elapsed - start, 4 * dtStep, 1e-6, 'all four frames of time');
  eq(vis.far, true, 'far');
});

test('detail follows the distance: level 1 past 15 m, level 2 past 30 m, and the ink stays on', async () => {
  const f = await fixture([foe('e1', -20)]);
  const cam = cameraAt([0, 1.5, -10]);
  const vis = f.actors.visual('e1');
  const inkOn = () => vis.rig.body.children.every((c) => c.visible !== false);
  frame(f, cam);
  eq(vis.rig.detail, 1, 'level 1 at 20 m');
  vis.ent.pos.z = -40; frame(f, cam);
  eq(vis.rig.detail, 2, 'level 2 at 40 m');
  vis.ent.pos.z = -52; frame(f, cam);
  ok(inkOn(), 'ink on at 62 m');
  eq(vis.rig.body.geometry === bodyGeometry(vis.rig.s, vis.rig.build, 2), true, 'the body is the level 2 one');
  eq(f.actors.stats().levels[2], 1, 'counted');
});

test('the shadows: one instanced draw, the same matrices as the old meshes, only for visible roots', async () => {
  const f = await fixture([foe('e1', -8, { up: P3(0.3, 0.95, 0) }), foe('e2', -10, { state: 'dead' }), foe('e3', -6, { pos: P3(0, 4, -6), up: P3(0, 1, 0) })]);
  const cam = cameraAt([0, 1.5, -10]);
  frame(f, cam);
  for (let i = 0; i < 5; i++) frame(f, cam, 0.5);
  const inst = f.scene.children.find((o) => o.isInstancedMesh);
  eq(inst.renderOrder, 1, 'render order');
  eq(inst.frustumCulled, false, 'not culled');
  const order = ['player', 'e1', 'e2', 'e3'].map((id) => f.actors.visual(id)).filter((vis) => vis && vis.root.visible);
  eq(inst.count, order.length, 'one matrix per visible root');
  const want = new THREE.Matrix4(), local = new THREE.Matrix4(), got = new THREE.Matrix4();
  order.forEach((vis, i) => {
    vis.root.updateMatrixWorld(true);
    local.compose(vis.shadow.position, vis.shadow.quaternion, vis.shadow.scale);
    want.multiplyMatrices(vis.root.matrixWorld, local);
    inst.getMatrixAt(i, got);
    for (let k = 0; k < 16; k++) near(got.elements[k], want.elements[k], 1e-6, `shadow ${i} element ${k}`);
  });
  // The first enemy walks behind the camera: out of view, so it has no shadow.
  f.w.enemies[0].pos = P3(0, 0, 20);
  frame(f, cam);
  eq(inst.count, order.length - 1, 'a hidden root has no shadow');
});

test('the shadows of a dying (scaled) figure and an airborne one are the same as before', async () => {
  const f = await fixture([foe('e1', -8), foe('e2', -9, { pos: P3(0, 5, -9) })]);
  const cam = cameraAt([0, 1.5, -10]);
  frame(f, cam);
  f.w.enemies[0].state = 'dead';
  frame(f, cam);
  // The body shrinks in the last 0.3 s of its dying time.
  for (let i = 0; i < 300 && f.actors.visual('e1').dying > 0.25; i++) frame(f, cam);
  const inst = f.scene.children.find((o) => o.isInstancedMesh);
  const want = new THREE.Matrix4(), local = new THREE.Matrix4(), got = new THREE.Matrix4();
  for (const id of ['e1', 'e2']) {
    const vis = f.actors.visual(id);
    vis.root.updateMatrixWorld(true);
    local.compose(vis.shadow.position, vis.shadow.quaternion, vis.shadow.scale);
    want.multiplyMatrices(vis.root.matrixWorld, local);
    const i = ['player', 'e1', 'e2'].filter((k) => f.actors.visual(k) && f.actors.visual(k).root.visible).indexOf(id);
    inst.getMatrixAt(i, got);
    for (let k = 0; k < 16; k++) near(got.elements[k], want.elements[k], 1e-6, `${id} element ${k}`);
  }
  ok(f.actors.visual('e1').root.scale.x < 1, 'the dying one is scaled');
  ok(f.actors.visual('e2').shadow.position.y < 0, 'the airborne shadow is on the floor below');
});

test('a body pooled and taken out again is back in the scene, and its figure is at detail 0 with ink on', async () => {
  const f = await fixture([foe('e1', -40)]);
  const cam = cameraAt([0, 1.5, -10]);
  frame(f, cam);
  const vis = f.actors.visual('e1');
  eq(vis.rig.detail, 2, 'far away it is at level 2');
  f.w.enemies = [];
  f.w.time += dtStep; f.actors.step(f.w, []);
  eq(f.scene.children.includes(vis.root), false, 'pooled: out of the scene');
  f.w.enemies = [foe('e1', -5)];
  f.w.time += dtStep; f.actors.step(f.w, []);
  eq(f.scene.children.includes(vis.root), true, 'taken out: back in the scene');
  eq(vis.rig.detail, 0, 'level 0 again');
  ok(vis.rig.body.children.every((c) => c.visible !== false), 'ink on');
});

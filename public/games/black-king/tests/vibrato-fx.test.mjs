// vibrato-fx.test.mjs: the look of Vengeful Vibrato (render/vibratoFx.js), fed with the events of its real film. No rings are
// drawn (the epic's wave, boom and shell throw here). The stones hang, jump, come in, and go; the cracks show at the crash.
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, near, run } from './kit.mjs';
import { createWorld, DT } from '../sim/world.js';
import { v } from '../sim/vec.js';
import { hurtPlayer } from '../sim/combat.js';
import { spawnEnemy } from '../sim/enemies/index.js';
import { startMotif, abortMotif } from '../sim/motifs/index.js';
import { FINALE } from '../data/fraymotifs.js';
import { createVibratoFx } from '../render/vibratoFx.js';

// The epic's rings throw: the counter must never draw one. The rest are no-ops here.
const ring = () => { throw new Error('a ring was drawn'); };
const nothing = () => {};
function shared() {
  return {
    epic: { flash: nothing, lines: nothing, veil: nothing, spikes: nothing, bolt: nothing, wave: ring, boom: ring, shell: ring },
    star: nothing, spark: nothing, dust: nothing
  };
}

const cam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 500);
cam.position.set(0, 3, -9);
cam.lookAt(0, 1, 0);
cam.updateMatrixWorld();

// The world with Vengeful Vibrato running, in its finale and armed (the goal met).
function vibrato(seed = 1) {
  const w = createWorld({ seed, scenario: 'empty' });
  w.player.anthem = 100;
  startMotif(w, 'vengeful-vibrato');
  w.debug.freezeAI = true;
  return w;
}
function armed(w) {
  w.motif.progress = w.motif.goal;
  w.motif.time = w.motif.duration - FINALE;
  run(w, DT);
}

// The film: a pawn in front of her, the blow on her guard, and the film begins on the next step.
function film(seed = 1) {
  const w = vibrato(seed);
  armed(w);
  const victim = spawnEnemy(w, 'pawn', v(0, 0, -2));
  victim.hp = 1000;
  victim.maxHp = 1000;
  w.player.state = 'block';
  hurtPlayer(w, { amount: 12, from: v(0, 0, -2), sourceId: victim.id, projectile: null });
  run(w, DT);
  return w;
}

function setup() {
  const scene = new THREE.Scene();
  const fx = createVibratoFx(scene, shared());
  let rubble = null, cracks = null;
  scene.traverse((o) => { if (o.name === 'vibratoRubble') rubble = o; if (o.name === 'vibratoCracks') cracks = o; });
  return { scene, fx, rubble, cracks };
}

// One frame: the sim steps dt, the effects take its events and the time.
function frame(w, fx, dt = DT) {
  const ev = run(w, dt);
  fx.handle(ev, w);
  fx.update(dt, w, cam);
  return ev;
}

// The stones as the instances are placed: position and scale.
function stones(rubble) {
  const out = [], M = new THREE.Matrix4();
  for (let i = 0; i < rubble.count; i++) {
    rubble.getMatrixAt(i, M);
    const e = M.elements;
    out.push({ x: e[12], y: e[13], z: e[14], s: Math.hypot(e[0], e[1], e[2]), finite: e.every(Number.isFinite) });
  }
  return out;
}
const mean = (list, key) => list.reduce((a, s) => a + s[key], 0) / list.length;

test('vibrato fx: no ring is drawn in the whole film (the epic would throw)', () => {
  const w = film();
  const { fx } = setup();
  let frames = 0;
  while (w.motif) { frame(w, fx); frames++; }
  ok(frames > 100, `the film ran ${frames} frames`);
});

test('vibrato fx: the stones are there while it runs, and gone 1 s after it', () => {
  const w = film();
  const { fx, rubble } = setup();
  for (let i = 0; i < 1 / DT; i++) frame(w, fx);
  ok(w.motif && w.motif.film, 'the film runs');
  ok(rubble.visible, 'the stones are shown');
  while (w.motif) frame(w, fx);
  for (let i = 0; i < 1 / DT; i++) frame(w, fx);
  eq(rubble.visible, false, 'hidden 1 s after the film');
});

test('vibrato fx: the stones jump at a block', () => {
  const w = vibrato();
  const { fx, rubble } = setup();
  for (let i = 0; i < 0.6 / DT; i++) frame(w, fx);
  const before = mean(stones(rubble), 'y');
  w.motif.progress += 2;   // a block
  frame(w, fx);
  const after = mean(stones(rubble), 'y');
  ok(after - before > 0.05, `the stones jump up: ${(after - before).toFixed(3)} m`);
});

test('vibrato fx: more charge, higher: the stones hang higher as she takes more', () => {
  const low = vibrato(1), high = vibrato(1);
  const a = setup(), b = setup();
  high.motif.progress = high.motif.goal * 0.9;
  for (let i = 0; i < 3 / DT; i++) { frame(low, a.fx); frame(high, b.fx); }
  const yl = mean(stones(a.rubble), 'y'), yh = mean(stones(b.rubble), 'y');
  ok(yh > yl + 0.5, `high ${yh.toFixed(2)} above low ${yl.toFixed(2)}`);
});

test('vibrato fx: none of the stones is within 1.7 m of her before the film', () => {
  const w = vibrato();
  const { fx, rubble } = setup();
  for (let i = 0; i < 2 / DT; i++) frame(w, fx);
  for (const s of stones(rubble)) {
    if (s.s <= 0) continue;
    ok(Math.hypot(s.x - w.player.pos.x, s.z - w.player.pos.z) >= 1.7 - 1e-3, 'outside 1.7 m');
  }
});

test('vibrato fx: in the hum they come in, towards her weapon', () => {
  const w = film();
  const { fx, rubble } = setup();
  const f = w.motif.data.finish;
  const near0 = () => {
    const list = stones(rubble).filter((s) => s.s > 0);
    return mean(list.map((s) => ({ d: Math.hypot(s.x - w.player.pos.x, s.z - w.player.pos.z) })), 'd');
  };
  while (f.t < f.marks.hum + 0.05) frame(w, fx);
  const start = near0();
  while (f.t < f.marks.strike - 0.02) frame(w, fx);
  const end = near0();
  ok(end < start - 3, `mean distance ${start.toFixed(1)} m -> ${end.toFixed(1)} m`);
});

test('vibrato fx: the cracks show on the wall at the crash, and are gone 3 s later', () => {
  const w = film();
  const { fx, cracks } = setup();
  const f = w.motif.data.finish;
  while (f.t < f.marks.crash + 0.5) frame(w, fx);
  ok(cracks.visible, 'shown after the crash');
  ok(Math.max(Math.abs(cracks.position.x), Math.abs(cracks.position.z)) > 60, 'on the wall');
  // The film is over by now, and the cracks are still updated.
  for (let i = 0; i < 3 / DT; i++) frame(w, fx);
  eq(cracks.visible, false, 'gone 3 s after the crash');
});

test('vibrato fx: reset clears everything', () => {
  const w = film();
  const { fx, rubble, cracks } = setup();
  const f = w.motif.data.finish;
  while (f.t < f.marks.crash + 0.2) frame(w, fx);
  ok(rubble.visible && cracks.visible, 'drawn before the reset');
  fx.reset();
  eq(rubble.visible, false, 'stones hidden');
  eq(cracks.visible, false, 'cracks hidden');
});

test('vibrato fx: no NaN in any stone, all through the film', () => {
  const w = film();
  const { fx, rubble } = setup();
  while (w.motif) {
    frame(w, fx);
    ok(stones(rubble).every((s) => s.finite), 'every matrix element is finite');
  }
});

test('vibrato fx: at 30 and 120 frames a second the stones are about the same at the strike', () => {
  // Both stop at the same sim step: K pairs of steps, 30 frames a second is one frame per pair, 120 is two per pair.
  const at = {};
  for (const fps of [30, 120]) {
    const w = film(3);
    const { fx, rubble } = setup();
    const K = Math.round((w.motif.data.finish.marks.strike - 0.1) / (2 * DT));
    for (let i = 0; i < K; i++) {
      if (fps === 30) {
        const ev = run(w, 2 * DT);
        fx.handle(ev, w);
        fx.update(2 * DT, w, cam);
      } else {
        for (let k = 0; k < 2; k++) {
          const ev = run(w, DT);
          fx.handle(ev, w);
          fx.update(DT / 2, w, cam);
          fx.update(DT / 2, w, cam);
        }
      }
    }
    at[fps] = stones(rubble);
  }
  let worst = 0;
  at[30].forEach((s, i) => { worst = Math.max(worst, Math.hypot(s.x - at[120][i].x, s.y - at[120][i].y, s.z - at[120][i].z)); });
  ok(worst < 0.3, `worst stone differs by ${worst.toFixed(3)} m`);
});

test('vibrato fx: with no fraymotif everything is hidden and nothing is drawn', () => {
  const w = createWorld({ seed: 1, scenario: 'empty' });
  const { fx, rubble, cracks } = setup();
  for (let i = 0; i < 1 / DT; i++) frame(w, fx);
  eq(rubble.visible, false, 'stones hidden');
  eq(cracks.visible, false, 'cracks hidden');
});

test('vibrato fx: an abort in the middle of the film leaves the stones dropping back in, not stuck up', () => {
  const w = film();
  const { fx, rubble } = setup();
  for (let i = 0; i < 1 / DT; i++) frame(w, fx);
  abortMotif(w);
  for (let i = 0; i < 1 / DT; i++) frame(w, fx);
  eq(rubble.visible, false, 'gone after the abort');
});

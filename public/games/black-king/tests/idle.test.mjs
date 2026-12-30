// idle.test.mjs: standing about. Every weapon has its fidgets and its Rage slump, each fidget starts and ends in her idle
// stance, and the poser times them: the wait, the slump while Rage drains, and the fierce fidget when she is angry.
import { test, ok, eq, near } from './kit.mjs';
import { CLIPS } from '../anims/index.js';
import { fkKey } from '../anims/fk.js';
import { qVec } from '../anims/author.js';
import { REST_DIR } from '../anims/bones.js';
import { IDLE } from '../data/visuals.js';
import { createPoser } from '../render/poser.js';
import { createStickFigure } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { faults, weaponOf } from '../tools/checkClips.mjs';

const IDS = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe', 'hand'];
const DT = 1 / 60;
const UP = { x: 0, y: 1, z: 0 };
const D = Math.PI / 180;

// The first and last keys of a clip, as posed: bone positions and joint rotations.
const first = (name) => fkKey(CLIPS[name].keys[0]);
const last = (name) => fkKey(CLIPS[name].keys[CLIPS[name].keys.length - 1]);
// Angle between two rotations (quaternions in either sign), in degrees.
const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)))) / D;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Where a hand points, in degrees. Its twist about the handle is left out: it follows the last swing (anims/choreo.js), in the
// taunts too, and the poser's blend covers it.
const points = (bone, a, b) => {
  const [u, w] = [a, b].map((q) => qVec(q, REST_DIR[bone]));
  return Math.acos(Math.min(1, Math.max(-1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) / D;
};

// The stance a fidget starts and ends in: the idle clip of the same mood.
const stanceOf = (name) => {
  const w = name.split('_')[0], idle = name.includes('Fidget') && CLIPS[`${w}_fierceIdle`] ? `${w}_fierceIdle` : `${w}_idle`;
  return idle;
};

test('every weapon has a fidget, a fierce fidget and a Rage slump; the fidgets play once and the slump loops', () => {
  for (const w of IDS) {
    for (const n of ['fidget', 'fierceFidget', 'drain']) ok(CLIPS[`${w}_${n}`], `${w}_${n} missing`);
    ok(!CLIPS[`${w}_fidget`].loop, `${w}_fidget loops`);
    ok(!CLIPS[`${w}_fierceFidget`].loop, `${w}_fierceFidget loops`);
    ok(CLIPS[`${w}_drain`].loop, `${w}_drain does not loop`);
  }
});

test('each fidget starts and ends in the pose its idle clip starts in', () => {
  const bad = [];
  for (const w of IDS) for (const n of ['fidget', 'fierceFidget']) {
    const name = `${w}_${n}`, idle = stanceOf(name);
    ok(CLIPS[idle], `${name}: no ${idle} to match`);
    const ref = first(idle), refEnd = last(idle), a = first(name), b = last(name);
    for (const [label, got, want] of [['start', a, ref], ['end', b, refEnd]]) {
      if (dist(got.P.hips, want.P.hips) >= 0.02) bad.push(`${name} ${label}: hips ${dist(got.P.hips, want.P.hips).toFixed(3)} m`);
      for (const bone of Object.keys(want.P)) {
        const d = dist(got.P[bone], want.P[bone]), r = (bone.startsWith('hand') ? points.bind(null, bone) : angle)(got.Q[bone], want.Q[bone]);
        if (d >= 0.02 || r >= 8) bad.push(`${name} ${label} vs ${idle}: ${bone} ${d.toFixed(3)} m, ${r.toFixed(1)} deg`);
      }
    }
  }
  ok(!bad.length, `${bad.length} mismatches:\n     ${bad.join('\n     ')}`);
});

test('the fidgets and the slumps pass the clip checks (no weapon or foot in the floor, no snapping joint)', () => {
  for (const w of IDS) for (const n of ['fidget', 'fierceFidget', 'drain']) {
    const name = `${w}_${n}`;
    const list = faults(name, CLIPS[name], weaponOf(name));
    ok(!list.length, `${name}: ${list.join('; ')}`);
  }
});

// A fake clock around the real poser and animator: step(seconds) poses her and runs her clock.
function rig(weapon, extra = {}) {
  const A = createAnimator(createStickFigure({}));
  const vis = { animator: A, clip: '' };
  const ent = { weapon, state: 'free', grounded: true, up: UP, facing: { x: 0, y: 0, z: 1 }, vel: { x: 0, y: 0, z: 0 }, rage: 0, rageFading: false, ninja: false, taunt: false, ...extra };
  const poser = createPoser(CLIPS);
  let t = 0;
  // Runs `seconds` of frames. `at(t)` is called after each frame with the clip name, so a test can record starts.
  const step = (seconds, at = () => {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      poser.pose(vis, ent, DT); A.update(DT); t += DT;
      at(vis.clip, t);
    }
  };
  return { vis, ent, poser, step, now: () => t };
}

test('standing still: idle, then a fidget after IDLE.fidget seconds, idle again, and a second one IDLE.fidget later', () => {
  const r = rig('axe'), starts = [];
  let prev = '';
  const log = (clip, t) => { if (clip !== prev && /fidget$/i.test(clip)) starts.push({ clip, t }); prev = clip; };
  r.step(IDLE.fidget - 0.2, log);
  eq(r.vis.clip, 'axe_idle', 'idle at first');
  r.step(0.5, log);
  eq(starts.length, 1, 'one fidget');
  eq(starts[0].clip, 'axe_fidget');
  near(starts[0].t, IDLE.fidget, 0.1, 'first fidget time');
  const end = starts[0].t + CLIPS.axe_fidget.duration;
  r.step(CLIPS.axe_fidget.duration + 0.2, log);
  eq(r.vis.clip, 'axe_idle', 'idle again after the fidget');
  r.step(IDLE.fidget, log);
  eq(starts.length, 2, 'a second fidget');
  near(starts[1].t - end, IDLE.fidget, 0.15, 'second fidget a wait after the first');
});

test('moving in between starts the wait over', () => {
  const r = rig('bow');
  r.step(IDLE.fidget - 1);
  r.ent.vel.z = 3;
  r.step(0.2);
  eq(r.vis.clip, 'bow_run', 'she walks');
  r.ent.vel.z = 0;
  let fidgetAt = -1;
  const stopped = r.now();
  r.step(IDLE.fidget + 0.5, (clip, t) => { if (fidgetAt < 0 && /fidget$/i.test(clip)) fidgetAt = t; });
  ok(fidgetAt > 0, 'a fidget came');
  near(fidgetAt - stopped, IDLE.fidget, 0.15, 'the wait started again when she stopped');
});

test('a weapon change starts the wait over', () => {
  const r = rig('axe');
  r.step(IDLE.fidget - 1);
  r.ent.weapon = 'rpg';
  let fidgetAt = -1;
  const changed = r.now();
  r.step(IDLE.fidget + 0.5, (clip, t) => { if (fidgetAt < 0 && /fidget$/i.test(clip)) fidgetAt = t; });
  ok(fidgetAt > 0, 'a fidget came');
  near(fidgetAt - changed, IDLE.fidget, 0.15, 'the wait restarted with the new weapon');
});

test('rage draining while still: the slump after IDLE.drain seconds, and she is marked draining', () => {
  const r = rig('axe', { rageFading: true });
  r.step(IDLE.drain - 0.3);
  eq(r.vis.clip, 'axe_idle', 'not yet');
  ok(!r.vis.draining, 'not draining yet');
  r.step(0.5);
  eq(r.vis.clip, 'axe_drain', 'slumps');
  ok(r.vis.draining, 'draining');
  r.step(0.5);
  eq(r.vis.clip, 'axe_drain', 'still slumped');
});

test('rage draining while moving: no slump', () => {
  const r = rig('axe', { rageFading: true, vel: { x: 0, y: 0, z: 3 } });
  r.step(IDLE.drain + 1);
  eq(r.vis.clip, 'axe_run', 'she runs');
  ok(!r.vis.draining, 'not draining');
});

test('the slump ends when the rage stops fading: idle again', () => {
  const r = rig('axe', { rageFading: true });
  r.step(IDLE.drain + 0.5);
  eq(r.vis.clip, 'axe_drain');
  r.ent.rageFading = false;
  r.step(0.5);
  eq(r.vis.clip, 'axe_idle', 'idle again');
  ok(!r.vis.draining, 'no longer draining');
});

test('angry (Rage over 50): the fierce idle, and the fierce fidget', () => {
  const r = rig('axe', { rage: 60 });
  let fidget = '';
  r.step(IDLE.fidget + 0.3, (clip) => { if (/fidget$/i.test(clip)) fidget = clip; });
  eq(fidget, 'axe_fierceFidget', 'the fierce fidget');
});

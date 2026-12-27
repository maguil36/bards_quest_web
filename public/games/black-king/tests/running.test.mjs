// running.test.mjs: her run and sprint are measured against how people run, and every weapon has its own blocks and parry.
import { test, eq, ok, near } from './kit.mjs';
import { CLIPS } from '../anims/index.js';
import { fkKey } from '../anims/fk.js';
import { WEAPONS } from '../data/weapons.js';
import { TUNING } from '../data/tuning.js';
import { createPoser } from '../render/poser.js';
import { createStickFigure } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';

const IDS = Object.keys(WEAPONS), PACES = ['run', 'fierceRun', 'ninja', 'fierceNinja', 'drive'];
const D = 180 / Math.PI;
const poses = (name) => CLIPS[name].keys.map((k) => ({ t: k.t, ...fkKey(k).P }));
const thigh = (p, s) => Math.atan2(p[`shin.${s}`][2] - p[`thigh.${s}`][2], p[`thigh.${s}`][1] - p[`shin.${s}`][1]) * D;   // degrees forward
const knee = (p, s) => p[`shin.${s}`], ankle = (p, s) => p[`foot.${s}`];
const lean = (p) => Math.atan2(p.neck[2] - p.hips[2], p.neck[1] - p.hips[1]) * D;
const top = (list, f) => Math.max(...list.map(f)), low = (list, f) => Math.min(...list.map(f));

test('every weapon has a run, a sprint, both in anger, and a start; each is a loop with a ground speed', () => {
  for (const w of IDS) for (const n of PACES) { const c = CLIPS[`${w}_${n}`]; ok(c && c.loop && c.speed > 0, `${w}_${n}`); }
});

test('she runs tall: in the run and the sprint the hips stay as high as straight legs allow', () => {
  for (const w of IDS) for (const n of ['run', 'ninja']) ok(low(poses(`${w}_${n}`), (p) => p.hips[1]) > 0.87, `${w}_${n}`);
});

test('the sprint is a sprint: knees up to level, heel to the seat, a longer push; the run is milder', () => {
  for (const w of IDS) {
    const run = poses(`${w}_run`), sprint = poses(`${w}_ninja`);
    ok(top(sprint, (p) => thigh(p, 'L')) > 68, `${w}: thigh ${top(sprint, (p) => thigh(p, 'L')).toFixed(0)}`);
    const jog = top(run, (p) => thigh(p, 'L'));
    ok(jog > 35 && jog < 55, `${w} run: thigh ${jog.toFixed(0)}`);
    const heel = (list) => low(list, (p) => Math.hypot(...[0, 1, 2].map((i) => ankle(p, 'L')[i] - p['thigh.L'][i])));
    ok(heel(sprint) < 0.42, `${w}: heel ${heel(sprint).toFixed(2)} m from the hip`);
    ok(heel(run) > heel(sprint) + 0.08, `${w} run: heel ${heel(run).toFixed(2)}`);
  }
});

test('both feet leave the floor between steps, and no foot goes under it', () => {
  for (const w of IDS) for (const n of PACES) {
    const list = poses(`${w}_${n}`);
    ok(top(list, (p) => Math.min(ankle(p, 'L')[1], ankle(p, 'R')[1])) > 0.12, `${w}_${n} never flies`);
    ok(low(list, (p) => Math.min(ankle(p, 'L')[1], ankle(p, 'R')[1])) > 0.06, `${w}_${n} sinks`);
  }
});

test('the free arm swings against the leg on its side, far in the sprint', () => {
  for (const w of IDS.filter((x) => x !== 'bow')) {
    for (const [n, far] of [['run', 0.2], ['ninja', 0.42]]) {
      const list = poses(`${w}_${n}`), fwd = (p) => p['hand.L'][2] - p.chest[2];
      const front = list.reduce((a, b) => (fwd(b) > fwd(a) ? b : a)), back = list.reduce((a, b) => (fwd(b) < fwd(a) ? b : a));
      ok(fwd(front) - fwd(back) > far, `${w}_${n}: ${(fwd(front) - fwd(back)).toFixed(2)} m`);
      ok(knee(front, 'R')[2] > knee(front, 'L')[2], `${w}_${n}: left hand in front with the right knee`);
      ok(knee(back, 'L')[2] > knee(back, 'R')[2], `${w}_${n}: left hand behind with the left knee`);
    }
  }
});

test('the first strides of a sprint are low, and she comes up out of them', () => {
  const at = (n) => poses(n).reduce((a, p) => a + lean(p), 0) / CLIPS[n].keys.length;
  for (const w of IDS) {
    ok(at(`${w}_drive`) > 28 && at(`${w}_ninja`) < 16 && at(`${w}_run`) < 12, `${w}: ${at(`${w}_drive`).toFixed(0)} ${at(`${w}_ninja`).toFixed(0)} ${at(`${w}_run`).toFixed(0)}`);
    ok(at(`${w}_fierceNinja`) > at(`${w}_ninja`) + 6, `${w} leans in when angry`);
  }
});

const UP = { x: 0, y: 1, z: 0 };
test('the poser starts a sprint low, then stands up into it, in step', () => {
  const rig = createStickFigure({}), A = createAnimator(rig), poser = createPoser(CLIPS), vis = { animator: A, clip: '' };
  const ent = { weapon: 'axe', state: 'free', grounded: true, up: UP, facing: { x: 0, y: 0, z: 1 }, vel: { x: 0, y: 0, z: 7.5 }, rage: 0, ninja: false };
  const go = (s) => { for (let i = 0; i < s * 60; i++) { poser.pose(vis, ent, 1 / 60); A.update(1 / 60); } };
  go(0.4); eq(vis.clip, 'axe_run');
  const before = A.t;
  ent.ninja = true; ent.vel.z = 14.25;
  poser.pose(vis, ent, 1 / 60);
  eq(vis.clip, 'axe_drive'); near(A.t, before, 1e-6, 'the step goes on where it was');
  go(0.4); eq(vis.clip, 'axe_drive');
  go(0.3); eq(vis.clip, 'axe_ninja');
  ent.ninja = false; ent.vel.z = 7.5; go(0.1); eq(vis.clip, 'axe_run');
});

test('two blocks and a parry for every weapon, each its own, starting and ending in the guard', () => {
  const seen = new Map();
  for (const w of IDS) for (const n of ['block', 'block2', 'parry']) {
    const c = CLIPS[`${w}_${n}`], g = fkKey(CLIPS[`${w}_guard`].keys[0]).P;
    ok(c && !c.loop, `${w}_${n}`);
    for (const k of [c.keys[0], c.keys[c.keys.length - 1]]) near(fkKey(k).P.hips[1], g.hips[1], 0.03, `${w}_${n} hips at t = ${k.t}`);
    const mark = JSON.stringify(c.keys[Math.round(c.keys.length * 0.3)].pose);
    ok(!seen.has(mark), `${w}_${n} looks like ${seen.get(mark)}`);
    seen.set(mark, `${w}_${n}`);
  }
});

test('she sinks under a block, and a parry has turned the blow aside before the Abuse cuts in', () => {
  for (const w of IDS) {
    const g = fkKey(CLIPS[`${w}_guard`].keys[0]).P.hips[1];
    for (const n of ['block', 'block2']) ok(low(poses(`${w}_${n}`), (p) => p.hips[1]) < g - 0.08, `${w}_${n}`);
    ok(CLIPS[`${w}_parry`].duration * 0.42 < TUNING.avenge.parryTime, `${w}_parry is too slow`);
  }
});

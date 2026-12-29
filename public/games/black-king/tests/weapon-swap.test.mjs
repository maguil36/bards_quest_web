// weapon-swap.test.mjs: a swap is a picture of putting the old weapon away and drawing the new one (render/weaponSwap.js).
import * as THREE from '../vendor/three.module.js';
import { test, eq, ok, near } from './kit.mjs';
import { createStickFigure } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { createWeaponSwap } from '../render/weaponSwap.js';
import { CLIPS } from '../anims/index.js';
import { STOW, DRAW } from '../anims/weapons/swaps.js';
import { faults } from '../tools/checkClips.mjs';
import { createWorld, step, emptyInput, DT } from '../sim/world.js';

const IDS = ['whip', 'polearm', 'dualKnife', 'rpg', 'bow', 'ballAndChain', 'axe'];
const swap = createWeaponSwap({ clips: CLIPS });

// A player as render/actors.js has her: a rig with her weapon, its animator, and her entity.
function person(weapon, rage = 0) {
  const rig = createStickFigure({});
  rig.setWeapon(weapon);
  const animator = createAnimator(rig);
  return { vis: { kind: 'player', rig, animator, swap: null, putAway: [], overUntil: 0, overrideName: null }, ent: { state: 'free', weapon, rage } };
}

// One frame in the order of render/actors.js draw: the swap, the weapon in her hand, the animation, the rig. Returns the weapon shown.
function frame(p, dt = DT) {
  const held = swap.update(p.vis, p.ent, dt);
  p.vis.rig.setWeapon(held);
  p.vis.animator.update(dt);
  p.vis.rig.update(dt, p.vis.animator);
  return held;
}
// Runs `seconds` of frames and returns what was shown in each.
function shown(p, seconds) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(frame(p));
  return out;
}
const chestKids = (p) => p.vis.rig.bones.chest.children.length;

test('every weapon has a stow and a draw that take 0.5 s together, and the clips have no faults', () => {
  for (const w of IDS) {
    for (const [name, len] of [[`${w}_stow`, STOW], [`${w}_draw`, DRAW]]) {
      const c = CLIPS[name];
      ok(c, `${name} exists`);
      near(c.duration, len, 1e-9, name);
      const list = faults(name, c, w);
      ok(list.length === 0, `${name}: ${list.join('; ')}`);
    }
  }
});

test('for all 42 pairs: the old weapon is in hand at once, the new one after the stow, and nothing is left after 0.5 s', () => {
  for (const from of IDS) for (const to of IDS) {
    if (from === to) continue;
    const p = person(from), before = chestKids(p);
    swap.start(p.vis, from, to);
    p.ent.weapon = to;
    eq(frame(p), from, `${from} to ${to}: at once`);
    eq(p.vis.rig.weaponId, from);
    let n = 1;
    while (p.vis.swap && p.vis.swap.phase === 'stow' && n < 60) { frame(p); n++; }
    ok(n * DT >= STOW - 1e-9 && n * DT <= STOW + 2 * DT, `${from} to ${to}: stow ended after ${n} frames`);
    eq(frame(p), to, `${from} to ${to}: new one in hand after the stow`);
    eq(p.vis.rig.weaponId, to);
    shown(p, 0.5);
    ok(p.vis.swap === null, `${from} to ${to}: no swap left`);
    eq(p.vis.rig.grown, 1, 'grown');
    eq(p.vis.rig.line, 1, 'line');
    eq(p.vis.putAway.length, 0, 'put-away meshes');
    eq(chestKids(p), before, 'chest children');
    eq(p.vis.animator.overClip, null, 'overlay stopped');
  }
});

test('a drawn whip and ball and chain start at the end of the handle, however small it still is', () => {
  for (const to of ['whip', 'ballAndChain']) {
    const p = person('axe');
    swap.start(p.vis, 'axe', to);
    p.ent.weapon = to;
    let small = 1;
    for (let i = 0; i < 30; i++) {
      frame(p);
      const { rope, grown, bones } = p.vis.rig;
      if (!rope) continue;
      small = Math.min(small, grown);
      const end = bones['weapon.R'].localToWorld(new THREE.Vector3(rope.spec.anchor * grown, 0, 0));
      near(Math.hypot(rope.P[0] - end.x, rope.P[1] - end.y, rope.P[2] - end.z), 0, 0.12, `${to}, frame ${i}`);
      if (rope.ball) continue;   // the clip swings the ball out on its own track
      let long = 0;
      for (let k = 1; k < rope.n; k++) long += Math.hypot(rope.P[k * 3] - rope.P[k * 3 - 3], rope.P[k * 3 + 1] - rope.P[k * 3 - 2], rope.P[k * 3 + 2] - rope.P[k * 3 - 1]);
      ok(long < rope.seg * (rope.n - 1) * 1.6 + 0.05, `${to}, frame ${i}: ${long.toFixed(2)} m out of a line of ${(rope.seg * (rope.n - 1)).toFixed(2)} m`);
    }
    ok(small < 0.5, `${to}: it was drawn small (${small})`);
  }
});

test('at 100 Rage the swap takes half as long', () => {
  const frames = (rage) => {
    const p = person('whip', rage);
    swap.start(p.vis, 'whip', 'axe');
    p.ent.weapon = 'axe';
    let n = 0;
    while (p.vis.swap && p.vis.swap.phase === 'stow' && n < 60) { frame(p); n++; }
    return n;
  };
  const calm = frames(0), angry = frames(100);
  ok(calm >= 13 && calm <= 15, `calm stow ${calm} frames`);
  ok(angry >= 6 && angry <= 8, `full Rage stow ${angry} frames`);
});

for (const [when, lead] of [['in the stow', 0.05], ['in the draw', STOW + 0.05]]) {
  test(`an attack ${when}: the new weapon is in her hand at once, full size within 0.1 s, nothing left after 0.3 s`, () => {
    const p = person('whip');
    swap.start(p.vis, 'whip', 'axe');
    p.ent.weapon = 'axe';
    shown(p, lead);
    p.ent.state = 'attack';
    eq(frame(p), 'axe', 'shown at once');
    eq(p.vis.rig.weaponId, 'axe');
    shown(p, 0.1);
    near(p.vis.rig.grown, 1, 1e-9, 'grown');
    shown(p, 0.3);
    ok(p.vis.swap === null, 'no swap left');
    eq(p.vis.putAway.length, 0, 'put-away meshes');
    eq(p.vis.rig.weaponId, 'axe');
  });
}

test('a second swap during the stow goes on to the last weapon and never shows the middle one', () => {
  const p = person('whip');
  swap.start(p.vis, 'whip', 'polearm');
  p.ent.weapon = 'polearm';
  shown(p, 0.05);
  swap.start(p.vis, 'polearm', 'axe');
  p.ent.weapon = 'axe';
  const seen = new Set(shown(p, 0.6));
  ok(!seen.has('polearm'), 'polearm is never in her hand');
  ok(seen.has('whip') && seen.has('axe'), `shown: ${[...seen].join(', ')}`);
  eq(p.vis.rig.weaponId, 'axe');
  eq(p.vis.putAway.length, 0, 'put-away meshes');
});

test('a swap back to the weapon in her hand during the stow keeps it, and nothing is put away', () => {
  const p = person('whip');
  swap.start(p.vis, 'whip', 'axe');
  p.ent.weapon = 'axe';
  shown(p, 0.05);
  swap.start(p.vis, 'axe', 'whip');
  p.ent.weapon = 'whip';
  const seen = new Set(shown(p, 0.6));
  eq([...seen].join(), 'whip', 'only whip is shown');
  eq(p.vis.rig.weaponId, 'whip');
  eq(p.vis.putAway.length, 0, 'put-away meshes');
  eq(p.vis.rig.line, 1, 'line');
});

test('a swap during the draw puts the drawn weapon away and draws the next one', () => {
  const p = person('whip');
  swap.start(p.vis, 'whip', 'axe');
  p.ent.weapon = 'axe';
  shown(p, STOW + 0.05);
  swap.start(p.vis, 'axe', 'polearm');
  p.ent.weapon = 'polearm';
  eq(frame(p), 'axe', 'the axe goes away first');
  const seen = new Set(shown(p, 0.6));
  ok(!seen.has('whip'), 'whip is not shown again');
  eq(p.vis.rig.weaponId, 'polearm');
  eq(p.vis.swap, null, 'no swap left');
  eq(p.vis.putAway.length, 0, 'put-away meshes');
});

test('a weapon changed without a swap event is shown at once', () => {
  const p = person('whip');
  p.ent.weapon = 'axe';
  eq(frame(p), 'axe');
  eq(p.vis.rig.weaponId, 'axe');
});

test('drop() in the middle of a swap leaves nothing behind', () => {
  const p = person('whip'), before = chestKids(p);
  swap.start(p.vis, 'whip', 'axe');
  p.ent.weapon = 'axe';
  shown(p, STOW + 0.05);
  ok(p.vis.putAway.length > 0, 'the whip is being put away');
  swap.drop(p.vis);
  ok(p.vis.swap === null, 'no swap');
  eq(p.vis.putAway.length, 0, 'put-away meshes');
  eq(chestKids(p), before, 'chest children');
  eq(p.vis.rig.grown, 1, 'grown');
  eq(p.vis.rig.line, 1, 'line');
  eq(p.vis.overUntil, 0, 'overlay time');
});

test('200 swaps in a row leave the rig with the same objects as before', () => {
  const p = person('ballAndChain');
  const count = () => { let n = 0; p.vis.rig.root.traverse(() => { n++; }); return n; };
  const cycle = () => {
    const from = p.ent.weapon, to = from === 'whip' ? 'ballAndChain' : 'whip';
    swap.start(p.vis, from, to);
    p.ent.weapon = to;
    shown(p, STOW + DRAW + 0.1);
  };
  cycle(); cycle();
  const was = count();
  for (let i = 0; i < 200; i++) cycle();
  eq(count(), was, 'objects in the rig');
  eq(p.vis.putAway.length, 0, 'put-away meshes');
});

test('the swap is only a picture: in the sim she stays free and keeps her pace', () => {
  const sim = (weapon) => createWorld({ seed: 3, scenario: 'empty', weapon });
  const plain = sim('polearm'), swapped = sim('whip');
  const states = new Set();
  const go = (w, seconds, first) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      step(w, { ...emptyInput(), move: { x: 0, y: 1 }, pressed: i === 0 ? first : {} });
      states.add(w.player.state);
    }
  };
  go(plain, 0.5, {});
  go(swapped, 0.5, { weapon2: true });
  eq(swapped.player.weapon, 'polearm');
  eq([...states].join(), 'free', 'states');
  const pace = (w) => Math.hypot(w.player.vel.x, w.player.vel.z);
  near(pace(swapped), pace(plain), 1e-9, 'pace');
});

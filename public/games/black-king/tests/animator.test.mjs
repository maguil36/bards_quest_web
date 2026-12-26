// animator.test.mjs: a body that is used again starts in its new clip, and weapon points stay above the floor.
import * as THREE from '../vendor/three.module.js';
import { test, ok } from './kit.mjs';
import { createStickFigure } from '../render/rig.js';
import { createAnimator } from '../render/animator.js';
import { keepOffFloor } from '../render/floorGuard.js';
import { CLIPS } from '../anims/index.js';

const headY = (rig) => { rig.root.updateMatrixWorld(true); return rig.bones.head.getWorldPosition(new THREE.Vector3()).y; };

test('after reset a body stands up straight away, also when it last lay dead', () => {
  const rig = createStickFigure({ height: 1.6 }), A = createAnimator(rig);
  A.play(CLIPS.pawn_death); A.seek(CLIPS.pawn_death.duration); A.update(0);
  ok(headY(rig) < 0.7, 'it lies down');
  A.reset();
  A.play(CLIPS.pawn_idle, { fade: 0.12 }); A.update(1 / 60);
  ok(headY(rig) > 1.2, `head at ${headY(rig).toFixed(2)} m on the first frame`);
});

test('no blend between two polearm clips puts the blade through the floor', () => {
  const rig = createStickFigure({}), A = createAnimator(rig), up = new THREE.Vector3(0, 1, 0);
  rig.setWeapon('polearm');
  const names = Object.keys(CLIPS).filter((n) => /^polearm_[A-Z]/.test(n) && CLIPS[n].keys);
  let low = 9, at = '';
  for (const a of names) for (const b of names) {
    A.reset();
    A.play(CLIPS[a]); A.seek(CLIPS[a].duration * 0.6); A.update(0);
    A.play(CLIPS[b], { fade: 0.08 });
    for (let i = 0; i < 6; i++) {
      A.update(1 / 60);
      keepOffFloor(rig, up, 0);
      const w = rig.bones['weapon.R'];
      w.updateWorldMatrix(true, false);
      const y = new THREE.Vector3(2.8, 0, 0).applyMatrix4(w.matrixWorld).y, grip = w.matrixWorld.elements[13];
      if (grip > 0 && y < low) { low = y; at = `${a} to ${b}`; }
    }
  }
  ok(low > -0.05, `${low.toFixed(2)} m in ${at}`);
});

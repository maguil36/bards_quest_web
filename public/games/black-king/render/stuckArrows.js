// stuckArrows.js: the bow's arrows that stay where they hit (sim/arrows.js). One InstancedMesh, the shape and colour of
// the flying arrow. The tip sinks a little into what it hit. Arrows lying on the floor shimmer a little, and every arrow
// she can take back carries a gold spike of light, so they can be found: arrows are all she has. The instance matrices
// are only written when an arrow moved.
import * as THREE from '../vendor/three.module.js';
import { PROJECTILE_VISUALS } from '../data/visuals.js';
import { TUNING } from '../data/tuning.js';
import { arrowGeometry } from './effectShapes.js';

const CAP = 16;          // most arrows that can lie about at once (sim/arrows.js keeps arrows + ammo at 12)
const TIP = 0.79;        // m from the arrow's origin to its tip (arrowGeometry)
const SINK = 0.1;        // m the tip sinks into the target
const CEILING = TUNING.arena.wallHeight - 1.5;   // m: over this its light hangs down
const SHIMMER = 0.12;    // a floor arrow grows by up to this share (1 to 1.12)
const Z = new THREE.Vector3(0, 0, 1);

export function createStuckArrows(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: PROJECTILE_VISUALS.arrow.color });
  const mesh = new THREE.InstancedMesh(arrowGeometry(), mat, CAP);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);

  // The spike of light: straight up, also from an arrow in a wall (out of the wall it would point at the camera),
  // down from the ceiling.
  // Not additive: that turns white on the pale floor.
  const spikeMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8, depthWrite: false });
  const spikes = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.06, 1.3, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.65),
    spikeMat,
    CAP
  );
  spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spikes.frustumCulled = false;
  spikes.count = 0;
  spikes.visible = false;   // drawn only while a free arrow is in reach
  scene.add(spikes);
  function drawSpikes(list, now) {
    let n = 0;
    for (const a of list) {
      if (a.enemyId != null) continue;   // in a living enemy: hers only once it is dead
      q.setFromUnitVectors(Z, d.set(0, a.pos.y > CEILING ? -1 : 1, 0));
      const k = 0.5 + 0.5 * Math.sin(now * 3 + a.id);
      s.set(0.8 + 0.4 * k, 0.8 + 0.4 * k, 0.75 + 0.25 * k);
      spikes.setMatrixAt(n++, m.compose(p.set(a.pos.x, a.pos.y, a.pos.z), q, s));
    }
    spikes.count = n;
    spikes.visible = n > 0;
    if (n) spikes.instanceMatrix.needsUpdate = true;
  }

  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), p = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3();
  // What each slot was last drawn with: position, direction and scale. Unchanged slots are not rewritten.
  const last = new Float32Array(CAP * 7).fill(NaN);
  let lastCount = -1;

  return {
    update(world) {
      const list = (world.stuck || []).slice(0, CAP);
      const now = world.time;
      drawSpikes(list, now);
      const vals = new Float32Array(list.length * 7);
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        // Free arrows on the floor shimmer; the rest keep their size.
        const shine = a.enemyId == null && a.floor ? 1 + SHIMMER * 0.5 * (1 + Math.sin(now * 1.6 + a.id)) : 1;
        const o = i * 7;
        vals[o] = a.pos.x; vals[o + 1] = a.pos.y; vals[o + 2] = a.pos.z;
        vals[o + 3] = a.dir.x; vals[o + 4] = a.dir.y; vals[o + 5] = a.dir.z;
        vals[o + 6] = shine;
      }
      let dirty = list.length !== lastCount;
      for (let i = 0; i < vals.length && !dirty; i++) if (!(Math.abs(vals[i] - last[i]) < 1e-6)) dirty = true;
      if (!dirty) return;
      lastCount = list.length;
      for (let i = 0; i < list.length; i++) {
        const o = i * 7;
        d.set(vals[o + 3], vals[o + 4], vals[o + 5]);
        if (d.lengthSq() < 1e-9) d.set(0, -1, 0);
        d.normalize();
        q.setFromUnitVectors(Z, d);
        // Put the origin back along the direction, so the tip ends SINK into the target.
        const back = TIP - SINK;
        p.set(vals[o] - d.x * back, vals[o + 1] - d.y * back, vals[o + 2] - d.z * back);
        s.setScalar(vals[o + 6]);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.count = list.length;
      mesh.visible = list.length > 0;
      if (list.length) mesh.instanceMatrix.needsUpdate = true;
      last.set(vals);
    },
    reset() {
      spikes.count = 0;
      spikes.visible = false;
      mesh.count = 0;
      mesh.visible = false;
      lastCount = -1;
      last.fill(NaN);
    }
  };
}

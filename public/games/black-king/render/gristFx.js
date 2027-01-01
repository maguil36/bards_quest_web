// gristFx.js: the grist on the board (sim/grist.js). One instanced mesh per kind, so all of its pieces are one draw call. The
// picture is the Switch game's grist icon (the blood sprite's). A piece faces the camera; a landed one bobs, a flying one
// shrinks as it comes to her. `shared`: the pools of effects.js.
import * as THREE from '../vendor/three.module.js';
import { gristType } from '../../switch/map/mapGrist.js';
import { GRIST } from '../data/grist.js';

const CAP = 200;              // pieces of one kind on the board at most (the board holds GRIST.most in all)
const BOB = 0.05, NEAR = 1.5, SHRINK = 0.6;   // m a landed piece bobs; m from her middle it shrinks; the size it shrinks to
const PALE = 0x9ff58a;
const wild = (n) => (Math.random() - 0.5) * 2 * n;

export function createGristFx(scene, shared) {
  const groups = new Map();   // grist id -> { mesh, aspect }
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const loader = new THREE.TextureLoader();
  let clock = 0;
  // Every kind a statue can drop is made now, hidden: its picture and its material are ready before the first break.
  for (const kind of new Set(Object.values(GRIST.drops).flat().map((d) => d[0]))) groupOf(kind);

  // One mesh for a kind, made when first seen. Its width follows the picture's own shape once it has loaded.
  function groupOf(grist) {
    let g = groups.get(grist);
    if (g) return g;
    const type = gristType(grist);
    const map = loader.load(new URL(`../../../images/blood/${type ? type.icon.split('/').pop() : 'Build.webp'}`, import.meta.url).href, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      if (tex.image && tex.image.height) g.aspect = tex.image.width / tex.image.height;
    });
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }), CAP
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    g = { mesh, aspect: 1 };
    groups.set(grist, g);
    return g;
  }

  function update(dt, world, camera) {
    clock += dt;
    const g0 = world.grist;
    for (const g of groups.values()) { g.mesh.count = 0; g.mesh.visible = false; }
    if (!g0) return;
    const p = world.player, mx = p.pos.x + p.up.x, my = p.pos.y + p.up.y, mz = p.pos.z + p.up.z;
    for (const piece of g0.pieces) {
      const g = groupOf(piece.grist), i = g.mesh.count;
      if (i >= CAP) continue;
      let y = piece.pos.y;
      let size = 0.2 + 0.035 * Math.sqrt(piece.amount);
      if (piece.landed) y += Math.sin(clock * 2.5 + piece.id) * BOB;
      else if (piece.speed !== null) {
        const d = Math.hypot(piece.pos.x - mx, piece.pos.y - my, piece.pos.z - mz);
        if (d < NEAR) size *= SHRINK + (1 - SHRINK) * (d / NEAR);
      }
      pos.set(piece.pos.x, y, piece.pos.z);
      scl.set(size * g.aspect, size, 1);
      m.compose(pos, camera.quaternion, scl);
      g.mesh.setMatrixAt(i, m);
      g.mesh.count = i + 1;
    }
    for (const g of groups.values()) {
      g.mesh.visible = g.mesh.count > 0;
      if (g.mesh.count) g.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Taken: a few pale sparks where it was. Dropped: a burst where the statue stood.
  function handle(events) {
    for (const e of events) {
      if (e.type === 'gristDrop') for (let i = 0; i < 10; i++) shared.spark(e.pos.x, e.pos.y + 0.4, e.pos.z, wild(2), Math.random() * 3, wild(2), 0.5, PALE);
      else if (e.type === 'gristTaken') for (let i = 0; i < 3; i++) shared.spark(e.pos.x, e.pos.y, e.pos.z, wild(0.6), Math.random() * 0.8, wild(0.6), 0.3, PALE);
    }
  }

  function reset() {
    for (const g of groups.values()) { g.mesh.count = 0; g.mesh.visible = false; }
  }

  return { update, handle, reset };
}

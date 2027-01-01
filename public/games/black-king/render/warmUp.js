// warmUp.js: draws everything a fight can show, once, into one pixel, before the first picture. The driver then has every
// shader built, so no effect stalls the fight the first time it shows. Everything goes back as it was, even when the draw throws.
import * as THREE from '../vendor/three.module.js';

const DRAWABLE = ['isMesh', 'isPoints', 'isLine', 'isLineSegments'];

export function warmUp(renderer, scene, camera, { skip = [] } = {}) {
  const undo = [];   // [object, property, value] in the order they were changed
  const set = (o, k, v) => { undo.push([o, k, o[k]]); o[k] = v; };
  const skipped = new Set(skip);
  const walk = (o) => {
    if (skipped.has(o)) return;
    set(o, 'visible', true);   // a group must show for its children to show
    if (DRAWABLE.some((k) => o[k])) {
      const pos = o.geometry && o.geometry.attributes.position;
      if (!pos || pos.count === 0) set(o, 'visible', false);   // nothing to draw: stays hidden
      else {
        set(o, 'frustumCulled', false);
        if (o.isInstancedMesh && o.count === 0) set(o, 'count', 1);
      }
    }
    for (const c of o.children) walk(c);
  };
  const scissor = new THREE.Vector4();
  let wasTest = false;
  try {
    walk(scene);
    // Read the scissor state first, so it can be put back.
    if (renderer.getScissor) renderer.getScissor(scissor);
    wasTest = renderer.getScissorTest ? renderer.getScissorTest() : false;
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
  } catch (err) {
    console.warn('[black-king] warm-up skipped', err);
  } finally {
    renderer.setScissorTest(wasTest);
    if (renderer.getScissor) renderer.setScissor(scissor.x, scissor.y, scissor.z, scissor.w);
    for (let i = undo.length - 1; i >= 0; i--) { const [o, k, v] = undo[i]; o[k] = v; }
  }
}

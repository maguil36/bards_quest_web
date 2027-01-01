// glbScenery.js: the optional models/skaia.glb, the landscape built in Blender. If the file is there it replaces the
// code-made battlefield, castles and pieces (those are hidden). The sky, clouds, walls and petals stay. A mesh named
// "floor" replaces the arena floor. Materials become toon, keeping their colour and texture.
import * as THREE from '../../vendor/three.module.js';
import { rampTexture } from '../toon.js';

const url = new URL('../../models/skaia.glb', import.meta.url);

// Ask once with a HEAD request. A missing file is not an error: the code-made set stays.
export async function loadSkaiaGlb() {
  let exists = false;
  try {
    exists = (await fetch(url, { method: 'HEAD' })).ok;
  } catch {
    exists = false;
  }
  if (!exists) return null;
  try {
    // The loader (117 KB) is only fetched when there is a model to read.
    const { GLTFLoader } = await import('../../vendor/addons/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url.href);
    return gltf.scene;
  } catch (e) {
    console.warn('[skaia] could not load skaia.glb, using the code-made set', e);
    return null;
  }
}

function toonFrom(m) {
  const mat = new THREE.MeshToonMaterial({
    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
    map: m.map || null,
    gradientMap: rampTexture(),
    vertexColors: !!m.vertexColors,
    side: m.side,
    transparent: !!m.transparent,
    opacity: m.opacity ?? 1
  });
  return mat;
}

// Converts every material in the loaded scene to toon. Returns the mesh named "floor", if there is one.
export function adoptScenery(root) {
  let floor = null;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) o.material = o.material.map(toonFrom);
    else o.material = toonFrom(o.material);
    if (o.name === 'floor') floor = o;
  });
  return floor;
}

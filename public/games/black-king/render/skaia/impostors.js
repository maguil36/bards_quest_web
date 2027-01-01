// impostors.js: far castles and giant pieces drawn as pictures. A picture is the item rendered from the eye it was taken
// from, into one atlas cell. It is shown on a flat quad that stands at the item's centre, square to that line, at the
// size the frustum has there, so from that eye each point of the picture sits where the 3D point did. When the eye has
// moved far enough that the picture would be off by more than SCENERY.pictureError pixels, it is taken again.
// A flat quad would meet the ground along the wrong line, so the picture is taken with the ground (and any tree) around
// the item in place, which cuts the item as it should, and the quad's depth is that of the item's front.
// The atlas holds the very colours the canvas would have (sRGB, mist and all) times how much of the pixel the item covers.
import * as THREE from '../../vendor/three.module.js';
import { SCENERY } from '../../data/visuals.js';
import { pickLevel } from './scenerySet.js';

const ATLAS = 2048;
const SCRATCH_W = 512, SCRATCH_H = 1024;
const PICTURE_ORDER = -1.5;   // over the far cloud banks (-3 and -2), under the arena's own clouds (-1), which can be nearer
const LIMIT = 4;   // a picture off by more than LIMIT x pictureError is not shown at all

// How many pixels a picture taken from eyeThen has drifted, seen from eyeNow: the parallax of the item's depth
// (halfDepth) from the change of angle, and the change of size.
export function pictureOff(eyeThen, eyeNow, centre, halfDepth, pxPerMetre) {
  const ax = centre.x - eyeThen.x, ay = centre.y - eyeThen.y, az = centre.z - eyeThen.z;
  const bx = centre.x - eyeNow.x, by = centre.y - eyeNow.y, bz = centre.z - eyeNow.z;
  const dA = Math.hypot(ax, ay, az), dB = Math.hypot(bx, by, bz);
  const cos = Math.min(1, Math.max(-1, (ax * bx + ay * by + az * bz) / (dA * dB)));
  const angle = Math.acos(cos);
  return (halfDepth * angle * pxPerMetre) / dB + (Math.abs(1 - dA / dB) * halfDepth * pxPerMetre) / dB;
}

// The frame of a picture of `item` from `eye`, for a cell of this aspect (width / height): D, how far the item's centre is;
// reach, how far its front is before that; tanX and tanY, the half angles that take in all of it. The item stands in a
// cylinder (its circle on the map, its height) and in a sphere, and the smaller of the two counts.
export function pictureFrame(item, eye, aspect) {
  const C = item.centre, r = item.footprint.r, half = item.top - C.y, R = item.radius;
  const D = Math.hypot(C.x - eye.x, C.y - eye.y, C.z - eye.z);
  const flat = Math.hypot(C.x - eye.x, C.z - eye.z) / D, steep = Math.sqrt(1 - flat * flat);
  const reach = Math.min(R, r * flat + half * steep), ball = R / Math.sqrt(D * D - R * R);
  const wide = Math.min(ball, r / (D - reach)), high = Math.min(ball, (half * flat + r * steep) / (D - reach));
  const tanY = Math.max(high, wide / aspect) * 1.02;   // a little air, so the soft edge is in the picture too
  return { D, reach, tanX: tanY * aspect, tanY };
}

function cellSize(item) {
  if (item.kind === 'castle') return { w: 512, h: 1024 };
  if (item.kind === 'fallen') return { w: 512, h: 256 };
  return { w: 256, h: 512 };
}

// Shelf packing, tallest first. Cells are { x, y, w, h } in atlas pixels, y from the bottom.
function packCells(items) {
  const order = items.map((_, i) => i).sort((a, b) => cellSize(items[b]).h - cellSize(items[a]).h);
  const cells = [];
  let x = 0, y = 0, shelf = 0;
  for (const i of order) {
    const { w, h } = cellSize(items[i]);
    if (x + w > ATLAS) { y += shelf; x = 0; shelf = 0; }
    if (y + h > ATLAS) throw new Error('impostors: the atlas is full');
    cells[i] = { x, y, w, h };
    x += w;
    shelf = Math.max(shelf, h);
  }
  return cells;
}

// items: the castles and giant pieces. others: the tiles and props that may stand in one.
// material: the toon material they are drawn with. fog, lights: the scene's (the lights are
// added before this is made). wants(item) decides each frame whether an item should be a picture (see update).
export function createImpostors({ items, others, material, fog, lights }) {
  const cells = packCells(items);
  const atlas = new THREE.WebGLRenderTarget(ATLAS, ATLAS, {
    depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
  });
  const scratch = new THREE.WebGLRenderTarget(SCRATCH_W, SCRATCH_H, { samples: 4, depthBuffer: true });

  // The item is drawn by a clone of its toon material, lit by clones of the scene's lights, in the scene's mist. Three
  // gives linear colours to a picture, so its last step (the mist, over sRGB colours) is done here as for the canvas.
  const drawMat = material.clone();
  drawMat.onBeforeCompile = (shader) => {
    material.onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      float mist = smoothstep(fogNear, fogFar, vFogDepth);
      gl_FragColor.rgb = mix(sRGBTransferOETF(gl_FragColor).rgb, sRGBTransferOETF(vec4(fogColor, 1.0)).rgb, mist);`);
  };
  drawMat.customProgramCacheKey = () => 'landscape-picture';
  const drawMesh = new THREE.Mesh(items[0].lods[0].geo, drawMat);
  const pictureScene = new THREE.Scene();
  pictureScene.fog = fog;
  pictureScene.add(drawMesh, ...lights.map((l) => l.clone()));
  // What stands around each item: only its depth is drawn, first.
  const cutMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const around = items.map((it) => {
    const g = new THREE.Group();
    for (const o of others) {
      if (Math.hypot(o.footprint.x - it.footprint.x, o.footprint.z - it.footprint.z) > it.footprint.r * 1.42 + o.footprint.r) continue;
      const m = new THREE.Mesh(o.lods[0].geo, cutMat);
      m.renderOrder = -1;
      g.add(m);
    }
    g.visible = false;
    pictureScene.add(g);
    return g;
  });
  const pictureCam = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);

  // The copy from the scratch cell into the atlas cell: a full-viewport triangle that samples the scratch.
  const copyScene = new THREE.Scene();
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: scratch.texture }, uScale: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'varying vec2 vUv; '
      + 'void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tex; uniform vec2 uScale; varying vec2 vUv; '
      + 'void main() { gl_FragColor = texture2D(tex, vUv * uScale); }',
    depthTest: false, depthWrite: false
  });
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const copyMesh = new THREE.Mesh(triangle, copyMat);
  copyMesh.frustumCulled = false;
  copyScene.add(copyMesh);
  const noCam = new THREE.Camera();

  // All quads in one mesh. Four corners each; a quad not in use has all four corners at 0, so it draws nothing.
  const n = items.length;
  const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), front = new Float32Array(n * 4), index = new Uint16Array(n * 6);
  const state = items.map((_, i) => {
    const c = cells[i];
    const u0 = c.x / ATLAS, u1 = (c.x + c.w) / ATLAS, v0 = c.y / ATLAS, v1 = (c.y + c.h) / ATLAS;
    // Corners: top-left, top-right, bottom-right, bottom-left.
    uv.set([u0, v1, u1, v1, u1, v0, u0, v0], i * 8);
    return { cell: c, has: false, eye: new THREE.Vector3(), off: 0 };
  });
  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  quadGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  quadGeo.setAttribute('front', new THREE.BufferAttribute(front, 1));   // how far along the way from the eye the item's front is
  quadGeo.setIndex(new THREE.BufferAttribute(index, 1));
  const quadMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: atlas.texture } },
    vertexShader: `
      attribute float front;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 p = viewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        vec4 f = projectionMatrix * vec4(p.xyz * front, 1.0);
        gl_Position.z = f.z / f.w * gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(map, vUv);
        if (gl_FragColor.a < 0.02) discard;
      }`,
    transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide, forceSinglePass: true
  });
  const mesh = new THREE.Mesh(quadGeo, quadMat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = PICTURE_ORDER;

  // The quads are drawn far to near, so the soft edge of a near one lies over the ones behind it.
  const order = items.map((_, i) => i), away = new Float32Array(n);
  function sortQuads(eye) {
    for (let i = 0; i < n; i++) {
      const c = items[i].centre;
      away[i] = (c.x - eye.x) ** 2 + (c.y - eye.y) ** 2 + (c.z - eye.z) ** 2;
    }
    let changed = index[1] === 0;   // the first time
    for (let a = 1; a < n; a++) {
      for (let b = a; b > 0 && away[order[b]] > away[order[b - 1]]; b--) {
        [order[b], order[b - 1]] = [order[b - 1], order[b]];
        changed = true;
      }
    }
    if (!changed) return;
    order.forEach((i, k) => index.set([i * 4, i * 4 + 3, i * 4 + 1, i * 4 + 1, i * 4 + 3, i * 4 + 2], k * 6));
    quadGeo.index.needsUpdate = true;
  }

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sphere = new THREE.Sphere();
  const saved = { target: null, color: new THREE.Color(), vp: new THREE.Vector4(), sc: new THREE.Vector4() };
  const want = new Uint8Array(n);
  let taken = 0, pictured = 0;

  // Renders item i from the camera's eye into its cell, and puts the quad where the picture is seen true.
  function takePicture(renderer, camera, i, pxPerMetre) {
    const it = items[i], st = state[i], cell = st.cell, eye = camera.position, C = it.centre, R = it.radius;
    const { D, reach, tanX, tanY } = pictureFrame(it, eye, cell.w / cell.h);
    pictureCam.fov = (2 * Math.atan(tanY) * 180) / Math.PI;
    pictureCam.aspect = cell.w / cell.h;
    pictureCam.near = Math.max(0.1, D - R - 1);
    pictureCam.far = D + R + 1;
    pictureCam.position.copy(eye);
    pictureCam.lookAt(C.x, C.y, C.z);
    pictureCam.updateProjectionMatrix();
    pictureCam.updateMatrixWorld();
    drawMesh.geometry = it.lods[pickLevel(it.lods.map((l) => l.err), D - R, pxPerMetre, 0)].geo;
    around[i].visible = true;

    saved.target = renderer.getRenderTarget();
    renderer.getClearColor(saved.color);
    const alpha = renderer.getClearAlpha(), autoClear = renderer.autoClear, scissorOn = renderer.getScissorTest();
    renderer.getViewport(saved.vp);
    renderer.getScissor(saved.sc);

    renderer.setRenderTarget(scratch);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, cell.w, cell.h);
    renderer.setViewport(0, 0, cell.w, cell.h);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(pictureScene, pictureCam);
    around[i].visible = false;

    renderer.setRenderTarget(atlas);
    renderer.setScissor(cell.x, cell.y, cell.w, cell.h);
    renderer.setViewport(cell.x, cell.y, cell.w, cell.h);
    copyMat.uniforms.uScale.value.set(cell.w / SCRATCH_W, cell.h / SCRATCH_H);
    renderer.autoClear = false;
    renderer.render(copyScene, noCam);

    renderer.setRenderTarget(saved.target);
    renderer.setClearColor(saved.color, alpha);
    renderer.autoClear = autoClear;
    renderer.setScissorTest(scissorOn);
    renderer.setViewport(saved.vp);
    renderer.setScissor(saved.sc);

    // The quad: square to the line from the eye, at the size the frustum has at D.
    const e = pictureCam.matrixWorld.elements;
    const rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6];
    const hw = tanX * D, hh = tanY * D;
    const corners = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]];
    corners.forEach(([a, b], k) => {
      pos[i * 12 + k * 3] = C.x + rx * a + ux * b;
      pos[i * 12 + k * 3 + 1] = C.y + ry * a + uy * b;
      pos[i * 12 + k * 3 + 2] = C.z + rz * a + uz * b;
    });
    front.fill((D - reach) / D, i * 4, i * 4 + 4);
    quadGeo.attributes.front.needsUpdate = true;
    st.eye.copy(eye);
    st.has = true;
    taken++;
    quadGeo.attributes.position.needsUpdate = true;
  }

  // A quad not in use collapses to nothing, and its picture is gone: the item is drawn in 3D until a new one is taken.
  function hideQuad(i) {
    pos.fill(0, i * 12, i * 12 + 12);
    state[i].has = false;
    quadGeo.attributes.position.needsUpdate = true;
  }

  // The item is in view if its bounding sphere meets the camera's frustum.
  function inView(camera, it) {
    sphere.center.set(it.centre.x, it.centre.y, it.centre.z);
    sphere.radius = it.radius;
    return frustum.intersectsSphere(sphere);
  }

  return {
    mesh,
    // Call once per frame, before the main render. An item is a picture (item.pictured) when wants(item) holds, it has a
    // picture, and the picture is off by less than LIMIT x pictureError. The worst missing or stale picture is taken,
    // up to SCENERY.picturesPerFrame a frame, of items in view. Returns true if an item became a picture or 3D again.
    update(renderer, camera, pxPerMetre, wants) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const eye = camera.position;
      let changed = false;
      for (let i = 0; i < n; i++) {
        const it = items[i], st = state[i], was = it.pictured;
        want[i] = wants(it) ? 1 : 0;
        st.off = st.has ? pictureOff(st.eye, eye, it.centre, it.radius, pxPerMetre) : Infinity;
        it.pictured = want[i] === 1 && st.has && st.off < LIMIT * SCENERY.pictureError;
        if (!it.pictured && st.has) hideQuad(i);
        changed = changed || it.pictured !== was;
      }
      for (let k = 0; k < SCENERY.picturesPerFrame; k++) {
        let best = -1, bestOff = SCENERY.pictureError;
        for (let i = 0; i < n; i++) {
          if (!want[i] || state[i].off <= bestOff || !inView(camera, items[i])) continue;
          best = i; bestOff = state[i].off;
        }
        if (best < 0) break;
        takePicture(renderer, camera, best, pxPerMetre);
        state[best].off = 0;
        changed = changed || !items[best].pictured;
        items[best].pictured = true;
        want[best] = 0;
      }
      sortQuads(eye);
      pictured = 0;
      for (const it of items) if (it.pictured) pictured++;
      return changed;
    },
    stats() {
      return { pictures: pictured, taken };
    }
  };
}

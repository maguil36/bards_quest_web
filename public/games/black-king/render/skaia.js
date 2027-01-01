// skaia.js: the Skaia set, assembled. The sky dome and spirograph gate (skaia/sky.js), the cloud banks, the arena cloud
// sea and its visions (skaia/clouds.js), the battlefield (skaia/battlefield.js: terrain tiles and trees), the castles
// and giant pieces (skaia/islands.js), the arena floor (skaia/arena.js),
// the optional models/skaia.glb (skaia/glbScenery.js),
// and here the glassy wall and ceiling panels that wake up near her, and the drifting petals and motes. The landscape
// is items with levels of detail (scenerySet.js), hidden behind hills (horizon.js) or drawn as pictures (impostors.js).
// prepare() does the horizon, the levels and the pictures once a frame, before the main render.
import * as THREE from '../vendor/three.module.js';
import { COLORS, WALLS, PETALS, SCENERY } from '../data/visuals.js';
import { HALF, WALL_H, TERRAIN_HALF, canvasTexture, heightAt, seeded } from './skaia/layout.js';
import { createSky } from './skaia/sky.js';
import { cloudUniforms, skyBanks, arenaSea, visionAtlas, visionMesh } from './skaia/clouds.js';
import { createBattlefield } from './skaia/battlefield.js';
import { landmarkItems } from './skaia/islands.js';
import { createArena } from './skaia/arena.js';
import { createScenerySet } from './skaia/scenerySet.js';
import { createHorizon } from './skaia/horizon.js';
import { createImpostors } from './skaia/impostors.js';
import { loadSkaiaGlb, adoptScenery } from './skaia/glbScenery.js';
import { asScenery } from './worldFx.js';

// Where the wall panels wake up. effects.update keeps it on her position each frame.
export const wallFocus = new THREE.Vector3();

// Glassy panels for the walls and ceiling. Each panel is one quad with local uv; the shader draws its rim.
function panelGeometry(half, h) {
  const P = 4;
  const pos = [], nrm = [], uv = [], idx = [];
  const wall = (origin, u, v, normal) => {
    const nu = Math.max(1, Math.round(Math.hypot(...u) / P)), nv = Math.max(1, Math.round(Math.hypot(...v) / P));
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const base = pos.length / 3;
        for (let [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const s = (a + i) / nu, t = (b + j) / nv;
          pos.push(origin[0] + u[0] * s + v[0] * t, origin[1] + u[1] * s + v[1] * t, origin[2] + u[2] * s + v[2] * t);
          nrm.push(...normal);
          uv.push(i, j);
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  };
  const L = half * 2;
  wall([-half, 0, -half], [L, 0, 0], [0, h, 0], [0, 0, 1]);
  wall([-half, 0, half], [L, 0, 0], [0, h, 0], [0, 0, -1]);
  wall([-half, 0, -half], [0, 0, L], [0, h, 0], [1, 0, 0]);
  wall([half, 0, -half], [0, 0, L], [0, h, 0], [-1, 0, 0]);
  wall([-half, h, -half], [L, 0, 0], [0, 0, L], [0, -1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const PANEL_VERT = `
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const PANEL_FRAG = `
uniform vec3 uFocus;
uniform vec3 uColor;
uniform float uTime;
uniform float uIdle;
uniform float uActive;
uniform float uFadeNear;
uniform float uFadeFar;
varying vec3 vWorld;
varying vec3 vN;
varying vec2 vUv;
void main() {
  float d = distance(vWorld, uFocus);
  float near = 1.0 - smoothstep(uFadeNear, uFadeFar, d);
  float a = mix(uIdle, uActive, near);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.5);
  vec2 e = min(vUv, 1.0 - vUv);
  float rim = 1.0 - smoothstep(0.03, 0.09, min(e.x, e.y));
  float sheen = 0.5 + 0.5 * sin(vWorld.x * 0.7 + vWorld.y * 0.5 + vWorld.z * 0.6 - uTime * 0.9);
  vec3 col = uColor * (0.6 + 0.4 * sheen) + vec3(1.0, 0.97, 0.85) * fres * 0.4 + vec3(1.0, 0.9, 0.5) * rim * 0.6;
  gl_FragColor = vec4(col, a * (0.25 + 0.75 * max(rim, fres)));
  #include <colorspace_fragment>
}`;

let dotTex = null;
function softDot() {
  if (!dotTex) {
    dotTex = canvasTexture(64, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.7)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });
  }
  return dotTex;
}

// Building it takes a while, and the page around the game shares its thread, so it lets the page run in between.
const SLICE = 25;   // ms of work before a rest
const rest = () => (globalThis.scheduler && scheduler.yield ? scheduler.yield() : new Promise((done) => setTimeout(done)));

export async function createSkaia(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const rand = seeded(7);
  const cu = cloudUniforms();

  // Sky: dome, gate, the sky banks (in the sky group, which follows the camera's ground position).
  const sky = createSky(group);
  const banks = skyBanks(rand, cu);
  for (const b of banks) sky.group.add(b);

  // Arena cloud sea and visions.
  const sea = arenaSea(rand, cu);
  group.add(sea.mesh);
  const vision = visionMesh(sea.biggest, cu, visionAtlas());
  group.add(vision);

  // Battlefield, landmarks and the arena floor. Terrain tiles and props are two sets, each one BatchedMesh.
  await rest();
  const field = createBattlefield(cu, 11);
  await rest();
  const landmarks = [];
  let since = performance.now();
  for (const it of landmarkItems()) {
    landmarks.push(it);
    if (performance.now() - since > SLICE) { await rest(); since = performance.now(); }
  }
  const arena = createArena(group);
  const terrainSet = createScenerySet(field.tiles, field.terrainMaterial);
  const propSet = createScenerySet([...landmarks, ...field.props], field.propMaterial);
  const solids = landmarks.filter((it) => it.solid).map((it) => it.solid);
  const horizon = createHorizon({ heightAt, solids, half: HALF, extent: TERRAIN_HALF });
  await rest();
  const impostors = createImpostors({
    items: landmarks, others: [...field.tiles, ...field.props], material: field.propMaterial,
    fog: scene.fog, lights: scene.children.filter((c) => c.isLight),
  });
  group.add(terrainSet.mesh, propSet.mesh, impostors.mesh);
  // The scenery marks its pixels for the fraymotif looks (render/worldFx.js). The impostors are transparent: not marked.
  asScenery(terrainSet.mesh); asScenery(propSet.mesh);
  asScenery(arena.floor); asScenery(arena.kerb);

  // Walls and ceiling: glassy panels, faint until she is near.
  const panelUniforms = {
    uFocus: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(COLORS.wallPanel) }, uTime: { value: 0 },
    uIdle: { value: WALLS.idleAlpha }, uActive: { value: WALLS.activeAlpha },
    uFadeNear: { value: 2 }, uFadeFar: { value: WALLS.fadeFar }
  };
  const panels = new THREE.Mesh(panelGeometry(HALF, WALL_H), new THREE.ShaderMaterial({
    uniforms: panelUniforms, vertexShader: PANEL_VERT, fragmentShader: PANEL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true
  }));
  panels.renderOrder = 3;
  panels.matrixAutoUpdate = false;
  group.add(panels);

  // Petals and light motes: one Points object, moved in place. Fewer and softer than before.
  const N = PETALS.count;
  const ppos = new Float32Array(N * 3), pvel = new Float32Array(N * 3), pcol = new Float32Array(N * 3);
  const petal = new THREE.Color(COLORS.petal), mote = new THREE.Color(COLORS.mote);
  for (let i = 0; i < N; i++) {
    ppos[i * 3] = (rand() - 0.5) * PETALS.spread * 2;
    ppos[i * 3 + 1] = rand() * PETALS.height;
    ppos[i * 3 + 2] = (rand() - 0.5) * PETALS.spread * 2;
    pvel[i * 3] = (rand() - 0.5) * PETALS.drift;
    pvel[i * 3 + 1] = -PETALS.speed * (0.4 + rand() * 0.6);
    pvel[i * 3 + 2] = (rand() - 0.5) * PETALS.drift;
    const cc = i % 3 ? petal : mote;
    pcol[i * 3] = cc.r; pcol[i * 3 + 1] = cc.g; pcol[i * 3 + 2] = cc.b;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const petals = new THREE.Points(pg, new THREE.PointsMaterial({
    size: PETALS.size, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
  }));
  petals.frustumCulled = false;
  petals.matrixAutoUpdate = false;
  group.add(petals);
  const spreadHalf = PETALS.spread;

  // The optional Blender landscape. When it arrives, the code-made battlefield, landmarks and (if it has a "floor")
  // the arena floor are hidden.
  loadSkaiaGlb().then((root) => {
    if (!root) return;
    const floorMesh = adoptScenery(root);
    root.traverse((o) => { if (o.isMesh && ![].concat(o.material).some((m) => m.transparent)) asScenery(o); });
    group.add(root);
    terrainSet.mesh.visible = false;
    propSet.mesh.visible = false;
    impostors.mesh.visible = false;
    if (floorMesh) { arena.floor.visible = false; arena.kerb.visible = false; }
  });

  // Which items want to be pictures: far enough away (or still pictures, until nearer than pictureBack), and not
  // behind a hill. impostors.update asks this for each item.
  let eyeNow = null, lastPx = 0;
  const wants = (it) => {
    const c = it.centre;
    const d = Math.hypot(c.x - eyeNow.x, c.y - eyeNow.y, c.z - eyeNow.z);
    return (d > SCENERY.pictureFrom || (it.pictured && d > SCENERY.pictureBack)) && !horizon.hides(it);
  };

  return {
    group,
    roots: [group],   // what it puts in the scene (warmUp skips them: the first picture draws what is needed of them)
    // Once a frame, before the main render: the horizon, the levels of detail, and the pictures (which are drawn here,
    // into the atlas, so the renderer's target is put back before this returns).
    prepare(renderer, camera) {
      const eye = camera.position;
      eyeNow = eye;
      const pxPerMetre = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const walked = horizon.update(eye);   // true each time the eye has moved 0.75 m: often enough for all of it
      const swapped = impostors.update(renderer, camera, pxPerMetre, wants);
      if (!walked && !swapped && pxPerMetre === lastPx) return;
      lastPx = pxPerMetre;
      terrainSet.update(eye, pxPerMetre, horizon);
      propSet.update(eye, pxPerMetre, horizon);
    },
    stats() {
      const p = propSet.stats(), t = terrainSet.stats(), im = impostors.stats();
      return {
        items: p.items, inUse: p.inUse, hidden: p.hidden, pictures: im.pictures, taken: im.taken,
        levels: [0, 1, 2].map((l) => p.levels[l] + t.levels[l]), tiles: t.items, tilesHidden: t.hidden
      };
    },
    // camPos moves the sky with the camera. focusPos (default: wallFocus) is where the wall panels wake up.
    update(dt, camPos, focusPos) {
      sky.update(dt, camPos);
      if (camPos) {
        cu.uCam.value.copy(camPos);
        arena.uniforms.uCam.value.copy(camPos);
      }
      cu.uTime.value += dt;
      arena.uniforms.uTime.value += dt;
      for (const b of banks) b.rotation.y += b.userData.speed * dt;
      panelUniforms.uTime.value += dt;
      panelUniforms.uFocus.value.copy(focusPos || wallFocus);
      for (let i = 0; i < N; i++) {
        const k = i * 3;
        ppos[k] += pvel[k] * dt;
        ppos[k + 1] += pvel[k + 1] * dt;
        ppos[k + 2] += pvel[k + 2] * dt;
        if (ppos[k + 1] < 0) ppos[k + 1] += PETALS.height;
        if (ppos[k] > spreadHalf) ppos[k] -= spreadHalf * 2; else if (ppos[k] < -spreadHalf) ppos[k] += spreadHalf * 2;
        if (ppos[k + 2] > spreadHalf) ppos[k + 2] -= spreadHalf * 2; else if (ppos[k + 2] < -spreadHalf) ppos[k + 2] += spreadHalf * 2;
      }
      pg.attributes.position.needsUpdate = true;
    }
  };
}
